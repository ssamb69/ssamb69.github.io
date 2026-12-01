(() => {
  'use strict';

  // Panel 02 launcher preview elements
  const statusTag = document.getElementById('monday-status-tag');
  const previewUtc = document.getElementById('monday-preview-utc');
  const previewZones = document.getElementById('monday-preview-zones');
  const previewState = document.getElementById('monday-preview-state');
  const btnLaunch = document.getElementById('btn-launch-monday');

  // Modal elements
  const modal = document.getElementById('monday-modal');
  const btnClose = document.getElementById('btn-close-monday');
  const btnSim = document.getElementById('btn-monday-sim');
  const modeBadge = document.getElementById('monday-mode-badge');
  const appUtc = document.getElementById('monday-app-utc');
  const appLocal = document.getElementById('monday-app-local');
  const appCoverage = document.getElementById('monday-app-coverage');
  const clocksEl = document.getElementById('monday-clocks');
  const canvas = document.getElementById('monday-map-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  if (!canvas || !ctx) return;

  const MAP_W = 1200;
  const MAP_H = 600;
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  // Real IANA timezones for countries with political/half-hour/DST rules
  // (Remaining countries automatically use their geographic centroid UTC offset)
  const COUNTRY_TZ = {
    AFG: 'Asia/Kabul',
    ARE: 'Asia/Dubai',
    ARG: 'America/Argentina/Buenos_Aires',
    AUS: 'Australia/Sydney',
    AUT: 'Europe/Vienna',
    BEL: 'Europe/Brussels',
    BGD: 'Asia/Dhaka',
    BGR: 'Europe/Sofia',
    BOL: 'America/La_Paz',
    BRA: 'America/Sao_Paulo',
    CAN: 'America/Toronto',
    CHE: 'Europe/Zurich',
    CHL: 'America/Santiago',
    CHN: 'Asia/Shanghai',
    COL: 'America/Bogota',
    CUB: 'America/Havana',
    CZE: 'Europe/Prague',
    DEU: 'Europe/Berlin',
    DNK: 'Europe/Copenhagen',
    DZA: 'Africa/Algiers',
    EGY: 'Africa/Cairo',
    ESP: 'Europe/Madrid',
    EST: 'Europe/Tallinn',
    ETH: 'Africa/Addis_Ababa',
    FIN: 'Europe/Helsinki',
    FRA: 'Europe/Paris',
    GBR: 'Europe/London',
    GRC: 'Europe/Athens',
    GRL: 'America/Nuuk',
    HRV: 'Europe/Zagreb',
    HUN: 'Europe/Budapest',
    IDN: 'Asia/Jakarta',
    IND: 'Asia/Kolkata',
    IRL: 'Europe/Dublin',
    IRN: 'Asia/Tehran',
    IRQ: 'Asia/Baghdad',
    ISL: 'Atlantic/Reykjavik',
    ISR: 'Asia/Jerusalem',
    ITA: 'Europe/Rome',
    JPN: 'Asia/Tokyo',
    KAZ: 'Asia/Almaty',
    KEN: 'Africa/Nairobi',
    KOR: 'Asia/Seoul',
    LKA: 'Asia/Colombo',
    LTU: 'Europe/Vilnius',
    LVA: 'Europe/Riga',
    MAR: 'Africa/Casablanca',
    MEX: 'America/Mexico_City',
    MMR: 'Asia/Yangon',
    MNG: 'Asia/Ulaanbaatar',
    MYS: 'Asia/Kuala_Lumpur',
    NGA: 'Africa/Lagos',
    NLD: 'Europe/Amsterdam',
    NOR: 'Europe/Oslo',
    NPL: 'Asia/Kathmandu',
    NZL: 'Pacific/Auckland',
    PAK: 'Asia/Karachi',
    PER: 'America/Lima',
    PHL: 'Asia/Manila',
    POL: 'Europe/Warsaw',
    PRK: 'Asia/Pyongyang',
    PRT: 'Europe/Lisbon',
    ROU: 'Europe/Bucharest',
    RUS: 'Europe/Moscow',
    SAU: 'Asia/Riyadh',
    SRB: 'Europe/Belgrade',
    SVK: 'Europe/Bratislava',
    SVN: 'Europe/Ljubljana',
    SWE: 'Europe/Stockholm',
    THA: 'Asia/Bangkok',
    TUN: 'Africa/Tunis',
    TUR: 'Europe/Istanbul',
    TWN: 'Asia/Taipei',
    UKR: 'Europe/Kyiv',
    URY: 'America/Montevideo',
    USA: 'America/New_York',
    UZB: 'Asia/Tashkent',
    VEN: 'America/Caracas',
    VNM: 'Asia/Ho_Chi_Minh',
    ZAF: 'Africa/Johannesburg',
  };

  // Key global cities with real coordinates + IANA timezones
  const WORLD_ZONES = [
    { city: 'Baker Island', code: 'BKR', offset: -12, tz: null, lon: -176.47, lat: 0.19 },
    { city: 'Honolulu',     code: 'HNL', offset: -10, tz: 'Pacific/Honolulu', lon: -157.85, lat: 21.31 },
    { city: 'Los Angeles',  code: 'LAX', offset: -8,  tz: 'America/Los_Angeles', lon: -118.24, lat: 34.05 },
    { city: 'Mexico City',  code: 'MEX', offset: -6,  tz: 'America/Mexico_City', lon: -99.13,  lat: 19.43 },
    { city: 'New York',     code: 'NYC', offset: -5,  tz: 'America/New_York', lon: -74.00,  lat: 40.71 },
    { city: 'Sao Paulo',    code: 'SAO', offset: -3,  tz: 'America/Sao_Paulo', lon: -46.63,  lat: -23.55 },
    { city: 'London',       code: 'LDN', offset: 0,   tz: 'Europe/London', lon: -0.12,   lat: 51.50 },
    { city: 'Paris',        code: 'PAR', offset: 1,   tz: 'Europe/Paris', lon: 2.35,    lat: 48.85 },
    { city: 'Cairo',        code: 'CAI', offset: 2,   tz: 'Africa/Cairo', lon: 31.23,   lat: 30.04 },
    { city: 'Dubai',        code: 'DXB', offset: 4,   tz: 'Asia/Dubai', lon: 55.27,   lat: 25.20 },
    { city: 'Bangkok',      code: 'BKK', offset: 7,   tz: 'Asia/Bangkok', lon: 100.50,  lat: 13.75 },
    { city: 'Tokyo',        code: 'TYO', offset: 9,   tz: 'Asia/Tokyo', lon: 139.69,  lat: 35.68 },
    { city: 'Sydney',       code: 'SYD', offset: 10,  tz: 'Australia/Sydney', lon: 151.20,  lat: -33.86 },
    { city: 'Auckland',     code: 'AKL', offset: 12,  tz: 'Pacific/Auckland', lon: 174.76,  lat: -36.84 },
    { city: 'Kiritimati',   code: 'CXI', offset: 14,  tz: 'Pacific/Kiritimati', lon: -157.40, lat: 1.87 },
  ];

  // Cached Intl.DateTimeFormat instances per timezone for fast rendering
  const fmtCache = {};
  function getFormatter(tz) {
    if (!fmtCache[tz]) {
      fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    }
    return fmtCache[tz];
  }

  function getInfoForZone(baseDate, tz, fallbackOffset) {
    if (tz) {
      try {
        const parts = getFormatter(tz).formatToParts(baseDate);
        let wd = 'SUN', hh = '00', mm = '00', ss = '00';
        for (const p of parts) {
          if (p.type === 'weekday') wd = p.value.toUpperCase().slice(0, 3);
          else if (p.type === 'hour') hh = p.value === '24' ? '00' : p.value;
          else if (p.type === 'minute') mm = p.value;
          else if (p.type === 'second') ss = p.value;
        }
        return {
          dayName: wd,
          isMonday: wd === 'MON',
          timeStr: `${hh}:${mm}:${ss}`,
        };
      } catch (_) {}
    }
    const shifted = new Date(baseDate.getTime() + (fallbackOffset || 0) * 3600 * 1000);
    const dayIdx = shifted.getUTCDay();
    const hh = String(shifted.getUTCHours()).padStart(2, '0');
    const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
    const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
    return {
      dayName: DAYS[dayIdx],
      isMonday: dayIdx === 1,
      timeStr: `${hh}:${mm}:${ss}`,
    };
  }

  function lonToX(lon) {
    return ((lon + 180) / 360) * MAP_W;
  }

  function latToY(lat) {
    return ((90 - lat) / 180) * MAP_H;
  }

  // Country list: { id, name, path, tz, fallbackOffset }
  let countries = [];
  let geoLoaded = false;
  let geoError = false;

  function traceRing(path, ring) {
    if (!ring || ring.length < 2) return;
    path.moveTo(lonToX(ring[0][0]), latToY(ring[0][1]));
    for (let i = 1; i < ring.length; i++) {
      path.lineTo(lonToX(ring[i][0]), latToY(ring[i][1]));
    }
    path.closePath();
  }

  function computeCentroidLon(geom) {
    let bestRing = null;
    if (geom.type === 'Polygon') {
      bestRing = geom.coordinates[0];
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        if (!bestRing || poly[0].length > bestRing.length) {
          bestRing = poly[0];
        }
      }
    }
    if (!bestRing || !bestRing.length) return 0;
    let sum = 0;
    for (const pt of bestRing) sum += pt[0];
    return sum / bestRing.length;
  }

  async function loadWorldGeoJson() {
    try {
      const res = await fetch('data/world.geojson');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const geo = await res.json();
      const list = [];

      for (const feature of geo.features || []) {
        const geom = feature.geometry;
        if (!geom) continue;
        const path = new Path2D();
        if (geom.type === 'Polygon') {
          for (const ring of geom.coordinates) traceRing(path, ring);
        } else if (geom.type === 'MultiPolygon') {
          for (const poly of geom.coordinates) {
            for (const ring of poly) traceRing(path, ring);
          }
        }
        const id = feature.id || '';
        const name = (feature.properties && feature.properties.name) || id || 'Unknown';
        const tz = COUNTRY_TZ[id] || null;
        const centroidLon = computeCentroidLon(geom);
        const fallbackOffset = Math.max(-12, Math.min(12, Math.round(centroidLon / 15)));

        list.push({ id, name, path, tz, fallbackOffset });
      }

      countries = list;
      geoLoaded = true;
      updateAll();
    } catch (_) {
      geoError = true;
    }
  }
  loadWorldGeoJson();

  // Cursor hover state
  let hoverPos = null;
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * MAP_W;
    const y = ((e.clientY - rect.top) / rect.height) * MAP_H;
    hoverPos = { x, y };
    if (!modal.hidden) renderMap(getEffectiveDate());
  });
  canvas.addEventListener('mouseleave', () => {
    hoverPos = null;
    if (!modal.hidden) renderMap(getEffectiveDate());
  });

  // Simulation state
  let simActive = false;
  let simUtcMs = 0;

  function getEffectiveDate() {
    return simActive ? new Date(simUtcMs) : new Date();
  }

  function countMondayOffsets(baseDate) {
    let count = 0;
    for (let off = -12; off <= 14; off++) {
      if (getInfoForZone(baseDate, null, off).isMonday) count++;
    }
    return count;
  }

  function getThemeColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
      accent: styles.getPropertyValue('--accent').trim() || '#cfd6df',
      secondary: styles.getPropertyValue('--secondary').trim() || '#9aa5b4',
    };
  }

  function hexToRgba(color, alpha) {
    if (color.startsWith('#')) {
      const clean = color.slice(1);
      const num = parseInt(clean, 16);
      const r = (num >> 16) & 255;
      const g = (num >> 8) & 255;
      const b = num & 255;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return color;
  }

  function renderMap(baseDate) {
    const { accent, secondary } = getThemeColors();

    // 1. Deep tactical ocean background
    ctx.fillStyle = '#04080a';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // 2. Subtle Lat / Lon Graticule
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let lon = -165; lon <= 165; lon += 15) {
      const x = Math.round(lonToX(lon)) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_H);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = Math.round(latToY(lat)) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_W, y);
    }
    ctx.stroke();

    // Dashed Equator & Prime Meridian
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, Math.round(latToY(0)) + 0.5);
    ctx.lineTo(MAP_W, Math.round(latToY(0)) + 0.5);
    ctx.moveTo(Math.round(lonToX(0)) + 0.5, 0);
    ctx.lineTo(Math.round(lonToX(0)) + 0.5, MAP_H);
    ctx.stroke();
    ctx.setLineDash([]);

    let litCountriesCount = 0;
    let hoveredCountry = null;

    // 3. Draw Each Country Individually by its Real Timezone (No Straight-Line Slicing!)
    if (geoLoaded && countries.length) {
      const litList = [];

      // Pass 1: Draw all non-Monday countries dark, collect Monday countries
      ctx.fillStyle = '#0c1317';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.85;

      for (const c of countries) {
        const info = getInfoForZone(baseDate, c.tz, c.fallbackOffset);
        if (hoverPos && !hoveredCountry && ctx.isPointInPath(c.path, hoverPos.x, hoverPos.y)) {
          hoveredCountry = { country: c, info };
        }
        if (info.isMonday) {
          litList.push(c);
        } else {
          ctx.fill(c.path);
          ctx.stroke(c.path);
        }
      }

      litCountriesCount = litList.length;

      // Pass 2: Draw Monday countries glowing brightly along their exact borders
      if (litList.length > 0) {
        const combinedLit = new Path2D();
        for (const c of litList) combinedLit.addPath(c.path);

        // Glowing fill
        ctx.fillStyle = hexToRgba(accent, 0.36);
        ctx.fill(combinedLit);

        // Tactical diagonal scan-hatch clipped strictly inside lit countries
        ctx.save();
        ctx.clip(combinedLit);
        ctx.strokeStyle = hexToRgba(accent, 0.22);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let d = -MAP_H; d < MAP_W; d += 8) {
          ctx.moveTo(d, 0);
          ctx.lineTo(d + MAP_H, MAP_H);
        }
        ctx.stroke();
        ctx.restore();

        // Crisp glowing borders for every lit country
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 9;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        for (const c of litList) ctx.stroke(c.path);
        ctx.restore();
      }

      // Highlight hovered country border
      if (hoveredCountry) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke(hoveredCountry.country.path);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = secondary;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        geoError ? 'FAILED TO LOAD WORLD GEOJSON' : 'LOADING TACTICAL MAP DATA...',
        MAP_W / 2,
        MAP_H / 2
      );
    }

    // 4. Live City Radar Pins
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    for (const z of WORLD_ZONES) {
      const x = lonToX(z.lon);
      const y = latToY(z.lat);
      const info = getInfoForZone(baseDate, z.tz, z.offset);

      if (info.isMonday) {
        ctx.save();
        ctx.fillStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(z.code, x + 9, y + 3);
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Bottom UTC Ruler
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, MAP_H - 20, MAP_W, 20);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    for (let off = -12; off <= 12; off += 3) {
      const x = lonToX(off * 15);
      const isMon = getInfoForZone(baseDate, null, off).isMonday;
      ctx.fillStyle = isMon ? accent : 'rgba(255, 255, 255, 0.42)';
      const label = off === 0 ? 'UTC' : off > 0 ? `+${off}` : `${off}`;
      const clampedX = Math.max(16, Math.min(MAP_W - 16, x));
      ctx.fillText(label, clampedX, MAP_H - 6);
    }

    // 6. Interactive Crosshair & Country/Coordinate HUD on Hover
    if (hoverPos) {
      const { x, y } = hoverPos;
      ctx.strokeStyle = hexToRgba(accent, 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_H - 20);
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_W, y);
      ctx.stroke();

      let hudText;
      let isMon = false;
      if (hoveredCountry) {
        const { country, info } = hoveredCountry;
        isMon = info.isMonday;
        hudText = `${country.name.toUpperCase()}  //  ${info.dayName} ${info.timeStr}${
          isMon ? '  [MONDAY]' : ''
        }`;
      } else {
        const lon = (x / MAP_W) * 360 - 180;
        const lat = 90 - (y / MAP_H) * 180;
        const off = Math.max(-12, Math.min(12, Math.round(lon / 15)));
        const info = getInfoForZone(baseDate, null, off);
        isMon = info.isMonday;
        const latStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
        const lonStr = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
        hudText = `OCEAN ${latStr} ${lonStr}  //  ${info.dayName} ${info.timeStr}${
          isMon ? '  [MONDAY]' : ''
        }`;
      }

      ctx.font = 'bold 12px monospace';
      const tw = ctx.measureText(hudText).width;
      ctx.fillStyle = 'rgba(4, 8, 10, 0.9)';
      ctx.fillRect(10, 10, tw + 18, 24);
      ctx.strokeStyle = isMon ? accent : 'rgba(255, 255, 255, 0.3)';
      ctx.strokeRect(10, 10, tw + 18, 24);
      ctx.fillStyle = isMon ? accent : '#dce6f0';
      ctx.textAlign = 'left';
      ctx.fillText(hudText, 19, 26);
    }

    return litCountriesCount;
  }

  function renderClocks(baseDate) {
    clocksEl.innerHTML = '';
    WORLD_ZONES.forEach((z) => {
      const info = getInfoForZone(baseDate, z.tz, z.offset);
      const sign = z.offset >= 0 ? `+${z.offset}` : `${z.offset}`;
      const tile = document.createElement('div');
      tile.className = `clock-tile ${info.isMonday ? 'clock-tile--monday' : 'clock-tile--off'}`;
      tile.innerHTML = `
        <div class="clock-tile__top">
          <span>${z.city}</span>
          <span>UTC${sign}</span>
        </div>
        <div class="clock-tile__time">${info.timeStr}</div>
        <div class="clock-tile__day">${info.isMonday ? '● MONDAY (LIT)' : info.dayName}</div>
      `;
      clocksEl.appendChild(tile);
    });
  }

  function updateAll() {
    const realNow = new Date();
    const realUtcInfo = getInfoForZone(realNow, 'UTC', 0);
    const realCount = countMondayOffsets(realNow);

    previewUtc.textContent = `${realUtcInfo.dayName} ${realUtcInfo.timeStr}`;
    previewZones.textContent = `${realCount} / 27 ZONES`;

    if (realCount > 0) {
      previewState.textContent = 'MONDAY DETECTED';
      previewState.style.color = 'var(--accent)';
      statusTag.textContent = `ACTIVE (${realCount} ZONES)`;
    } else {
      previewState.textContent = 'NO MONDAY ON EARTH';
      previewState.style.color = 'var(--text-muted)';
      statusTag.textContent = 'ALL CLEAR';
    }

    if (!modal.hidden) {
      if (simActive) {
        simUtcMs += 25 * 60 * 1000;
        const d = new Date(simUtcMs);
        if (d.getUTCDay() === 2 && d.getUTCHours() >= 13) {
          startMondaySimulation();
        }
      }

      const activeDate = getEffectiveDate();
      const utcInfo = getInfoForZone(activeDate, 'UTC', 0);
      const localDay = DAYS[realNow.getDay()];
      const localTime = realNow.toLocaleTimeString([], { hour12: false });

      const litCountries = renderMap(activeDate);
      renderClocks(activeDate);

      appUtc.textContent = `${utcInfo.dayName} ${utcInfo.timeStr} UTC`;
      appLocal.textContent = `${localDay} ${localTime}`;
      appCoverage.textContent = geoLoaded
        ? `${litCountries} / ${countries.length} COUNTRIES LIT`
        : 'LOADING...';
    }
  }

  function startMondaySimulation() {
    simUtcMs = Date.UTC(2026, 11, 6, 10, 0, 0);
  }

  function setSimulation(on) {
    simActive = on;
    if (simActive) {
      startMondaySimulation();
      modeBadge.textContent = 'SIMULATION';
      btnSim.textContent = 'BACK TO LIVE';
      btnSim.classList.add('chip-btn--active');
    } else {
      modeBadge.textContent = 'LIVE';
      btnSim.textContent = 'SIMULATE MONDAY WAVE';
      btnSim.classList.remove('chip-btn--active');
    }
    updateAll();
  }

  function openModal() {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    updateAll();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (simActive) setSimulation(false);
  }

  btnLaunch.addEventListener('click', openModal);
  btnClose.addEventListener('click', closeModal);
  modal.querySelectorAll('[data-close-monday]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });
  btnSim.addEventListener('click', () => setSimulation(!simActive));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  window.addEventListener('house-theme-changed', () => {
    if (!modal.hidden) renderMap(getEffectiveDate());
  });

  updateAll();
  setInterval(updateAll, 200);
})();
