// Dark mode toggle + bigger random star placement + orbit animation (patched)
const THEME_KEY = 'shy-theme';

class ShyAnimation {
  constructor() {
    window.SHY_SUPPRESS_HOVER = window.SHY_SUPPRESS_HOVER || false;
    this.isHovering = false;
    this.animationFrame = null;
    this.rotationTimeout = null;
    this.resizeDebounce = null;

    this.logo = document.getElementById('logo');
    this.container = document.querySelector('.container');
    this.toggleBtn = document.getElementById('themeToggle');
    this.toggleLabel = document.querySelector('.toggle-label');
    this.starsData = []; // populated in collectStars()

    this.applySavedTheme();
    this.randomizeStarsOnLoad();
    this.collectStars();
    this.bindEvents();
  }

  // --- Theme ---
  applySavedTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const root = document.documentElement;
    if (saved === 'dark') {
      document.body.classList.add('dark');
      root.classList.add('dark');
      this.setToggleLabel(true);
    } else {
      document.body.classList.remove('dark');
      root.classList.remove('dark');
      this.setToggleLabel(false);
    }
  }

  setToggleLabel(isDark) {
    if (this.toggleLabel) {
      this.toggleLabel.textContent = isDark ? 'good morning' : 'good night';
    }
  }

  toggleTheme() {
    const root = document.documentElement;
    const willBeDark = !document.body.classList.contains('dark');
    document.body.classList.toggle('dark');
    root.classList.toggle('dark');
    localStorage.setItem(THEME_KEY, willBeDark ? 'dark' : 'light');
    this.setToggleLabel(willBeDark);
  }

  // --- Stars ---
  randomizeStarsOnLoad() {
    // Bigger stars overall; avoid edges & nav area; keep center clearer
    const stars = Array.from(document.querySelectorAll('.star'));
    const nav = document.querySelector('.nav');
    const navH = nav ? nav.getBoundingClientRect().height : 0;

    const padX = 48;
    const padTop = navH + 70;   // keep clear of fixed nav
    const padBottom = 70;
    const containerRect = this.container
      ? this.container.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };

    const W = containerRect.width || window.innerWidth;
    const H = containerRect.height || window.innerHeight;

    const centerX = W / 2;
    const centerY = H / 2;
    const avoidRadius = Math.min(W, H) * 0.18; // keep away from logo center

    stars.forEach((el, i) => {
      // larger buckets
      const size =
        i % 6 === 0 ? this.rand(84, 110) :
        i % 3 === 0 ? this.rand(56, 74) :
                      this.rand(34, 52);

      let x, y, tries = 0;
      do {
        x = this.rand(padX, W - padX);
        y = this.rand(padTop, H - padBottom);
        tries++;
      } while (tries < 25 && this.dist(x, y, centerX, centerY) < avoidRadius + size);

      const rot = this.rand(-12, 12);

      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${size}px`;
      el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    });
  }

  collectStars() {
    const nodes = Array.from(document.querySelectorAll('.star'))
      .filter(el => !el.closest('.yet-shiny'));

    this.starsData = nodes.map((el) => {
      const rotMatch = /rotate\((-?\d+\.?\d*)deg\)/.exec(el.style.transform || '');
      const initialRotation = rotMatch ? parseFloat(rotMatch[1]) : 0;

      // Prefer explicit px if present, else fall back to current offset
      const left = el.style.left || `${el.offsetLeft}px`;
      const top  = el.style.top  || `${el.offsetTop}px`;

      return {
        el,
        initialLeft: left,
        initialTop: top,
        initialRotation,
        rotation: initialRotation,
      };
    });
  }

  bindEvents() {
    if (this.toggleBtn) this.toggleBtn.addEventListener('click', () => this.toggleTheme());

    if (!this.logo) return;
    this.logo.addEventListener('mouseenter', () => this.handleHoverStart());
    this.logo.addEventListener('mouseleave', () => this.handleHoverEnd());
    this.logo.addEventListener('touchstart', () => this.handleHoverStart(), {passive: true});
    this.logo.addEventListener('touchend', () => this.handleHoverEnd());

    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => this.handleResize());
  }

  handleHoverStart() {
    if (window.SHY_SUPPRESS_HOVER) return;
    this.isHovering = true;
    this.startAnimation();
  }

  handleHoverEnd() {
    if (window.SHY_SUPPRESS_HOVER) return;
    this.isHovering = false;
    this.stopAnimation();
    this.returnStarsToOriginalPositions();
  }

  startAnimation() {
    // Phase 1: gather around the logo in a circle
    this.gatherStarsInCircle();

    // Phase 2: rotate after 1100ms
    this.rotationTimeout = setTimeout(() => {
      if (this.isHovering) this.startRotation();
    }, 1100);
  }

  gatherStarsInCircle() {
    const { centerX, centerY } = this.getLogoCenter();
    const radius = Math.min(160, Math.max(110, Math.min(window.innerWidth, window.innerHeight) * 0.2));
    const N = this.starsData.length;

    this.starsData.forEach((s, idx) => {
      const angle = (idx / N) * Math.PI * 2;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      s.el.style.left = `${x}px`;
      s.el.style.top = `${y}px`;
      const deg = angle * 180 / Math.PI;
      s.rotation = deg;
      s.el.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
      s.el.style.transition = 'left 0.9s ease-in-out, top 0.9s ease-in-out, transform 0.9s ease-in-out';
      s.el.classList.add('star-gathering');
      s.el.style.pointerEvents = 'none';
    });
  }

  startRotation() {
    const t0 = performance.now();
    const animate = (t) => {
      if (!this.isHovering) return;
      const { centerX, centerY } = this.getLogoCenter();
      const elapsed = (t - t0) / 1000;
      const radius = Math.min(160, Math.max(110, Math.min(window.innerWidth, window.innerHeight) * 0.2));
      const speed = 0.35; // radians/sec

      const N = this.starsData.length;
      this.starsData.forEach((s, idx) => {
        const base = (idx / N) * Math.PI * 2;
        const angle = base + elapsed * speed;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        s.el.style.left = `${x}px`;
        s.el.style.top = `${y}px`;
        s.el.style.transform = `translate(-50%, -50%) rotate(${angle * 180 / Math.PI}deg)`;
        s.el.style.transition = 'none';
      });

      this.animationFrame = requestAnimationFrame(animate);
    };

    this.animationFrame = requestAnimationFrame(animate);
  }

  stopAnimation() {
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.animationFrame = null;
    if (this.rotationTimeout) clearTimeout(this.rotationTimeout);
    this.rotationTimeout = null;
  }

  returnStarsToOriginalPositions() {
    this.starsData.forEach((s) => {
      s.el.style.left = s.initialLeft;
      s.el.style.top = s.initialTop;
      s.el.style.transform = `translate(-50%, -50%) rotate(${s.initialRotation}deg)`;
      s.el.style.transition = 'left 1.1s ease-in-out, top 1.1s ease-in-out, transform 1.1s ease-in-out';
      s.el.classList.remove('star-gathering');
      s.el.style.pointerEvents = 'auto';
      s.rotation = s.initialRotation;
    });
  }

  getLogoCenter() {
    const logoRect = this.logo.getBoundingClientRect();
    const contRect = this.container.getBoundingClientRect();
    return {
      centerX: logoRect.left + logoRect.width / 2 - contRect.left,
      centerY: logoRect.top + logoRect.height / 2 - contRect.top,
    };
  }

  handleResize() {
    if (window.SHY_SUPPRESS_HOVER) return;
    clearTimeout(this.resizeDebounce);
    this.resizeDebounce = setTimeout(() => {
      if (this.isHovering) {
        // Keep formation around the logo as layout shifts
        this.stopAnimation();
        this.gatherStarsInCircle(); // re-center on new logo position
        this.startRotation();       // resume spin
      } else {
        // Re-scatter to fit the new viewport, then refresh "home" positions
        this.randomizeStarsOnLoad();
        this.collectStars();
      }
    }, 120);
  }

  // helpers
  rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  dist(x1, y1, x2, y2) { const dx = x1 - x2, dy = y1 - y2; return Math.hypot(dx, dy); }
}

document.addEventListener('DOMContentLoaded', () => { new ShyAnimation(); });

/* build 7.6 work gap */
(function(){
  function setWorkGap(){
    var nav = document.querySelector('.nav');
    var wrap = document.querySelector('.work-page .work-wrap');
    if(!nav || !wrap) return;
    var h = nav.getBoundingClientRect().height || 0;
    var gap = 47; // desired space below nav
    document.documentElement.style.setProperty('--work-gap', (h + gap) + 'px');
  }
  window.addEventListener('DOMContentLoaded', setWorkGap);
  window.addEventListener('resize', setWorkGap);
  // in case fonts change button widths
  document.fonts && document.fonts.ready && document.fonts.ready.then(setWorkGap);
})();










/* === Mobile left-nav: insulated toggle + animated collapse (v7.9.9) === */
(function(){
  const nav = document.querySelector('.nav');
  const navLeft = nav ? nav.querySelector('.nav-left') : null;
  const shyBtn = navLeft ? navLeft.querySelector('.nav-button') : null; // first left button
  const hero = document.querySelector('.container');
  if(!nav || !navLeft || !shyBtn || !hero) return;

  const mql = window.matchMedia('(max-width: 640px)');
  let autoExpanded = true;          // default in hero
  let manualOverride = false;
  let manualExpanded = false;

  function computeHeights(){
    // show all momentarily to measure
    const prevExpanded = nav.classList.contains('nav-expanded');
    nav.classList.add('nav-expanded');
    nav.classList.remove('nav-collapsed');
    const first = navLeft.querySelector('.nav-button');
    const firstH = first ? first.offsetHeight : 36;
    const expandedH = navLeft.scrollHeight || firstH * navLeft.children.length;
    navLeft.style.setProperty('--nav-collapsed-h', firstH + 'px');
    navLeft.style.setProperty('--nav-expanded-h', expandedH + 'px');
    // restore previous
    nav.classList.toggle('nav-expanded', prevExpanded);
    nav.classList.toggle('nav-collapsed', !prevExpanded);
  }

  function isExpanded(){
    if(!mql.matches) return true;
    return manualOverride ? manualExpanded : autoExpanded;
  }

  function applyState(){
    if(!mql.matches){
      nav.classList.remove('nav-collapsed','nav-expanded');
      return;
    }
    computeHeights();
    const willExpand = isExpanded();
    nav.classList.toggle('nav-expanded', willExpand);
    nav.classList.toggle('nav-collapsed', !willExpand);
  }

  // Observe hero
  const obs = new IntersectionObserver((entries)=>{
    const entry = entries[0];
    if(!mql.matches) return;
    autoExpanded = !!entry.isIntersecting;
    if(autoExpanded){ manualOverride = false; manualExpanded = false; }
    applyState();
  }, { threshold: 0.2 });
  obs.observe(hero);

  // Insulated shy toggle
  shyBtn.addEventListener('click', (e)=>{
    if(!mql.matches) return;  // desktop: link behavior
    e.preventDefault();
    e.stopPropagation();
    // suppress star hover for the duration of the animation
    window.SHY_SUPPRESS_HOVER = true;
    manualOverride = true;
    manualExpanded = !isExpanded();
    applyState();
    setTimeout(()=>{ window.SHY_SUPPRESS_HOVER = false; }, 600);
  }, { passive:false });

  // Click outside closes if manually expanded
  document.addEventListener('click', (e)=>{
    if(!mql.matches) return;
    if(manualOverride && manualExpanded && !nav.contains(e.target)){
      window.SHY_SUPPRESS_HOVER = true;
      manualExpanded = false;
      applyState();
      setTimeout(()=>{ window.SHY_SUPPRESS_HOVER = false; }, 600);
    }
  }, { passive:true });

  function recompute(){
    if(!mql.matches){
      nav.classList.remove('nav-collapsed','nav-expanded');
      return;
    }
    const rect = hero.getBoundingClientRect();
    autoExpanded = rect.top < window.innerHeight * 0.8 && rect.bottom > 0;
    applyState();
  }
  window.addEventListener('resize', recompute, { passive:true });
  window.addEventListener('orientationchange', recompute);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(recompute); }

  // Init
  applyState();
})();