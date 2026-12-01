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
    appsCountTag.textContent = '00 DETECTED';
    gameGridEl.innerHTML = `
      <div class="empty-vault">
        <h3 class="empty-vault__title">[ NO GODOT BUILDS DETECTED IN ./godot_apps ]</h3>
        <p class="empty-vault__text">
          Export any single-threaded Godot Web game into its own subfolder inside
          <code>./godot_apps/&lt;game-name&gt;/</code>. Netlify automatically scans this folder on
          deploy and adds a card here (locally, run <code>node scripts/scan-godot-apps.js</code>).
        </p>
      </div>
    `;
  }

  function renderApps(apps) {
    if (!apps || apps.length === 0) {
      renderEmptyState();
      return;
    }

    appsCountTag.textContent = `${String(apps.length).padStart(2, '0')} DETECTED`;
    gameGridEl.innerHTML = '';

    apps.forEach((app, idx) => {
      const card = document.createElement('article');
      card.className = 'game-card';
      const slotNum = String(idx + 1).padStart(2, '0');

      const thumbHtml = app.thumbnail
        ? `<img src="${escapeHtml(app.thumbnail)}" alt="${escapeHtml(app.title)}" loading="lazy" />`
        : `<pre class="game-card__ascii-thumb" aria-hidden="true">+------------------------+\n|  ${escapeHtml(
            app.id.toUpperCase().slice(0, 20).padEnd(20, ' ')
          )}  |\n|    [ GODOT // WASM ]   |\n+------------------------+</pre>`;

      const tagsHtml = (app.tags || [])
        .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
        .join('');

      card.innerHTML = `
        <div class="game-card__header">
          <span class="game-card__id">APP_${slotNum} // ${escapeHtml(app.id)}</span>
          <span class="badge">READY</span>
        </div>
        <div class="game-card__thumb">${thumbHtml}</div>
        <div class="game-card__body">
          <h3 class="game-card__title">${escapeHtml(app.title)}</h3>
          <p class="game-card__desc">${escapeHtml(app.description || '')}</p>
          <div class="game-card__tags">${tagsHtml}</div>
          <div class="game-card__footer">
            <span class="game-card__engine">${escapeHtml(app.engine || 'GODOT // WASM')}</span>
            <a href="${escapeHtml(app.path)}" target="_blank" rel="noopener noreferrer" class="btn-play">[ EXECUTE ↗ ]</a>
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
