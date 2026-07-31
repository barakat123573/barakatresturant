/* ═══════════════════════════════════════════════════════════════
   LOCATION RESTAURANT — script.js
   Three.js · Lenis · GSAP · Menu JSON · All interactions
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ─────────────────────────────────────────
   CONSTANTS & STATE
───────────────────────────────────────── */
const MENU_JSON_PATH = 'menu.json'; // ← JSON integration point: change path if needed
let menuData = null;
let activeCategory = 0;
let lenis = null;

/* ─────────────────────────────────────────
   1. LOADER
───────────────────────────────────────── */
function initLoader() {
  const loader = document.getElementById('loader');
  // Hide loader after bar animation completes (≈ 2.2 s)
  setTimeout(() => {
    loader.classList.add('hide');
    loader.addEventListener('animationend', () => {
      loader.style.display = 'none';
      // Kick off entrance animations once loader is gone
      triggerHeroEntrance();
    }, { once: true });
  }, 2200);
}

/* ─────────────────────────────────────────
   2. LENIS — Ultra-smooth scroll
───────────────────────────────────────── */
function initLenis() {
  lenis = new Lenis({
    duration: 1.2,
    easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 2,
  });

  // Tick loop
  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  // Integrate with GSAP ScrollTrigger
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Smooth anchor links
  document.querySelectorAll('.smooth-link').forEach(link => {
    link.addEventListener('click', e => {
      const href = link.getAttribute('href');
      if (href && href.startsWith('#')) {
        e.preventDefault();
        const target = document.querySelector(href);
        if (target) lenis.scrollTo(target, { offset: -72, duration: 1.6 });
        // Close mobile menu if open
        closeMobileNav();
      }
    });
  });
}

/* ─────────────────────────────────────────
   3. THREE.JS — Floating particles + mouse-reactive bg
───────────────────────────────────────── */
function initThreeJS() {
  const canvas = document.getElementById('bg-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 5;

  /* ── Particles ── */
  const PARTICLE_COUNT = 120;
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const scales    = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3]     = (Math.random() - .5) * 16;
    positions[i * 3 + 1] = (Math.random() - .5) * 16;
    positions[i * 3 + 2] = (Math.random() - .5) * 8;
    scales[i]             = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale',   new THREE.BufferAttribute(scales, 1));

  // Custom shader for premium glow dots
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime:         { value: 0 },
      uMouseX:       { value: 0 },
      uMouseY:       { value: 0 },
      uPixelRatio:   { value: renderer.getPixelRatio() },
      uAccentColor:  { value: new THREE.Color(0xc9a96e) },
    },
    vertexShader: /* glsl */`
      attribute float aScale;
      uniform float uTime;
      uniform float uMouseX;
      uniform float uMouseY;
      uniform float uPixelRatio;

      varying float vOpacity;

      void main() {
        vec3 pos = position;

        // Gentle float animation
        pos.y += sin(uTime * 0.4 + pos.x * 0.8) * 0.15;
        pos.x += cos(uTime * 0.3 + pos.y * 0.6) * 0.1;

        // Subtle mouse repulsion
        float dx = pos.x - uMouseX * 8.0;
        float dy = pos.y - uMouseY * 8.0;
        float dist = sqrt(dx * dx + dy * dy);
        float repel = smoothstep(2.0, 0.0, dist) * 0.5;
        pos.x += dx * repel * 0.08;
        pos.y += dy * repel * 0.08;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Size varies with depth
        float size = aScale * 3.0 + 1.5;
        gl_PointSize = size * uPixelRatio * (300.0 / -mvPos.z);

        vOpacity = aScale * 0.6 + 0.1;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uAccentColor;
      varying float vOpacity;

      void main() {
        // Soft circular point
        float d = distance(gl_PointCoord, vec2(0.5));
        float alpha = (1.0 - smoothstep(0.35, 0.5, d)) * vOpacity;
        gl_FragColor = vec4(uAccentColor, alpha);
      }
    `,
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);

  /* ── Mouse tracking ── */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('mousemove', e => {
    mouse.tx = (e.clientX / window.innerWidth)  * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  /* ── Resize ── */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  });

  /* ── Animate ── */
  let clock = 0;
  function animate() {
    requestAnimationFrame(animate);
    clock += 0.01;

    // Smooth mouse lerp
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;

    material.uniforms.uTime.value   = clock;
    material.uniforms.uMouseX.value = mouse.x;
    material.uniforms.uMouseY.value = mouse.y;

    // Very gentle camera drift
    camera.position.x = mouse.x * 0.3;
    camera.position.y = mouse.y * 0.2;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
  }
  animate();

  /* ── Update accent color when theme changes ── */
  window.__updateParticleTheme = (isDark) => {
    material.uniforms.uAccentColor.value.set(isDark ? 0xd4ad72 : 0xc9a96e);
  };
}

