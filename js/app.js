(() => {
  'use strict';

  const THEMES = ['neutral', 'slytherin', 'ravenclaw', 'hufflepuff', 'gryffindor'];

  const root = document.documentElement;
  const flashEl = document.getElementById('theme-flash');
  const clockEl = document.getElementById('sys-clock');
  const btnCrt = document.getElementById('btn-crt');
  const crtLabel = document.getElementById('crt-label');

  // Panel 03: ./godot_apps
  const gameGridEl = document.getElementById('game-grid');
  const appsCountTag = document.getElementById('apps-count-tag');

  /* ------------------------------------------------------------------------
   * House Themes, Screen Shake & CRT Toggle
   * ---------------------------------------------------------------------- */
  function triggerShake() {
    document.body.classList.remove('is-shaking');
    if (flashEl) flashEl.classList.remove('is-flashing');
    // Force reflow so rapid consecutive clicks always replay the shake
    void document.body.offsetWidth;
    document.body.classList.add('is-shaking');
    if (flashEl) flashEl.classList.add('is-flashing');
  }

  document.body.addEventListener('animationend', (e) => {
    if (e.animationName === 'site-shake') {
      document.body.classList.remove('is-shaking');
    }
  });

  if (flashEl) {
    flashEl.addEventListener('animationend', () => {
      flashEl.classList.remove('is-flashing');
    });
  }

  function applyHouseTheme(theme, options = {}) {
    const valid = THEMES.includes(theme) ? theme : 'neutral';
    root.setAttribute('data-theme', valid);
    window.dispatchEvent(new CustomEvent('house-theme-changed', { detail: { theme: valid } }));

    if (options.shake) {
      triggerShake();
    }
  }

  // Expose globally so clicking any hourglass in js/hourglasses.js can switch & shake
  window.applyHouseTheme = applyHouseTheme;

  function setCrt(enabled) {
    const val = enabled ? 'on' : 'off';
    root.setAttribute('data-crt', val);
    crtLabel.textContent = val.toUpperCase();
    try {
      localStorage.setItem('arcade_crt', val);
    } catch (_) {}
  }

  btnCrt.addEventListener('click', () => {
    setCrt(root.getAttribute('data-crt') === 'off');
  });

  // Always start in monochrome neutral crest state until a house hourglass is clicked
  applyHouseTheme('neutral', { shake: false });

  try {
    const savedCrt = localStorage.getItem('arcade_crt');
    if (savedCrt) setCrt(savedCrt !== 'off');
  } catch (_) {}

  /* ------------------------------------------------------------------------
   * Live Top-Bar UTC Clock
   * ---------------------------------------------------------------------- */
  function updateClock() {
    const now = new Date();
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    const ss = String(now.getUTCSeconds()).padStart(2, '0');
    clockEl.textContent = `${hh}:${mm}:${ss} UTC`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  /* ------------------------------------------------------------------------
   * Panel 03: Auto-Detected ./godot_apps Loader
   * ---------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderEmptyState() {
    appsCountTag.textContent = '00 GAMES';
    gameGridEl.innerHTML = `
      <div class="empty-vault">
        <h3 class="empty-vault__title">[ NO GAMES AVAILABLE YET ]</h3>
        <p class="empty-vault__text">
          Drop a game folder with an <code>index.html</code> (plus optional <code>cover.png</code>
          and <code>meta.json</code>) inside <code>./godot_apps/</code> to feature it here.
        </p>
      </div>
    `;
  }

  function renderApps(apps) {
    if (!apps || apps.length === 0) {
      renderEmptyState();
      return;
    }

    const label = apps.length === 1 ? 'GAME' : 'GAMES';
    appsCountTag.textContent = `${String(apps.length).padStart(2, '0')} ${label}`;
    gameGridEl.innerHTML = '';

    apps.forEach((app, idx) => {
      const card = document.createElement('article');
      card.className = 'game-card';
      const slotNum = String(idx + 1).padStart(2, '0');
      const genre = app.genre || 'Arcade';
      const gamePath = escapeHtml(app.path);
      const safeTitle = escapeHtml(app.title);

      const thumbInner = app.thumbnail
        ? `<img src="${escapeHtml(app.thumbnail)}" alt="${safeTitle} cover art" loading="lazy" />`
        : `<div class="game-card__poster" aria-hidden="true">
             <span class="game-card__poster-eyebrow">CARTRIDGE ${slotNum}</span>
             <span class="game-card__poster-title">${safeTitle}</span>
             <span class="game-card__poster-play">▶ CLICK TO PLAY</span>
           </div>`;

      const tagsHtml = (app.tags || [])
        .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
        .join('');

      const controlsText = app.controls ? escapeHtml(app.controls) : 'Click / Tap to play';

      card.innerHTML = `
        <a href="${gamePath}" target="_blank" rel="noopener noreferrer" class="game-card__thumb" aria-label="Play ${safeTitle}">
          ${thumbInner}
          <span class="game-card__genre">${escapeHtml(genre)}</span>
          <span class="game-card__thumb-cta" aria-hidden="true">▶ PLAY</span>
        </a>
        <div class="game-card__body">
          <div class="game-card__title-row">
            <h3 class="game-card__title">${safeTitle}</h3>
            <span class="game-card__slot">#${slotNum}</span>
          </div>
          <p class="game-card__desc">${escapeHtml(app.description || '')}</p>
          ${tagsHtml ? `<div class="game-card__tags">${tagsHtml}</div>` : ''}
          <div class="game-card__footer">
            <span class="game-card__controls" title="Controls">${controlsText}</span>
            <a href="${gamePath}" target="_blank" rel="noopener noreferrer" class="btn-play">[ PLAY ↗ ]</a>
          </div>
        </div>
      `;

      gameGridEl.appendChild(card);
    });
  }

  async function loadGodotApps() {
    try {
      const res = await fetch('godot_apps/manifest.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      renderApps(Array.isArray(data.apps) ? data.apps : []);
    } catch (_) {
      renderEmptyState();
    }
  }

  loadGodotApps();
})();
