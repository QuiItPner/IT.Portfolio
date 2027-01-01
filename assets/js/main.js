/**
 * Mai Phuc Qui - Portfolio
 * Hash routing, navigation pill, project filter, scroll reveals, contact form and resume PDF.
 */

document.addEventListener('DOMContentLoaded', () => {
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canAnimate = () => !motionQuery.matches && typeof Element.prototype.animate === 'function';
  const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

  // 1. Navigation pill: one element that slides behind the active item
  const navWrap = document.querySelector('.navWrap');
  const nav = document.querySelector('.nav');
  const navLinks = document.querySelectorAll('.nav [data-route]');
  const pill = document.createElement('li');
  pill.className = 'navPill';
  pill.setAttribute('aria-hidden', 'true');
  nav.prepend(pill);
  nav.classList.add('hasPill');

  let activeRoute = null;
  let pillAnimation = null;

  function placePill(animate) {
    const link = nav.querySelector(`[data-route="${activeRoute}"]`);
    if (!link) return;
    const from = pill.getBoundingClientRect();
    if (pillAnimation) pillAnimation.cancel();

    const navBox = nav.getBoundingClientRect();
    const to = link.getBoundingClientRect();
    pill.style.left = `${to.left - navBox.left - nav.clientLeft}px`;
    pill.style.top = `${to.top - navBox.top - nav.clientTop}px`;
    pill.style.width = `${to.width}px`;
    pill.style.height = `${to.height}px`;

    if (animate && from.width && canAnimate()) {
      pillAnimation = pill.animate(
        [
          { transform: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})` },
          { transform: 'none' }
        ],
        { duration: 320, easing: EASE_OUT }
      );
    }
  }

  function setActiveNav(route) {
    if (route === activeRoute) return;
    const first = activeRoute === null;
    activeRoute = route;
    navLinks.forEach((link) => {
      const active = link.dataset.route === route;
      link.classList.toggle('anchorActive', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    placePill(!first);
  }

  // 2. Scroll reveals. Elements are hidden here, not in the CSS, so content stays visible without JS.
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));

  function showNow(el) {
    el.classList.remove('reveal-pending', 'reveal-in');
    el.style.transitionDelay = '';
  }

  function setupReveals() {
    if (!('IntersectionObserver' in window) || motionQuery.matches) return;
    // The huge top margin counts everything above the viewport as seen, so jumps never skip an element
    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, i) => {
            const el = entry.target;
            observer.unobserve(el);
            if (!el.classList.contains('reveal-pending')) return;
            el.style.transitionDelay = `${Math.min(i, 4) * 60}ms`;
            el.classList.add('reveal-in');
            el.classList.remove('reveal-pending');
            setTimeout(() => showNow(el), 900);
          });
      },
      { rootMargin: '100000px 0px -6% 0px' }
    );
    revealEls.forEach((el) => {
      const box = el.getBoundingClientRect();
      const alreadySeen = box.height > 0 && box.top < window.innerHeight;
      if (alreadySeen) return;
      el.classList.add('reveal-pending');
      observer.observe(el);
    });
    const showAll = () => revealEls.forEach(showNow);
    window.addEventListener('beforeprint', showAll);
    motionQuery.addEventListener('change', () => motionQuery.matches && showAll());
  }

  // 3. Hash routing (#about, #projects, #certificates, #contact, #resume) with Back/Forward and refresh support
  const ROUTES = {
    about: { view: 'about' },
    projects: { view: 'about', section: 'projectsSection' },
    certificates: { view: 'about', section: 'certificatesSection', nav: 'about' },
    contact: { view: 'contact' },
    resume: { view: 'resume' }
  };
  const pageViews = document.querySelectorAll('.page-view');
  const projectsSection = document.getElementById('projectsSection');

  let currentRoute = null;
  let currentView = null;
  let spyLocked = false;
  let spyTimer = 0;
  let saveTimer = 0;
  let landingY = null;

  function routeFromHash() {
    const name = window.location.hash.slice(1).toLowerCase();
    return Object.prototype.hasOwnProperty.call(ROUTES, name) ? name : 'about';
  }

  function tidyUnknownHash() {
    const { hash } = window.location;
    if (hash && hash !== `#${routeFromHash()}`) {
      window.history.replaceState(window.history.state, '', `#${routeFromHash()}`);
    }
  }

  function replayEntrance(view) {
    view.querySelectorAll('.enter').forEach((el) => {
      el.style.animation = 'none';
      void el.offsetHeight;
      el.style.animation = '';
    });
  }

  function unlockSpy() {
    clearTimeout(spyTimer);
    spyLocked = false;
    updateSpy();
  }

  function scrollToY(y, smooth) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const top = Math.max(0, Math.min(y, max));
    if (smooth && !motionQuery.matches && Math.abs(top - window.scrollY) > 2) {
      // Hold the nav on the clicked item until the scroll settles
      spyLocked = true;
      clearTimeout(spyTimer);
      spyTimer = setTimeout(unlockSpy, 1500);
      window.scrollTo({ top, behavior: 'smooth' });
    } else {
      window.scrollTo({ top, behavior: 'auto' });
    }
  }

  function routeY(route) {
    const { section } = ROUTES[route];
    if (!section) return 0;
    const el = document.getElementById(section);
    // scroll-margin-top in the CSS leaves room for the sticky nav
    return el.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(el).scrollMarginTop);
  }

  function showRoute(route, { smooth = false, savedY = null } = {}) {
    const { view } = ROUTES[route];
    const viewChanged = view !== currentView;
    const firstLoad = currentView === null;
    clearTimeout(saveTimer);
    currentRoute = route;
    currentView = view;

    if (viewChanged) {
      document.body.dataset.view = view;
      pageViews.forEach((el) => {
        const active = el.id === `view-${view}`;
        el.classList.toggle('active-view', active);
        if (active && !firstLoad) replayEntrance(el);
      });
      if (view === 'resume') renderMobilePdf();
    }

    setActiveNav(ROUTES[route].nav || route);
    scrollToY(savedY === null ? routeY(route) : savedY, smooth && !viewChanged);
    // A restored position can sit in another section than the route names
    updateSpy();
    updateStuck();
  }

  function rememberScroll() {
    clearTimeout(saveTimer);
    window.history.replaceState({ y: Math.round(window.scrollY) }, '');
  }

  function goTo(route) {
    if (route !== currentRoute) {
      rememberScroll();
      window.history.pushState(null, '', `#${route}`);
    }
    showRoute(route, { smooth: true });
  }

  function stateY() {
    const state = window.history.state;
    return state && typeof state.y === 'number' ? state.y : null;
  }

  // While reading the home view, the nav follows the section on screen
  function updateSpy() {
    if (spyLocked || currentView !== 'about') return;
    const line = window.innerHeight * 0.4;
    const box = projectsSection.getBoundingClientRect();
    const inProjects = window.scrollY > 8 && box.top <= line && box.bottom > line;
    setActiveNav(inProjects ? 'projects' : 'about');
  }

  // Desktop: the nav tab gets a full-width bar behind it once it sticks to the top
  function updateStuck() {
    const { position, top } = getComputedStyle(navWrap);
    const pastEdge = navWrap.parentElement.getBoundingClientRect().top < parseFloat(top);
    navWrap.classList.toggle('isStuck', position === 'sticky' && pastEdge);
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const route = link.getAttribute('href').slice(1);
    if (!Object.prototype.hasOwnProperty.call(ROUTES, route)) return;
    e.preventDefault();
    goTo(route);
  });

  window.addEventListener('popstate', () => {
    tidyUnknownHash();
    showRoute(routeFromHash(), { savedY: stateY() });
  });

  let spyFrame = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (!spyFrame) {
        spyFrame = requestAnimationFrame(() => {
          spyFrame = 0;
          updateSpy();
          updateStuck();
        });
      }
      clearTimeout(saveTimer);
      saveTimer = setTimeout(rememberScroll, 200);
    },
    { passive: true }
  );
  window.addEventListener('scrollend', () => spyLocked && unlockSpy());
  ['wheel', 'touchstart'].forEach((type) =>
    window.addEventListener(type, () => spyLocked && unlockSpy(), { passive: true })
  );

  // 4. Project filter with an interruptible FLIP transition
  const filterBtns = document.querySelectorAll('.filterBtn');
  const projectList = document.querySelector('.projectList');
  const projectItems = Array.from(document.querySelectorAll('.projectItem'));
  const followers = Array.from(document.querySelectorAll('[data-flip-follow]'));
  let flipAnimations = [];

  function settleLeaving(item) {
    item.classList.remove('is-leaving');
    item.removeAttribute('style');
    item.inert = false;
  }

  function filterProjects(filter) {
    const matches = (item) => filter === 'all' || item.dataset.category.split(' ').includes(filter);
    const animate = canAnimate();

    // First: where everything is on screen right now, including mid-animation
    const before = new Map();
    if (animate) {
      [...projectItems, ...followers].forEach((el) => {
        if (!el.hidden) {
          before.set(el, { box: el.getBoundingClientRect(), opacity: Number(getComputedStyle(el).opacity) });
        }
      });
    }

    flipAnimations.forEach((animation) => animation.cancel());
    flipAnimations = [];
    projectItems.forEach(settleLeaving);
    projectList.querySelectorAll('[data-reveal]').forEach(showNow);
    projectItems.forEach((item) => {
      item.hidden = !matches(item);
    });
    if (!animate) return;

    // Last: read every new position before writing anything
    const listBox = projectList.getBoundingClientRect();
    const after = new Map();
    [...projectItems, ...followers].forEach((el) => {
      if (!el.hidden) after.set(el, el.getBoundingClientRect());
    });

    const play = (el, frames, options, done) => {
      const animation = el.animate(frames, { easing: EASE_OUT, ...options });
      if (done) animation.onfinish = done;
      flipAnimations.push(animation);
    };

    [...projectItems, ...followers].forEach((el) => {
      const was = before.get(el);
      const now = after.get(el);

      if (was && now) {
        const dx = was.box.left - now.left;
        const dy = was.box.top - now.top;
        if (!dx && !dy && was.opacity === 1) return;
        const far = Math.abs(dy) > window.innerHeight;
        play(
          el,
          far
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ transform: `translate(${dx}px, ${dy}px)`, opacity: was.opacity }, { transform: 'none', opacity: 1 }],
          { duration: 380 }
        );
      } else if (now) {
        play(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], {
          duration: 320,
          delay: 60,
          fill: 'backwards'
        });
      } else if (was) {
        // Leaving items fade out where they were, outside the layout
        el.hidden = false;
        el.inert = true;
        el.classList.add('is-leaving');
        el.style.left = `${was.box.left - listBox.left}px`;
        el.style.top = `${was.box.top - listBox.top}px`;
        el.style.width = `${was.box.width}px`;
        el.style.height = `${was.box.height}px`;
        play(el, [{ opacity: was.opacity }, { opacity: 0 }], { duration: 140, fill: 'forwards' }, () => {
          el.hidden = true;
          settleLeaving(el);
        });
      }
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      filterProjects(btn.dataset.filter);
    });
  });

  // 5. Contact form: validates and shows a toast
  const contactForm = document.getElementById('contactForm');
  const toastEl = document.getElementById('antToast');

  function showToast(msg) {
    if (!toastEl) return;
    const textSpan = toastEl.querySelector('.toast-text');
    if (textSpan) textSpan.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(() => {
      toastEl.classList.remove('show');
    }, 4000);
  }

  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = document.getElementById('contactName').value.trim();
      const emailVal = document.getElementById('contactEmail').value.trim();
      const descVal = document.getElementById('contactDescription').value.trim();

      if (!nameVal || !descVal) {
        showToast('Please fill in all required fields (*)');
        return;
      }

      // Open mailto or send form feedback
      showToast('Thank you for your kind response! Will get back to you soon.');
      contactForm.reset();
    });
  }

  // 6. Render All PDF Pages Clearly on Mobile/Tablet using PDF.js
  let pdfRendered = false;
  async function renderMobilePdf() {
    if (pdfRendered) return;
    const container = document.getElementById('pdfPagesContainer');
    if (!container || typeof window.pdfjsLib === 'undefined') return;

    pdfRendered = true;
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    try {
      const loadingTask = window.pdfjsLib.getDocument('assets/resume/CV_MaiPhucQui.pdf');
      const pdf = await loadingTask.promise;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const scale = 2.2; // High-DPI crisp rendering for mobile screens
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.className = 'pdf-page-canvas';
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        container.appendChild(canvas);
        await page.render({ canvasContext: context, viewport }).promise;
      }
    } catch (err) {
      console.error('PDF.js render error:', err);
    }
  }

  // 7. View counter: each browser adds at most one view per day, and only on the live site
  const COUNTER = { hosts: ['quiit.io.vn', 'phucquiit.vercel.app'], api: 'https://abacus.jasoncameron.dev', key: 'pf-7qk2m9xv4t/site-views' };

  async function showViewCount() {
    const el = document.getElementById('viewCounter');
    if (!el || typeof fetch !== 'function') return;
    const today = new Date().toDateString();
    let seen = null;
    try {
      seen = localStorage.getItem('viewCountedOn');
    } catch (err) {
      // Storage can be blocked, the visit is then counted on every load
    }
    const count = COUNTER.hosts.includes(window.location.hostname) && seen !== today;
    try {
      const res = await fetch(`${COUNTER.api}/${count ? 'hit' : 'get'}/${COUNTER.key}`, { referrerPolicy: 'no-referrer' });
      if (!res.ok) return;
      const { value } = await res.json();
      if (!Number.isFinite(value)) return;
      el.querySelector('span').textContent = `${value.toLocaleString('en-US')} ${value === 1 ? 'view' : 'views'}`;
      el.hidden = false;
      if (count) localStorage.setItem('viewCountedOn', today);
    } catch (err) {
      // Offline or service down: the counter simply stays hidden
    }
  }
  showViewCount();

  // 8. Certificate gallery: an endless strip that drifts to the right. It can be dragged, swiped
  // or stepped with the arrows, and holds still while someone is pointing at it.
  const MARQUEE_SPEED = 45; // pixels per second
  const certViewport = document.querySelector('.certViewport');
  const certTrack = document.getElementById('certTrack');
  const certCards = Array.from(certTrack.querySelectorAll('.certCard'));
  const certPager = document.querySelector('.certPager');
  const canHover = window.matchMedia('(hover: hover)');
  let stripWidth = 0; // one full set of certificates
  let cardStep = 0;
  let stripX = 0;
  let nudge = 0; // distance an arrow press still has to travel
  let glide = 0; // speed left over from a swipe
  let drag = null;
  let holdUntil = 0;
  let stripInView = false;
  let stripFrame = 0;
  let lastTime = 0;

  certCards.forEach((card, i) => {
    card.dataset.index = i;
  });
  // A second set follows the first, so the strip can loop without a gap
  Array.from(certTrack.children).forEach((item) => {
    const copy = item.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('a').tabIndex = -1;
    certTrack.append(copy);
  });
  certViewport.classList.add('isMarquee');
  certPager.hidden = false;

  function placeStrip() {
    if (!stripWidth) return;
    stripX = ((stripX % stripWidth) - stripWidth) % stripWidth;
    certTrack.style.transform = `translate3d(${stripX}px, 0, 0)`;
  }

  function measureStrip() {
    const items = certTrack.children;
    stripWidth = items[certCards.length].offsetLeft - items[0].offsetLeft;
    cardStep = items[1].offsetLeft - items[0].offsetLeft;
    placeStrip();
  }

  function stripIsHeld(now) {
    return (
      motionQuery.matches ||
      now < holdUntil ||
      document.querySelector('dialog[open]') ||
      (canHover.matches && certViewport.parentElement.matches(':hover')) ||
      certViewport.parentElement.querySelector(':focus-visible')
    );
  }

  function moveStrip(now) {
    const dt = Math.min(now - lastTime, 50) / 1000;
    lastTime = now;
    if (!drag) {
      const part = motionQuery.matches ? nudge : nudge * (1 - Math.exp(-dt * 9));
      nudge = Math.abs(nudge - part) < 0.5 ? 0 : nudge - part;
      glide *= Math.exp(-dt * 4);
      if (Math.abs(glide) < 8) glide = 0;
      stripX += part + glide * dt;
      if (!nudge && !glide && !stripIsHeld(now)) stripX += MARQUEE_SPEED * dt;
      placeStrip();
    }
    stripFrame = stripInView ? requestAnimationFrame(moveStrip) : 0;
  }

  function startStrip() {
    if (stripFrame || !stripInView) return;
    lastTime = performance.now();
    stripFrame = requestAnimationFrame(moveStrip);
  }

  // Bring a certificate to the middle unless it, or its copy, is already fully visible
  function revealCert(index) {
    const view = certViewport.getBoundingClientRect();
    const visible = [index, index + certCards.length].some((i) => {
      const box = certTrack.children[i].getBoundingClientRect();
      return box.left >= view.left && box.right <= view.right;
    });
    if (visible) return;
    nudge = 0;
    glide = 0;
    const item = certTrack.children[index];
    stripX = (view.width - item.offsetWidth) / 2 - item.offsetLeft;
    placeStrip();
  }

  measureStrip();
  if ('ResizeObserver' in window) new ResizeObserver(measureStrip).observe(certViewport);
  else window.addEventListener('resize', measureStrip);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        stripInView = entry.isIntersecting;
        // Load the whole strip before its cards drift into view
        if (stripInView) certTrack.querySelectorAll('img').forEach((img) => img.setAttribute('loading', 'eager'));
        startStrip();
      },
      { rootMargin: '300px 0px' }
    ).observe(certViewport);
  } else {
    stripInView = true;
    startStrip();
  }

  const stepStrip = (direction) => {
    glide = 0;
    nudge += direction * cardStep;
    holdUntil = performance.now() + 2500;
  };
  certPager.querySelector('.pagerPrev').addEventListener('click', () => stepStrip(1));
  certPager.querySelector('.pagerNext').addEventListener('click', () => stepStrip(-1));

  certViewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    nudge = 0;
    glide = 0;
    drag = { id: e.pointerId, startX: e.clientX, x: e.clientX, time: e.timeStamp, speed: 0, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.startX) < 6) return;
      drag.moved = true;
      drag.x = e.clientX;
      certViewport.setPointerCapture(e.pointerId);
    }
    const dx = e.clientX - drag.x;
    const dt = Math.max(e.timeStamp - drag.time, 1) / 1000;
    drag.speed = drag.speed * 0.6 + (dx / dt) * 0.4;
    drag.x = e.clientX;
    drag.time = e.timeStamp;
    stripX += dx;
    placeStrip();
  });
  let draggedAt = -Infinity;
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      draggedAt = performance.now();
      const paused = e.timeStamp - drag.time > 80;
      glide = paused || motionQuery.matches ? 0 : Math.max(-1800, Math.min(1800, drag.speed));
      holdUntil = draggedAt + 1200;
    }
    drag = null;
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  certViewport.addEventListener('dragstart', (e) => e.preventDefault());
  // The click that ends a drag must not open a certificate
  certViewport.addEventListener(
    'click',
    (e) => {
      if (performance.now() - draggedAt > 250) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );
  certTrack.addEventListener('focusin', (e) => {
    certViewport.scrollLeft = 0;
    if (e.target.matches(':focus-visible')) revealCert(Number(e.target.dataset.index));
  });

  // 9. Certificate viewer: arrows, arrow keys and swipe move between certificates
  const viewer = document.getElementById('certViewer');

  if (viewer && typeof viewer.showModal === 'function') {
    const root = document.documentElement;
    const image = viewer.querySelector('.certViewerImage');
    const title = viewer.querySelector('#certViewerTitle');
    const meta = viewer.querySelector('.certViewerMeta');
    const counter = viewer.querySelector('.certCount');
    const verify = viewer.querySelector('.certVerify');
    let index = 0;

    const showCert = (next, direction) => {
      index = (next + certCards.length) % certCards.length;
      const card = certCards[index];
      const name = card.querySelector('.certTitle').textContent;
      // The thumbnail stands in until the large image has loaded
      const { large } = card.dataset;
      image.src = card.querySelector('img').src;
      const loader = new Image();
      loader.onload = () => {
        if (certCards[index] === card) image.src = large;
      };
      loader.src = large;
      image.alt = `Certificate: ${name}`;
      title.textContent = name;
      meta.textContent = Array.from(card.querySelectorAll('.certMeta > *'), (el) => el.textContent).join(', ');
      counter.textContent = `${index + 1} / ${certCards.length}`;
      verify.href = card.href;
      if (direction && canAnimate()) {
        image.animate(
          [{ opacity: 0, transform: `translateX(${direction * 32}px)` }, { opacity: 1, transform: 'none' }],
          { duration: 280, easing: EASE_OUT }
        );
      }
    };
    const step = (direction) => showCert(index + direction, direction);

    certCards.forEach((card) => card.setAttribute('aria-haspopup', 'dialog'));
    certTrack.addEventListener('click', (e) => {
      const card = e.target.closest('.certCard');
      if (!card || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      showCert(Number(card.dataset.index), 0);
      // Keep the page from scrolling or shifting behind the viewer
      root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`;
      root.classList.add('isLocked');
      viewer.showModal();
    });

    viewer.addEventListener('close', () => {
      root.classList.remove('isLocked');
      root.style.paddingRight = '';
      revealCert(index);
      holdUntil = performance.now() + 2500;
      certCards[index].focus({ preventScroll: true });
    });
    viewer.querySelector('.certClose').addEventListener('click', () => viewer.close());
    viewer.querySelector('.certPrev').addEventListener('click', () => step(-1));
    viewer.querySelector('.certNext').addEventListener('click', () => step(1));
    viewer.addEventListener('click', (e) => {
      if (e.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });

    let touch = null;
    viewer.addEventListener(
      'touchstart',
      (e) => {
        touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      },
      { passive: true }
    );
    viewer.addEventListener('touchend', (e) => {
      if (!touch) return;
      const dx = e.changedTouches[0].clientX - touch.x;
      const dy = e.changedTouches[0].clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    });
  }

  // 10. Start: open the route in the URL, then set up what depends on layout
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  tidyUnknownHash();
  showRoute(routeFromHash(), { savedY: stateY() });
  landingY = window.scrollY;
  setupReveals();

  // Web fonts change text height and nav widths, so re-align once they are in
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      placePill(false);
      if (stateY() === null && Math.abs(window.scrollY - landingY) < 2) {
        scrollToY(routeY(currentRoute), false);
      }
    });
  }
  const onNavResize = () => {
    placePill(false);
    updateStuck();
  };
  if ('ResizeObserver' in window) new ResizeObserver(onNavResize).observe(nav);
  else window.addEventListener('resize', onNavResize);
});