/* ─────────────────────────────────────────
   4. NAVBAR BEHAVIOR
───────────────────────────────────────── */
function initNavbar() {
  const navbar = document.getElementById('navbar');
  let lastY = 0;

  // Start transparent
  navbar.classList.add('navbar--transparent');

  lenis.on('scroll', ({ scroll }) => {
    if (scroll > 60) {
      navbar.classList.remove('navbar--transparent');
      navbar.classList.add('navbar--scrolled');
    } else {
      navbar.classList.add('navbar--transparent');
      navbar.classList.remove('navbar--scrolled');
    }
    lastY = scroll;
  });
}

/* ─────────────────────────────────────────
   5. MOBILE NAV
───────────────────────────────────────── */
function initMobileNav() {
  const hamburger = document.getElementById('hamburger');
  const mobileNav = document.getElementById('mobile-nav');
  const closeBtn  = document.getElementById('mobile-close');

  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileNav.classList.toggle('open');
    // Lock / unlock body scroll
    if (mobileNav.classList.contains('open')) {
      lenis.stop();
    } else {
      lenis.start();
    }
  });

  closeBtn.addEventListener('click', closeMobileNav);
}

function closeMobileNav() {
  const hamburger = document.getElementById('hamburger');
  const mobileNav = document.getElementById('mobile-nav');
  hamburger.classList.remove('open');
  mobileNav.classList.remove('open');
  if (lenis) lenis.start();
}

/* ─────────────────────────────────────────
   6. THEME SWITCHER
───────────────────────────────────────── */
function initTheme() {
  const btn   = document.getElementById('theme-toggle');
  const html  = document.documentElement;
  // Flash overlay for smooth theme switch
  const flash = document.createElement('div');
  flash.className = 'theme-flash';
  document.body.appendChild(flash);

  const saved = localStorage.getItem('theme') || 'light';
  html.dataset.theme = saved;
  html.className     = saved + '-theme';

  btn.addEventListener('click', () => {
    const isDark = html.dataset.theme === 'light';
    // Quick flash
    flash.classList.add('flash');
    setTimeout(() => flash.classList.remove('flash'), 150);

    html.dataset.theme = isDark ? 'dark' : 'light';
    html.className     = (isDark ? 'dark' : 'light') + '-theme';
    localStorage.setItem('theme', html.dataset.theme);

    // Update Three.js particle color
    if (window.__updateParticleTheme) window.__updateParticleTheme(isDark);
  });
}

/* ─────────────────────────────────────────
   7. GSAP — Hero entrance animation
───────────────────────────────────────── */
function triggerHeroEntrance() {
  gsap.registerPlugin(ScrollTrigger);

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

  // Eyebrow word
  tl.from('.hero__eyebrow', { y: 30, opacity: 0, duration: .8 })

  // Title lines stagger
  .from('.hero__title-line', {
    y: 80,
    opacity: 0,
    duration: 1,
    stagger: .15,
  }, '-=.4')

  // Subtitle + CTA
  .from('.hero__subtitle', { y: 20, opacity: 0, duration: .7 }, '-=.5')
  .from('.hero__actions .btn', {
    y: 20, opacity: 0, duration: .6, stagger: .12
  }, '-=.4')
  .from('.hero__scroll-hint', { opacity: 0, duration: .8 }, '-=.2');
}

/* ─────────────────────────────────────────
   8. SCROLL REVEAL (vanilla IntersectionObserver)
───────────────────────────────────────── */
function initScrollReveal() {
  const revealEls = document.querySelectorAll('.scroll-reveal');

  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealEls.forEach(el => io.observe(el));
}

