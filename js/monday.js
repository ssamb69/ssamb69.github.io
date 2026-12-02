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
  const btnModeEarth = document.getElementById('btn-monday-mode-earth');
  const btnModeSolar = document.getElementById('btn-monday-mode-solar');
  const btnMode3d = document.getElementById('btn-monday-mode-3d');
  const modeBadge = document.getElementById('monday-mode-badge');
  const label1 = document.getElementById('monday-label-1');
  const label2 = document.getElementById('monday-label-2');
  const label3 = document.getElementById('monday-label-3');
  const appUtc = document.getElementById('monday-app-utc');
  const appLocal = document.getElementById('monday-app-local');
  const appCoverage = document.getElementById('monday-app-coverage');
  const legendEl = document.getElementById('monday-legend');
  const solarNoteEl = document.getElementById('monday-solar-note');
  const clocksEl = document.getElementById('monday-clocks');
  const canvas = document.getElementById('monday-map-canvas');
  const glCanvas = document.getElementById('monday-gl-canvas');
  const bar3d = document.getElementById('monday-3d-bar');
  const status3d = document.getElementById('monday-3d-status');
  const pills3d = document.getElementById('monday-3d-pills');
  const ctx = canvas ? canvas.getContext('2d') : null;

  if (!canvas || !ctx) return;

  const MAP_W = 1200;
  const MAP_H = 600;
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const SOLAR_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

  // First Monday after Unix/Linux epoch (1970-01-01 was Thursday)
  const SOLAR_EPOCH_MS = Date.UTC(1970, 0, 5, 0, 0, 0);

  // Mean solar day lengths (NASA Planetary Fact Sheet)
  // Prograde bodies sweep Monday E->W (+1); retrograde bodies sweep W->E (-1)
  const SOLAR_BODIES = [
    { id: 'mercury', name: 'Mercury',  solarDayHours: 4222.6,   retrograde: false, color: '#a59e96', shade: '#4c4742', radius: 33, kind: 'cratered' },
    { id: 'venus',   name: 'Venus',    solarDayHours: 2802.0,   retrograde: true,  color: '#ddb878', shade: '#7a5d2e', radius: 42, kind: 'hazy' },
    { id: 'earth',   name: 'Earth',    solarDayHours: 24.0,     retrograde: false, color: '#4d88c4', shade: '#1e3f63', radius: 43, kind: 'earth' },
    { id: 'moon',    name: 'The Moon', solarDayHours: 708.734,  retrograde: false, color: '#bfc5ce', shade: '#5c626b', radius: 29, kind: 'cratered' },
    { id: 'mars',    name: 'Mars',     solarDayHours: 24.65979, retrograde: false, color: '#ca6844', shade: '#6b2c17', radius: 37, kind: 'rocky' },
    { id: 'jupiter', name: 'Jupiter',  solarDayHours: 9.925,    retrograde: false, color: '#cfa97e', shade: '#6e4e31', radius: 55, kind: 'banded' },
    { id: 'saturn',  name: 'Saturn',   solarDayHours: 10.561,   retrograde: false, color: '#dec990', shade: '#7a683e', radius: 47, kind: 'ringed' },
    { id: 'uranus',  name: 'Uranus',   solarDayHours: 17.24,    retrograde: true,  color: '#88cad6', shade: '#3c6e78', radius: 41, kind: 'uranus' },
    { id: 'neptune', name: 'Neptune',  solarDayHours: 16.11,    retrograde: false, color: '#4e77cf', shade: '#213870', radius: 41, kind: 'neptune' },
    { id: 'pluto',   name: 'Pluto',    solarDayHours: 153.282,  retrograde: true,  color: '#bda999', shade: '#5e4f44', radius: 27, kind: 'pluto' },
  ];

  // Deterministic starfield for Solar System mode
  const STARFIELD = (() => {
    const stars = [];
    let seed = 19700105;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 150; i++) {
      stars.push({
        x: rand() * MAP_W,
        y: rand() * (MAP_H - 24),
        r: rand() < 0.8 ? 0.9 : 1.5,
        a: 0.14 + rand() * 0.42,
      });
    }
    return stars;
  })();

  let viewMode = 'earth'; // 'earth' | 'solar' | '3d'
  let glController = null;
  let glUnavailable = false;
  let raf3dId = 0;
  let lastEarthTexStamp = -1;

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
    if (!modal.hidden) renderActiveCanvas(getEffectiveDate());
  });
  canvas.addEventListener('mouseleave', () => {
    hoverPos = null;
    if (!modal.hidden) renderActiveCanvas(getEffectiveDate());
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

  function renderMap(baseDate, opts) {
    const forTexture = Boolean(opts && opts.forTexture);
    const { accent, secondary } = getThemeColors();

    // 1. Ocean background (Earth-like deep blue for 3D globe, tactical dark for 2D radar)
    if (forTexture) {
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, MAP_H);
      oceanGrad.addColorStop(0.0, '#0d2b4e');
      oceanGrad.addColorStop(0.18, '#0f3c6e');
      oceanGrad.addColorStop(0.5, '#13508a');
      oceanGrad.addColorStop(0.82, '#0f3c6e');
      oceanGrad.addColorStop(1.0, '#0d2b4e');
      ctx.fillStyle = oceanGrad;
    } else {
      ctx.fillStyle = '#04080a';
    }
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // 2. Subtle Lat / Lon Graticule
    ctx.strokeStyle = forTexture ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.055)';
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
    if (!forTexture) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(latToY(0)) + 0.5);
      ctx.lineTo(MAP_W, Math.round(latToY(0)) + 0.5);
      ctx.moveTo(Math.round(lonToX(0)) + 0.5, 0);
      ctx.lineTo(Math.round(lonToX(0)) + 0.5, MAP_H);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    let litCountriesCount = 0;
    let hoveredCountry = null;

    // 3. Draw Each Country Individually by its Real Timezone (No Straight-Line Slicing!)
    if (geoLoaded && countries.length) {
      const litList = [];

      // Pass 1: Draw all non-Monday countries, collect Monday countries
      if (forTexture) {
        const biomeGrad = ctx.createLinearGradient(0, 0, 0, MAP_H);
        biomeGrad.addColorStop(0.0, '#dce8f2');  // Arctic ice
        biomeGrad.addColorStop(0.11, '#8ea49c'); // Tundra
        biomeGrad.addColorStop(0.24, '#3d6e47'); // Northern forest
        biomeGrad.addColorStop(0.36, '#9a8c5b'); // Subtropical arid belt
        biomeGrad.addColorStop(0.50, '#2e6e3e'); // Equatorial rainforest
        biomeGrad.addColorStop(0.64, '#928254'); // Southern arid belt
        biomeGrad.addColorStop(0.78, '#4a6e4c'); // Southern temperate
        biomeGrad.addColorStop(0.88, '#c5d6e6'); // Sub-Antarctic
        biomeGrad.addColorStop(1.0, '#e6eff8');  // Antarctic ice sheet
        ctx.fillStyle = biomeGrad;
        ctx.strokeStyle = 'rgba(130, 205, 240, 0.28)';
        ctx.lineWidth = 0.9;
      } else {
        ctx.fillStyle = '#0c1317';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 0.85;
      }

      for (const c of countries) {
        const info = getInfoForZone(baseDate, c.tz, c.fallbackOffset);
        if (!forTexture && hoverPos && !hoveredCountry && ctx.isPointInPath(c.path, hoverPos.x, hoverPos.y)) {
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

        if (forTexture) {
          // Base biome tint underneath + bright Monday accent overlay
          ctx.fillStyle = hexToRgba(accent, 0.62);
        } else {
          ctx.fillStyle = hexToRgba(accent, 0.36);
        }
        ctx.fill(combinedLit);

        // Tactical diagonal scan-hatch clipped strictly inside lit countries
        ctx.save();
        ctx.clip(combinedLit);
        ctx.strokeStyle = hexToRgba(accent, forTexture ? 0.32 : 0.22);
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
        ctx.lineWidth = forTexture ? 1.5 : 1.2;
        for (const c of litList) ctx.stroke(c.path);
        ctx.restore();
      }

      // Highlight hovered country border
      if (!forTexture && hoveredCountry) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke(hoveredCountry.country.path);
        ctx.restore();
      }
    } else if (!forTexture) {
      ctx.fillStyle = secondary;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        geoError ? 'FAILED TO LOAD WORLD GEOJSON' : 'LOADING TACTICAL MAP DATA...',
        MAP_W / 2,
        MAP_H / 2
      );
    }

    // 4. Live City Radar Pins (2D map only; keep 3D globe surface clean)
    if (!forTexture) {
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
    }

    // 5. Bottom UTC Ruler (omitted when rendering clean equirectangular 3D Earth texture)
    if (!forTexture) {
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
    }

    // 6. Interactive Crosshair & Country/Coordinate HUD on Hover
    if (!forTexture && hoverPos) {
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

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDuration(ms) {
    if (ms == null || !Number.isFinite(ms)) return '—';
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (days >= 10) return `${days}d ${hours}h`;
    if (days >= 1) return `${days}d ${hours}h ${mins}m`;
    if (hours >= 1) return `${hours}h ${mins}m`;
    return `${mins}m`;
  }

  function formatSolarDayLength(hours) {
    if (hours >= 48) return `${(hours / 24).toFixed(1)}d`;
    return `${hours.toFixed(2)}h`;
  }

  function getSolarBodyInfo(body, timestampMs) {
    const dayMs = body.solarDayHours * 3600 * 1000;
    const elapsedDays = (timestampMs - SOLAR_EPOCH_MS) / dayMs;
    const w = ((elapsedDays % 7) + 7) % 7; // 0..1 = MON, 1..2 = TUE, ..., 6..7 = SUN
    const primeDayIdx = Math.floor(w);
    const fracDay = w - primeDayIdx;
    const totalPlanetarySecs = Math.floor(fracDay * 86400);
    const hh = Math.floor(totalPlanetarySecs / 3600);
    const mm = Math.floor((totalPlanetarySecs % 3600) / 60);
    const ss = totalPlanetarySecs % 60;

    // Overlap of [w - 0.5, w + 0.5] with Monday [0, 1] mod 7
    let d = w - 0.5;
    if (d < -3.5) d += 7;
    if (d >= 3.5) d -= 7;
    const mondayFraction = Math.max(0, 1 - Math.abs(d));
    const hasMonday = mondayFraction > 1e-9;

    // Exact time until Monday ends (if active) or begins (if inactive)
    let remDays;
    if (hasMonday) {
      remDays = w >= 6.5 ? (7 - w) + 1.5 : 1.5 - w;
    } else {
      remDays = 6.5 - w;
    }
    const msUntilChange = Math.max(0, remDays * dayMs);

    return {
      body,
      elapsedDays,
      w,
      dayName: SOLAR_DAYS[primeDayIdx],
      isPrimeMonday: primeDayIdx === 0,
      timeStr: `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`,
      mondayFraction,
      hasMonday,
      msUntilChange,
    };
  }

  function isSolarLonMonday(body, elapsedDays, lonDeg) {
    const dir = body.retrograde ? -1 : 1;
    const wLon = (((elapsedDays + dir * (lonDeg / 360)) % 7) + 7) % 7;
    return wLon < 1;
  }

  // Cached next Solar-System-wide transition
  let cachedTransitionKey = -1;
  let cachedTransition = null;

  function findNextSolarTransition(baseDate) {
    const startMs = baseDate.getTime();
    const bucket = simActive ? startMs : Math.floor(startMs / 15000);
    if (bucket === cachedTransitionKey && cachedTransition) {
      return cachedTransition;
    }

    const initial = SOLAR_BODIES.map((b) => getSolarBodyInfo(b, startMs));
    const litNow = initial.filter((i) => i.hasMonday);

    let result;
    if (litNow.length === 0) {
      let best = initial[0];
      for (const info of initial) {
        if (info.msUntilChange < best.msUntilChange) best = info;
      }
      result = {
        type: 'NEXT_MONDAY',
        ms: best.msUntilChange,
        bodyName: best.body.name.toUpperCase(),
      };
    } else {
      // Exact analytical jump: no moment before max(end of currently lit bodies) can be Monday-free
      let t = startMs;
      let foundMs = null;
      for (let iter = 0; iter < 2500; iter++) {
        let maxEnd = 0;
        let anyLit = false;
        for (const b of SOLAR_BODIES) {
          const info = getSolarBodyInfo(b, t);
          if (info.hasMonday) {
            anyLit = true;
            if (info.msUntilChange > maxEnd) maxEnd = info.msUntilChange;
          }
        }
        if (!anyLit) {
          foundMs = t - startMs;
          break;
        }
        t += Math.max(1000, maxEnd + 1000);
      }
      result = { type: 'NEXT_FREE', ms: foundMs };
    }

    cachedTransitionKey = bucket;
    cachedTransition = result;
    return result;
  }

  function drawPlanetRing(cx, cy, rx, ry, tiltRad, color, frontHalf) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (frontHalf) {
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    } else {
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  function renderSolarSystem(baseDate) {
    const { accent, secondary } = getThemeColors();
    const ts = baseDate.getTime();

    // 1. Deep space background
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Subtle solar glow on left edge
    const sunGrad = ctx.createRadialGradient(-90, MAP_H / 2, 10, -90, MAP_H / 2, 340);
    sunGrad.addColorStop(0, hexToRgba(accent, 0.16));
    sunGrad.addColorStop(1, 'rgba(4, 7, 12, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Deterministic starfield
    for (const s of STARFIELD) {
      ctx.fillStyle = `rgba(220, 232, 245, ${s.a})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // Subtle tactical radar arcs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let r = 220; r <= 1220; r += 200) {
      ctx.beginPath();
      ctx.arc(-90, MAP_H / 2, r, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }

    // 2. Render all 10 Solar System bodies in a clean 5x2 tactical grid
    const infos = SOLAR_BODIES.map((b) => getSolarBodyInfo(b, ts));
    const litCount = infos.filter((i) => i.hasMonday).length;
    let hoveredInfo = null;

    const cols = 5;
    const rowY = [165, 425];
    const colStart = 120;
    const colStep = 240;

    infos.forEach((info, idx) => {
      const b = info.body;
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = colStart + col * colStep;
      const cy = rowY[row];
      const R = b.radius;

      const isHovered =
        hoverPos &&
        Math.hypot(hoverPos.x - cx, hoverPos.y - cy) <= R + 22;
      if (isHovered) hoveredInfo = info;

      // Back half of planetary rings
      if (b.kind === 'ringed') {
        drawPlanetRing(cx, cy, R * 1.75, R * 0.42, -0.32, 'rgba(222, 201, 144, 0.45)', false);
      } else if (b.kind === 'uranus') {
        drawPlanetRing(cx, cy, R * 1.5, R * 0.25, 1.38, 'rgba(136, 202, 214, 0.3)', false);
      }

      // Globe interior (360-degree sinusoidal-disc projection so all longitudes are visible)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      // Base sphere gradient
      const sphereGrad = ctx.createRadialGradient(
        cx - R * 0.28,
        cy - R * 0.28,
        R * 0.1,
        cx,
        cy,
        R * 1.05
      );
      sphereGrad.addColorStop(0, b.color);
      sphereGrad.addColorStop(1, b.shade);
      ctx.globalAlpha = info.hasMonday ? 0.92 : 0.42;
      ctx.fillStyle = sphereGrad;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.globalAlpha = 1;

      // Subtle characteristic surface features
      if (b.kind === 'banded') {
        ctx.fillStyle = 'rgba(255, 240, 210, 0.14)';
        ctx.fillRect(cx - R, cy - R * 0.45, R * 2, R * 0.18);
        ctx.fillRect(cx - R, cy + R * 0.12, R * 2, R * 0.16);
        ctx.fillStyle = 'rgba(165, 75, 45, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx + R * 0.25, cy + R * 0.2, R * 0.22, R * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'cratered') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx - R * 0.28, cy - R * 0.18, R * 0.2, 0, Math.PI * 2);
        ctx.arc(cx + R * 0.3, cy + R * 0.22, R * 0.15, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'earth') {
        ctx.fillStyle = 'rgba(110, 200, 140, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx - R * 0.25, cy - R * 0.15, R * 0.28, R * 0.18, 0.4, 0, Math.PI * 2);
        ctx.ellipse(cx + R * 0.25, cy + R * 0.1, R * 0.22, R * 0.28, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Longitude graticule (-120, -60, 0, +60, +120)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 0.8;
      for (const lon of [-120, -60, 0, 60, 120]) {
        const u = lon / 180;
        ctx.beginPath();
        if (lon === 0) ctx.setLineDash([3, 3]);
        else ctx.setLineDash([]);
        for (let step = -16; step <= 16; step++) {
          const v = step / 16;
          const x = cx + u * R * Math.sqrt(Math.max(0, 1 - v * v));
          const y = cy + v * R;
          if (step === -16) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Live Monday longitude band across [-180°, +180°]
      if (info.hasMonday) {
        const slices = 72;
        const stepDeg = 360 / slices;
        const bandPath = new Path2D();

        for (let i = 0; i < slices; i++) {
          const lon0 = -180 + i * stepDeg;
          const lon1 = lon0 + stepDeg;
          const midLon = (lon0 + lon1) * 0.5;
          if (!isSolarLonMonday(b, info.elapsedDays, midLon)) continue;

          const u0 = lon0 / 180;
          const u1 = lon1 / 180;
          bandPath.moveTo(cx, cy - R);
          for (let s = -12; s <= 12; s++) {
            const v = s / 12;
            const wFactor = Math.sqrt(Math.max(0, 1 - v * v));
            bandPath.lineTo(cx + u1 * R * wFactor, cy + v * R);
          }
          for (let s = 12; s >= -12; s--) {
            const v = s / 12;
            const wFactor = Math.sqrt(Math.max(0, 1 - v * v));
            bandPath.lineTo(cx + u0 * R * wFactor, cy + v * R);
          }
          bandPath.closePath();
        }

        ctx.fillStyle = hexToRgba(accent, 0.48);
        ctx.fill(bandPath);

        // Tactical diagonal hatch strictly inside Monday band
        ctx.save();
        ctx.clip(bandPath);
        ctx.strokeStyle = hexToRgba(accent, 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let d = -R * 2; d <= R * 2; d += 6) {
          ctx.moveTo(cx + d - R, cy - R);
          ctx.lineTo(cx + d + R, cy + R);
        }
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      // Front half of planetary rings
      if (b.kind === 'ringed') {
        drawPlanetRing(cx, cy, R * 1.75, R * 0.42, -0.32, 'rgba(222, 201, 144, 0.65)', true);
      } else if (b.kind === 'uranus') {
        drawPlanetRing(cx, cy, R * 1.5, R * 0.25, 1.38, 'rgba(136, 202, 214, 0.45)', true);
      }

      // Globe outer rim
      ctx.save();
      if (isHovered) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
      } else if (info.hasMonday) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 12;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1.2;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Labels above globe
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = info.hasMonday ? accent : '#98a6b5';
      const titleStr = b.retrograde ? `${b.name.toUpperCase()} ↺` : b.name.toUpperCase();
      ctx.fillText(titleStr, cx, cy - R - 14);

      // Labels below globe
      const pct = Math.round(info.mondayFraction * 100);
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = info.hasMonday ? '#eef5fc' : 'rgba(200, 212, 224, 0.55)';
      ctx.fillText(`${info.dayName} ${info.timeStr.slice(0, 5)}`, cx, cy + R + 18);

      ctx.font = 'bold 10px monospace';
      if (info.hasMonday) {
        const arrow = b.retrograde ? 'W→E' : 'E→W';
        ctx.fillStyle = accent;
        ctx.fillText(`● ${pct}% MON (${arrow})`, cx, cy + R + 33);
      } else {
        ctx.fillStyle = 'rgba(180, 195, 210, 0.48)';
        ctx.fillText(`NEXT ${formatDuration(info.msUntilChange)}`, cx, cy + R + 33);
      }
    });

    // 3. Bottom tactical bar
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fillRect(0, MAP_H - 22, MAP_W, 22);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = secondary;
    ctx.fillText(
      'EPOCH: 1970-01-05 00:00 UTC (1ST UNIX MONDAY)  //  FULL 360° LONGITUDE PER GLOBE  //  PROGRADE: E→W  ·  RETROGRADE (↺): W→E',
      MAP_W / 2,
      MAP_H - 7
    );

    // 4. Hover HUD
    if (hoveredInfo) {
      const b = hoveredInfo.body;
      const pct = Math.round(hoveredInfo.mondayFraction * 100);
      const dirLabel = b.retrograde ? '↺ RETROGRADE W→E' : 'PROGRADE E→W';
      const statusPart = hoveredInfo.hasMonday
        ? `${pct}% MONDAY (ENDS IN ${formatDuration(hoveredInfo.msUntilChange)})`
        : `NO MONDAY (NEXT IN ${formatDuration(hoveredInfo.msUntilChange)})`;
      const hudText = `${b.name.toUpperCase()} [${dirLabel}]  //  0°: ${hoveredInfo.dayName} ${hoveredInfo.timeStr}  //  ${statusPart}  //  1 DAY = ${formatSolarDayLength(b.solarDayHours)}`;

      ctx.font = 'bold 11px monospace';
      const tw = ctx.measureText(hudText).width;
      ctx.fillStyle = 'rgba(4, 8, 12, 0.92)';
      ctx.fillRect(10, 10, tw + 18, 24);
      ctx.strokeStyle = hoveredInfo.hasMonday ? accent : 'rgba(255, 255, 255, 0.3)';
      ctx.strokeRect(10, 10, tw + 18, 24);
      ctx.fillStyle = hoveredInfo.hasMonday ? accent : '#dce6f0';
      ctx.textAlign = 'left';
      ctx.fillText(hudText, 19, 26);
    }

    return { litCount, infos };
  }

  function update3dFocusUI(focusIdx) {
    if (status3d) {
      if (focusIdx < 0) {
        status3d.textContent = 'VIEW: SOLAR ORRERY · DRAG TO ORBIT · SCROLL TO ZOOM · CLICK A WORLD';
      } else {
        const b = SOLAR_BODIES[focusIdx];
        const dir = b.retrograde ? '↺ RETROGRADE W→E' : 'PROGRADE E→W';
        status3d.textContent = `FOCUS: ${b.name.toUpperCase()} (${dir}) · DRAG TO SPIN · CLICK SPACE TO ZOOM OUT`;
      }
    }
    if (pills3d) {
      pills3d.querySelectorAll('[data-focus-body]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-focus-body'));
        btn.classList.toggle('chip-btn--active', idx === focusIdx);
      });
    }
  }

  function ensureGlController() {
    if (glController || glUnavailable || !glCanvas || !window.Monday3D) return glController;
    glController = window.Monday3D.createController(glCanvas, {
      epochMs: SOLAR_EPOCH_MS,
      onFocusChange: update3dFocusUI,
    });
    if (!glController) {
      glUnavailable = true;
      if (status3d) status3d.textContent = 'WEBGL UNAVAILABLE ON THIS DEVICE — USE 2D MODES';
    }
    return glController;
  }

  function refreshEarthTextureFor3d(baseDate, force) {
    if (!glController) return;
    const stamp = simActive ? baseDate.getTime() : Math.floor(baseDate.getTime() / 5000);
    if (!force && stamp === lastEarthTexStamp) return;
    lastEarthTexStamp = stamp;
    renderMap(baseDate, { forTexture: true });
    glController.updateEarthTexture(canvas);
  }

  function start3dLoop() {
    if (raf3dId) return;
    function tick() {
      if (viewMode !== '3d' || modal.hidden || !glController) {
        raf3dId = 0;
        return;
      }
      const activeDate = getEffectiveDate();
      const ts = activeDate.getTime();
      const infos = SOLAR_BODIES.map((b) => getSolarBodyInfo(b, ts));
      const { accent } = getThemeColors();
      glController.renderFrame(infos, accent, ts);
      raf3dId = requestAnimationFrame(tick);
    }
    raf3dId = requestAnimationFrame(tick);
  }

  function stop3dLoop() {
    if (raf3dId) {
      cancelAnimationFrame(raf3dId);
      raf3dId = 0;
    }
  }

  function renderSolarClocks(infos, interactive3d) {
    clocksEl.innerHTML = '';
    infos.forEach((info, idx) => {
      const b = info.body;
      const pct = Math.round(info.mondayFraction * 100);
      const tile = document.createElement('div');
      tile.className = `clock-tile ${info.hasMonday ? 'clock-tile--monday' : 'clock-tile--off'}${
        interactive3d ? ' clock-tile--clickable' : ''
      }`;
      if (interactive3d) {
        tile.title = `Focus 3D camera on ${b.name}`;
        tile.addEventListener('click', () => {
          if (glController) glController.setFocus(idx);
        });
      }
      tile.innerHTML = `
        <div class="clock-tile__top">
          <span>${b.name}${b.retrograde ? ' <em class="clock-tile__retro">↺ RETRO</em>' : ''}</span>
          <span>1d = ${formatSolarDayLength(b.solarDayHours)}</span>
        </div>
        <div class="clock-tile__time">${info.dayName} ${info.timeStr}</div>
        <div class="clock-tile__day">${
          info.hasMonday
            ? `● MONDAY (${pct}% LIT · ${b.retrograde ? 'W→E' : 'E→W'})`
            : `NEXT MONDAY IN ${formatDuration(info.msUntilChange)}`
        }</div>
        <div class="clock-tile__meta">${
          interactive3d
            ? `CLICK TO FOCUS IN 3D`
            : info.hasMonday
              ? `ENDS IN ${formatDuration(info.msUntilChange)}`
              : `0° MERIDIAN CLOCK (24 LOCAL H)`
        }</div>
      `;
      clocksEl.appendChild(tile);
    });
  }

  function renderActiveCanvas(baseDate) {
    if (viewMode === '3d') {
      refreshEarthTextureFor3d(baseDate, true);
      return;
    }
    if (viewMode === 'solar') {
      return renderSolarSystem(baseDate);
    }
    return renderMap(baseDate);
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

  function setViewMode(mode) {
    if (mode !== 'earth' && mode !== 'solar' && mode !== '3d') return;
    viewMode = mode;
    cachedTransitionKey = -1;

    if (simActive) {
      startMondaySimulation();
    }

    const isSolarLike = viewMode === 'solar' || viewMode === '3d';
    const is3d = viewMode === '3d';

    if (btnModeEarth) btnModeEarth.classList.toggle('chip-btn--active', viewMode === 'earth');
    if (btnModeSolar) btnModeSolar.classList.toggle('chip-btn--active', viewMode === 'solar');
    if (btnMode3d) btnMode3d.classList.toggle('chip-btn--active', is3d);

    canvas.hidden = is3d;
    if (glCanvas) glCanvas.hidden = !is3d;
    if (bar3d) bar3d.hidden = !is3d;
    if (solarNoteEl) solarNoteEl.hidden = !isSolarLike;

    if (is3d) {
      const ctrl = ensureGlController();
      if (ctrl) {
        lastEarthTexStamp = -1;
        refreshEarthTextureFor3d(getEffectiveDate(), true);
        update3dFocusUI(ctrl.getFocus());
        start3dLoop();
      }
    } else {
      stop3dLoop();
    }

    if (isSolarLike) {
      if (label1) label1.textContent = 'SOLAR SYSTEM STATUS';
      if (label2) label2.textContent = 'NEXT SYSTEM TRANSITION';
      if (label3) label3.textContent = 'WORLDS IN MONDAY';
      if (legendEl) {
        legendEl.innerHTML = is3d
          ? `
            <span><i class="legend-swatch legend-swatch--on"></i> MONDAY BAND / LIT COUNTRIES (EARTH)</span>
            <span><i class="legend-swatch legend-swatch--off"></i> NON-MONDAY SURFACE</span>
            <span>↺ RETROGRADE SPIN (VENUS · URANUS · PLUTO)</span>
          `
          : `
            <span><i class="legend-swatch legend-swatch--on"></i> MONDAY LONGITUDE BAND (LIT)</span>
            <span><i class="legend-swatch legend-swatch--off"></i> NON-MONDAY LONGITUDE</span>
            <span>↺ RETROGRADE SPIN (W→E)</span>
          `;
      }
      if (!simActive) btnSim.textContent = 'TIME WARP';
    } else {
      if (label1) label1.textContent = 'CURRENT UTC';
      if (label2) label2.textContent = 'YOUR LOCAL TIME';
      if (label3) label3.textContent = 'MONDAY COVERAGE';
      if (legendEl) {
        legendEl.innerHTML = `
          <span><i class="legend-swatch legend-swatch--on"></i> CURRENTLY MONDAY (LIT)</span>
          <span><i class="legend-swatch legend-swatch--off"></i> NOT MONDAY (OFF)</span>
        `;
      }
      if (!simActive) btnSim.textContent = 'SIMULATE MONDAY WAVE';
    }

    updateAll();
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
      const isSolarLike = viewMode === 'solar' || viewMode === '3d';
      if (simActive) {
        if (isSolarLike) {
          simUtcMs += 3 * 3600 * 1000; // +3 Earth hours per tick
        } else {
          simUtcMs += 25 * 60 * 1000;
          const d = new Date(simUtcMs);
          if (d.getUTCDay() === 2 && d.getUTCHours() >= 13) {
            startMondaySimulation();
          }
        }
      }

      const activeDate = getEffectiveDate();

      if (isSolarLike) {
        let litCount;
        let infos;
        if (viewMode === '3d') {
          const ts = activeDate.getTime();
          infos = SOLAR_BODIES.map((b) => getSolarBodyInfo(b, ts));
          litCount = infos.filter((i) => i.hasMonday).length;
          refreshEarthTextureFor3d(activeDate, false);
        } else {
          const res = renderSolarSystem(activeDate);
          litCount = res.litCount;
          infos = res.infos;
        }

        renderSolarClocks(infos, viewMode === '3d');
        const trans = findNextSolarTransition(activeDate);

        if (litCount > 0) {
          appUtc.textContent = 'YES — MONDAY ACTIVE';
          appLocal.textContent =
            trans.ms != null
              ? `MONDAY-FREE GAP IN ${formatDuration(trans.ms)}`
              : 'NO GAP SOON';
        } else {
          appUtc.textContent = 'RARE MONDAY-FREE WINDOW!';
          appLocal.textContent = `${trans.bodyName} IN ${formatDuration(trans.ms)}`;
        }
        appCoverage.textContent = `${litCount} / ${SOLAR_BODIES.length} WORLDS LIT`;
      } else {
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
  }

  function startMondaySimulation() {
    if (viewMode === 'solar' || viewMode === '3d') {
      simUtcMs = Date.now();
    } else {
      simUtcMs = Date.UTC(2026, 11, 6, 10, 0, 0);
    }
  }

  function setSimulation(on) {
    simActive = on;
    const isSolarLike = viewMode === 'solar' || viewMode === '3d';
    if (simActive) {
      startMondaySimulation();
      modeBadge.textContent = isSolarLike ? 'TIME WARP' : 'SIMULATION';
      btnSim.textContent = 'BACK TO LIVE';
      btnSim.classList.add('chip-btn--active');
    } else {
      modeBadge.textContent = 'LIVE';
      btnSim.textContent = isSolarLike ? 'TIME WARP' : 'SIMULATE MONDAY WAVE';
      btnSim.classList.remove('chip-btn--active');
    }
    updateAll();
  }

  function openModal() {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (viewMode === '3d' && ensureGlController()) {
      refreshEarthTextureFor3d(getEffectiveDate(), true);
      start3dLoop();
    }
    updateAll();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    stop3dLoop();
    if (simActive) setSimulation(false);
  }

  btnLaunch.addEventListener('click', openModal);
  btnClose.addEventListener('click', closeModal);
  modal.querySelectorAll('[data-close-monday]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });
  btnSim.addEventListener('click', () => setSimulation(!simActive));
  if (btnModeEarth) btnModeEarth.addEventListener('click', () => setViewMode('earth'));
  if (btnModeSolar) btnModeSolar.addEventListener('click', () => setViewMode('solar'));
  if (btnMode3d) btnMode3d.addEventListener('click', () => setViewMode('3d'));
  if (pills3d) {
    pills3d.querySelectorAll('[data-focus-body]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-focus-body'));
        if (glController) glController.setFocus(idx);
      });
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  window.addEventListener('house-theme-changed', () => {
    if (!modal.hidden) renderActiveCanvas(getEffectiveDate());
  });

  updateAll();
  setInterval(updateAll, 200);
})();
