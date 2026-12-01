(() => {
  'use strict';

  const gridEl = document.getElementById('hourglass-grid');
  const config = window.HOUSE_POINTS;
  if (!gridEl || !config || !Array.isArray(config.houses)) return;

  const houses = config.houses;
  const maxVal = Math.max(
    config.maxPoints || 500,
    ...houses.map((h) => Number(h.points) || 0),
    1
  );

  // Compute rank (1 = highest)
  const sortedPoints = [...new Set(houses.map((h) => h.points))].sort((a, b) => b - a);

  // Stylized 8-bit pixel canvas (36x52 -> displayed at 144x208 via CSS pixelated)
  const W = 36;
  const H = 52;
  const CX = W / 2; // 18

  // Sculpted hourglass inner half-width per row (y = 8..43, neck at 25..26)
  function chamberHalfWidth(y) {
    if (y < 8 || y > 43) return 0;
    if (y === 8 || y === 43) return 9;
    if (y <= 14) return 10;
    if (y <= 24) {
      // Smooth S-curve taper from 10 down to 1
      const t = (y - 14) / 10;
      return Math.max(1, Math.round(10 * Math.pow(1 - t, 1.35)));
    }
    if (y === 25 || y === 26) return 1;
    if (y <= 36) {
      // Smooth S-curve flare from 1 up to 10
      const t = (y - 26) / 10;
      return Math.max(1, Math.round(1 + 9 * Math.pow(t, 0.85)));
    }
    return 10;
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function shadeColor(hex, factor) {
    const { r, g, b } = hexToRgb(hex);
    return `rgb(${Math.min(255, Math.round(r * factor))}, ${Math.min(
      255,
      Math.round(g * factor)
    )}, ${Math.min(255, Math.round(b * factor))})`;
  }

  function rgbaColor(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  const instances = [];

  function syncSelectedCards(activeTheme) {
    instances.forEach(({ card, house }) => {
      const selected = house.id === activeTheme;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  }

  houses.forEach((house) => {
    const rank = sortedPoints.indexOf(house.points) + 1;
    const isLeader = rank === 1 && house.points > 0;
    const fillRatio = Math.max(0, Math.min(1, (Number(house.points) || 0) / maxVal));

    const card = document.createElement('article');
    card.className = 'hourglass-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `${house.name}, ${house.points} points`);
    card.style.setProperty('--house-color', house.color);
    card.style.setProperty('--house-glow', house.glow || rgbaColor(house.color, 0.45));
    card.style.setProperty('--house-glow-soft', rgbaColor(house.color, 0.12));
    card.style.setProperty('--house-border', rgbaColor(house.color, 0.45));

    card.innerHTML = `
      <div class="hourglass-card__head">
        <span class="hourglass-card__rank">#${rank}</span>
        ${isLeader ? '<span class="hourglass-card__crown">★ LEADER</span>' : '<span></span>'}
      </div>
      <canvas class="hourglass-canvas" width="${W}" height="${H}" aria-hidden="true"></canvas>
      <h3 class="hourglass-card__name">${house.name}</h3>
      <div class="hourglass-card__points">
        ${house.points}<span class="hourglass-card__pts-unit">PTS</span>
      </div>
    `;

    gridEl.appendChild(card);

    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const inst = {
      card,
      ctx,
      house,
      fillRatio,
      deepGem: shadeColor(house.color, 0.42),
      darkGem: shadeColor(house.color, 0.72),
      midGem: house.color,
      brightGem: house.accent || shadeColor(house.color, 1.35),
      metalLight: house.metalLight || '#d8e2dc',
      metalMid: house.metalMid || '#7d8c85',
      metalDark: house.metalDark || '#323b37',
      phase: Math.random() * 100,
      burstTicks: 0,
    };

    const activate = () => {
      inst.burstTicks = 18;
      if (typeof window.applyHouseTheme === 'function') {
        window.applyHouseTheme(house.id, { shake: true });
      }
      syncSelectedCards(house.id);
    };

    card.addEventListener('click', activate);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });

    instances.push(inst);
  });

  function drawHourglass(inst, tick) {
    const {
      ctx,
      fillRatio,
      deepGem,
      darkGem,
      midGem,
      brightGem,
      metalLight,
      metalMid,
      metalDark,
      phase,
    } = inst;

    ctx.clearRect(0, 0, W, H);
    if (inst.burstTicks > 0) inst.burstTicks--;
    const boosting = inst.burstTicks > 0;

    // 1. Ornate Top Finial Crest (y = 0..3)
    ctx.fillStyle = metalDark;
    ctx.fillRect(CX - 3, 2, 6, 2);
    ctx.fillStyle = metalMid;
    ctx.fillRect(CX - 2, 1, 4, 2);
    ctx.fillStyle = metalLight;
    ctx.fillRect(CX - 1, 0, 2, 1);
    // Embedded crest jewel
    ctx.fillStyle = boosting ? '#ffffff' : midGem;
    ctx.fillRect(CX - 1, 2, 2, 1);

    // 2. Stepped Beveled Top Pedestal (y = 4..7) & Bottom Pedestal (y = 44..49)
    const drawPedestal = (yBase, flip) => {
      const r0 = flip ? yBase + 4 : yBase;
      const r1 = flip ? yBase + 3 : yBase + 1;
      const r2 = flip ? yBase + 2 : yBase + 2;
      const r3 = flip ? yBase + 1 : yBase + 3;

      // Outer dark pixel outline
      ctx.fillStyle = '#090c0b';
      ctx.fillRect(2, r0, 32, 1);
      ctx.fillRect(1, r1, 34, 2);
      ctx.fillRect(3, r3, 30, 1);

      // Metallic bevel layers
      ctx.fillStyle = metalLight;
      ctx.fillRect(3, r0, 30, 1);
      ctx.fillRect(2, r1, 32, 1);

      ctx.fillStyle = metalMid;
      ctx.fillRect(2, r2, 32, 1);
      ctx.fillRect(4, r3, 28, 1);

      ctx.fillStyle = metalDark;
      ctx.fillRect(3, r2, 30, 1);
      ctx.fillRect(5, r3, 26, 1);

      // Center accent bar & corner rivets
      ctx.fillStyle = metalLight;
      ctx.fillRect(6, r1, 24, 1);
      ctx.fillStyle = midGem;
      ctx.fillRect(4, r1, 2, 1);
      ctx.fillRect(30, r1, 2, 1);
    };

    drawPedestal(4, false);
    drawPedestal(44, true);

    // Pedestal corner feet (y = 49..50)
    ctx.fillStyle = metalDark;
    ctx.fillRect(3, 49, 4, 2);
    ctx.fillRect(29, 49, 4, 2);
    ctx.fillStyle = metalMid;
    ctx.fillRect(4, 49, 2, 1);
    ctx.fillRect(30, 49, 2, 1);

    // 3. Flanking Ornate Pixel Pillars (x = 4..5 and x = 30..31)
    for (let y = 8; y <= 43; y++) {
      const isBead = y === 12 || y === 25 || y === 26 || y === 39;
      if (isBead) {
        ctx.fillStyle = metalLight;
        ctx.fillRect(3, y, 3, 1);
        ctx.fillRect(30, y, 3, 1);
      } else {
        ctx.fillStyle = metalDark;
        ctx.fillRect(4, y, 2, 1);
        ctx.fillRect(30, y, 2, 1);
        ctx.fillStyle = metalMid;
        ctx.fillRect(4, y, 1, 1);
        ctx.fillRect(30, y, 1, 1);
      }
    }

    // 4. Glass Bulbs (dark interior + crisp pixel outline)
    for (let y = 8; y <= 43; y++) {
      const hw = chamberHalfWidth(y);
      const xL = CX - hw;
      const xR = CX + hw - 1;

      // Dark obsidian glass background
      ctx.fillStyle = 'rgba(6, 10, 10, 0.88)';
      ctx.fillRect(xL, y, hw * 2, 1);

      // Crisp 8-bit glass rim
      ctx.fillStyle = metalMid;
      ctx.fillRect(xL - 1, y, 1, 1);
      ctx.fillRect(xR + 1, y, 1, 1);

      // Subtle inner glass tint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(xL, y, 1, 1);
      ctx.fillRect(xR, y, 1, 1);
    }

    // 5. Bottom Chamber — Richly Faceted 8-Bit Gem Mound (rows 43 up to 27)
    const maxBottomRows = 16;
    const bottomRows = Math.round(fillRatio * maxBottomRows);
    const fillTopY = 43 - bottomRows + 1;

    for (let y = 43; y >= fillTopY; y--) {
      const hw = chamberHalfWidth(y);
      for (let x = CX - hw; x < CX + hw; x++) {
        // Taper top 2 rows into a gentle gem pyramid mound
        const distCenter = Math.abs(x - (CX - 0.5));
        if (y === fillTopY && distCenter > Math.max(2, hw - 3)) continue;
        if (y === fillTopY + 1 && distCenter > Math.max(4, hw - 1)) continue;

        // Faceted 2x2 gem cluster shading
        const cellX = x % 2;
        const cellY = y % 2;
        const hash = (x * 11 + y * 17 + Math.floor((tick + phase) / (boosting ? 2 : 5))) % 31;

        if (hash === 0 || (boosting && hash % 7 === 0)) {
          ctx.fillStyle = '#ffffff';
        } else if (hash === 1 || (cellX === 0 && cellY === 0)) {
          ctx.fillStyle = brightGem;
        } else if (cellX === 1 && cellY === 1) {
          ctx.fillStyle = deepGem;
        } else if ((x + y) % 2 === 0) {
          ctx.fillStyle = midGem;
        } else {
          ctx.fillStyle = darkGem;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 6. Top Chamber — Residual Gem Pile (inverse of fill)
    const topRows = Math.max(2, Math.round((1 - fillRatio) * 8));
    const topStartY = 24 - topRows + 1;
    for (let y = 24; y >= topStartY; y--) {
      const hw = chamberHalfWidth(y);
      for (let x = CX - hw; x < CX + hw; x++) {
        const distCenter = Math.abs(x - (CX - 0.5));
        if (y === topStartY && distCenter > Math.max(2, hw - 2)) continue;
        ctx.fillStyle = (x + y) % 2 === 0 ? midGem : darkGem;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 7. Falling Gem Stream Through Waist (y = 24..fillTopY)
    if (fillRatio > 0) {
      const streamEnd = Math.min(42, fillTopY);
      const speedDiv = boosting ? 1 : 2;
      const step = Math.floor((tick + phase) / speedDiv) % 3;
      for (let y = 24 + step; y < streamEnd; y += 3) {
        ctx.fillStyle = y % 2 === 0 ? '#ffffff' : brightGem;
        ctx.fillRect(CX - 1 + (y % 2), y, 1, 1);
      }
      // Little impact sparkle at the top of the bottom mound
      if (tick % 4 < 2 && fillTopY <= 42) {
        ctx.fillStyle = brightGem;
        ctx.fillRect(CX - 2, fillTopY - 1, 1, 1);
        ctx.fillRect(CX + 1, fillTopY - 1, 1, 1);
      }
    }

    // 8. Curved Specular Glass Highlights (left side)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let y = 10; y <= 18; y++) {
      if (y % 2 === 0) {
        const hw = chamberHalfWidth(y);
        ctx.fillRect(CX - hw + 1, y, 1, 1);
        if (y <= 14) ctx.fillRect(CX - hw + 2, y, 1, 1);
      }
    }
    for (let y = 33; y <= 41; y += 2) {
      const hw = chamberHalfWidth(y);
      ctx.fillRect(CX - hw + 1, y, 1, 1);
    }
  }

  // Listen for theme changes triggered from the top bar so cards stay in sync
  window.addEventListener('house-theme-changed', (e) => {
    if (e.detail && e.detail.theme) {
      syncSelectedCards(e.detail.theme);
    }
  });

  // Initial sync with current html[data-theme]
  syncSelectedCards(document.documentElement.getAttribute('data-theme') || 'neutral');

  let tick = 0;
  function animate() {
    tick++;
    instances.forEach((inst) => drawHourglass(inst, tick));
    setTimeout(() => requestAnimationFrame(animate), 110);
  }
  animate();
})();