/* ─────────────────────────────────────────
   9. COUNTING ANIMATION for stats
───────────────────────────────────────── */
function initCountingStats() {
  const stats = document.querySelectorAll('.stat[data-count]');

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el      = entry.target;
      const target  = parseInt(el.dataset.count, 10);
      const numEl   = el.querySelector('.stat__num');
      const dur     = 1600;
      const start   = performance.now();

      function step(now) {
        const elapsed = now - start;
        const t       = Math.min(elapsed / dur, 1);
        const ease    = 1 - Math.pow(1 - t, 3); // cubic ease-out
        const val     = Math.round(ease * target);
        numEl.textContent = target >= 1000
          ? val.toLocaleString()
          : val;
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      io.unobserve(el);
    });
  }, { threshold: 0.5 });

  stats.forEach(s => io.observe(s));
}

/* ─────────────────────────────────────────
   10. MENU — Load from JSON & render
───────────────────────────────────────── */
async function loadMenu() {
  try {
    // ── JSON integration point ──────────────────────────────────────
    // Fetches menu.json from the same directory. If your JSON lives
    // elsewhere, update MENU_JSON_PATH at the top of this file.
    const res  = await fetch(MENU_JSON_PATH);
    menuData   = await res.json();
    renderMenuTabs();
    renderMenuItems(0);
  } catch (err) {
    console.error('Failed to load menu.json:', err);
    document.getElementById('menu-grid').innerHTML =
      `<p style="color:var(--text-muted);padding:2rem;">Menu data unavailable. Please ensure menu.json is present.</p>`;
  }
}

/* Build category tabs */
function renderMenuTabs() {
  const tabsEl = document.getElementById('menu-tabs');
  tabsEl.innerHTML = '';

  menuData.categories.forEach((cat, i) => {
    const btn = document.createElement('button');
    btn.className  = 'menu__tab' + (i === 0 ? ' active' : '');
    btn.textContent = cat.name;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    btn.setAttribute('aria-controls', 'menu-grid');

    btn.addEventListener('click', () => {
      if (activeCategory === i) return;
      // Animate out current grid
      animateGridOut(() => {
        // Update tab state
        tabsEl.querySelectorAll('.menu__tab').forEach((t, idx) => {
          t.classList.toggle('active', idx === i);
          t.setAttribute('aria-selected', idx === i ? 'true' : 'false');
        });
        activeCategory = i;
        renderMenuItems(i);
      });
    });

    tabsEl.appendChild(btn);
  });
}

/* Animate grid out */
function animateGridOut(callback) {
  const cards = document.querySelectorAll('.menu-card');
  let done = false;
  cards.forEach((c, i) => {
    c.style.transition = `opacity .25s ${i * 20}ms, transform .25s ${i * 20}ms`;
    c.style.opacity    = '0';
    c.style.transform  = 'translateY(-12px)';
  });
  setTimeout(() => { if (!done) { done = true; callback(); } }, 300);
}

/* Render items for selected category */
function renderMenuItems(categoryIndex) {
  const grid     = document.getElementById('menu-grid');
  const titleEl  = document.getElementById('active-category-title');
  const category = menuData.categories[categoryIndex];

  // Update heading
  titleEl.textContent = category.name;

  // Clear grid
  grid.innerHTML = '';

  // Build cards with stagger animation
  category.items.forEach((item, i) => {
    const card = buildMenuCard(item);
    grid.appendChild(card);

    // Stagger reveal using requestAnimationFrame
    const delay = 40 + i * 45;
    setTimeout(() => {
      card.style.transition = `opacity .5s ${delay}ms var(--ease), transform .5s ${delay}ms var(--ease)`;
      card.classList.add('visible');
    }, 50);
  });

  // Scroll category title into view nicely
  if (activeCategory !== 0) {
    const menuSection = document.getElementById('menu');
    lenis.scrollTo(menuSection, { offset: -80, duration: 1 });
  }
}

/* Build a single menu card DOM element */
function buildMenuCard(item) {
  const card = document.createElement('article');
  card.className = 'menu-card';
  card.setAttribute('role', 'listitem');

  card.innerHTML = `
    <div class="menu-card__header">
      <div class="menu-card__names">
        <p class="menu-card__name-en">${escapeHtml(item.name_en)}</p>
        <p class="menu-card__name-ar">${escapeHtml(item.name_ar)}</p>
      </div>
      <span class="menu-card__price">${escapeHtml(item.price)}</span>
    </div>
    <hr class="menu-card__divider" />
    <span class="menu-card__id">#${String(item.id).padStart(3, '0')}</span>
  `;

  // Micro interaction: tilt on hover (desktop only)
  if (!('ontouchstart' in window)) {
    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      const cx   = rect.left + rect.width  / 2;
      const cy   = rect.top  + rect.height / 2;
      const dx   = (e.clientX - cx) / (rect.width  / 2);
      const dy   = (e.clientY - cy) / (rect.height / 2);
      card.style.transform = `translateY(-4px) rotateX(${-dy * 3}deg) rotateY(${dx * 3}deg)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  }

  return card;
}

/* Utility: escape HTML to prevent XSS */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

/* ─────────────────────────────────────────
   11. SEARCH
───────────────────────────────────────── */
function initSearch() {
  const searchBtn     = document.getElementById('search-btn');
  const searchOverlay = document.getElementById('search-overlay');
  const searchClose   = document.getElementById('search-close');
  const searchInput   = document.getElementById('search-input');
  const searchResults = document.getElementById('search-results');

  function openSearch() {
    searchOverlay.classList.add('open');
    lenis.stop();
    setTimeout(() => searchInput.focus(), 200);
  }

  function closeSearch() {
    searchOverlay.classList.remove('open');
    lenis.start();
    searchInput.value = '';
    searchResults.innerHTML = '';
  }

  searchBtn.addEventListener('click', openSearch);
  searchClose.addEventListener('click', closeSearch);

  // Close on backdrop click
  searchOverlay.addEventListener('click', e => {
    if (e.target === searchOverlay) closeSearch();
  });

  // ESC key closes
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (searchOverlay.classList.contains('open')) closeSearch();
      if (document.getElementById('mobile-nav').classList.contains('open')) closeMobileNav();
    }
  });

  // Live search
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q || !menuData) { searchResults.innerHTML = ''; return; }

    // Search across all categories and items
    const results = [];
    menuData.categories.forEach(cat => {
      cat.items.forEach(item => {
        if (
          item.name_en.toLowerCase().includes(q) ||
          item.name_ar.includes(q)
        ) {
          results.push({ item, cat: cat.name });
        }
      });
    });

    if (results.length === 0) {
      searchResults.innerHTML = `<p class="search-no-result">No items found for "<strong>${escapeHtml(q)}</strong>"</p>`;
      return;
    }

    // Show up to 20 results
    searchResults.innerHTML = results.slice(0, 20).map((r, i) => `
      <div class="search-result-item" style="animation-delay:${i * 30}ms">
        <div class="search-result-item__left">
          <span class="search-result-item__name">${highlight(r.item.name_en, q)}</span>
          <span class="search-result-item__cat">${escapeHtml(r.cat)}</span>
        </div>
        <span class="search-result-item__price">EGP ${escapeHtml(r.item.price)}</span>
      </div>
    `).join('');
  });
}

/* Highlight matched text */
function highlight(text, query) {
  const escaped = escapeHtml(text);
  const re      = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, 'gi');
  return escaped.replace(re, `<mark style="background:rgba(201,169,110,.35);border-radius:2px;color:inherit;">$1</mark>`);
}

/* ─────────────────────────────────────────
   12. FOOTER YEAR
───────────────────────────────────────── */
function setFooterYear() {
  const el = document.getElementById('copy-year');
  if (el) el.textContent = new Date().getFullYear();
}

/* ─────────────────────────────────────────
   13. INIT — Boot sequence
───────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Render Lucide icons
  lucide.createIcons();

  // Boot sequence
  initLoader();
  initLenis();
  initThreeJS();
  initTheme();
  initNavbar();
  initMobileNav();
  initSearch();
  initScrollReveal();
  initCountingStats();
  loadMenu();       // ← Fetches menu.json and builds the menu
  setFooterYear();
});