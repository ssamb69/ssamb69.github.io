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

  // Tall, elongated ornate 8-bit/16-bit gothic pixel canvas (44x124 -> ~1:2.82 ratio)
  const W = 44;
  const H = 124;
  const CX = W / 2; // 22

  // Sculpted elongated Hogwarts-style glass chamber inner half-width per row
  // Upper chamber: y = 22..65, narrow waist: y = 66..67, lower chamber: y = 68..111
  function chamberHalfWidth(y) {
    if (y < 22 || y > 111) return 0;
    if (y === 22 || y === 111) return 7;
    if (y === 23 || y === 110) return 9;
    if (y >= 24 && y <= 40) return 10;
    if (y >= 41 && y <= 65) {
      // Smooth gothic S-curve taper over 25 rows from 10 down to 1
      const t = (y - 40) / 25;
      const s = 0.5 * (1 + Math.cos(Math.PI * t));
      return Math.max(1, Math.round(1 + 9 * Math.pow(s, 1.15)));
    }
    if (y === 66 || y === 67) return 1;
    if (y >= 68 && y <= 92) {
      // Mirror S-curve flare over 25 rows from 1 up to 10
      const t = (93 - y) / 25;
      const s = 0.5 * (1 + Math.cos(Math.PI * t));
      return Math.max(1, Math.round(1 + 9 * Math.pow(s, 1.15)));
    }
    if (y >= 93 && y <= 109) return 10;
    return 0;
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
    card.style.setProperty('--house-glow-soft', rgbaColor(house.color, 0.13));
    card.style.setProperty('--house-border', rgbaColor(house.color, 0.45));
    card.style.setProperty('--house-metal', house.metalMid || '#7d8c85');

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
      isLeader,
      fillRatio,
      deepGem: shadeColor(house.color, 0.36),
      darkGem: shadeColor(house.color, 0.68),
      midGem: house.color,
      brightGem: house.accent || shadeColor(house.color, 1.35),
      glowTint: rgbaColor(house.color, 0.14),
      metalShine: '#fffaf0',
      metalLight: house.metalLight || '#d8e2dc',
      metalMid: house.metalMid || '#7d8c85',
      metalDark: house.metalDark || '#323b37',
      metalDeep: '#121514',
      phase: Math.random() * 100,
      burstTicks: 0,
    };

    const activate = () => {
      inst.burstTicks = 22;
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

  // Helper: symmetric pixel pair around CX
  function symPx(ctx, dx, y, w = 1, h = 1) {
    ctx.fillRect(CX - dx - w, y, w, h);
    ctx.fillRect(CX + dx, y, w, h);
  }

  // House-specific ornate gothic finial crests (y = 0..13)
  function drawHouseFinial(inst, tick, boosting) {
    const { ctx, house, metalLight, metalMid, metalDark, metalDeep, midGem, brightGem } = inst;
    const gemColor = boosting ? '#ffffff' : (tick % 10 < 2 ? brightGem : midGem);

    // Base gothic spire plinth shared by all houses (y = 11..13)
    ctx.fillStyle = metalDeep;
    ctx.fillRect(CX - 7, 12, 14, 2);
    ctx.fillStyle = metalDark;
    ctx.fillRect(CX - 6, 11, 12, 3);
    ctx.fillStyle = metalMid;
    ctx.fillRect(CX - 5, 11, 10, 2);
    ctx.fillStyle = metalLight;
    ctx.fillRect(CX - 4, 11, 8, 1);

    // Side gothic turret pinnacles on the canopy (x = 7..8 and x = 35..36, y = 9..13)
    ctx.fillStyle = metalDark;
    symPx(ctx, 13, 11, 3, 3);
    ctx.fillStyle = metalMid;
    symPx(ctx, 14, 10, 1, 4);
    ctx.fillStyle = metalLight;
    symPx(ctx, 14, 9, 1, 2);

    if (house.id === 'slytherin') {
      // Twin coiled serpents rising into a sharp gothic fang spire
      ctx.fillStyle = metalDark;
      ctx.fillRect(CX - 1, 0, 2, 11);
      symPx(ctx, 2, 4, 4, 7);
      symPx(ctx, 5, 6, 3, 5);
      ctx.fillStyle = metalMid;
      ctx.fillRect(CX - 1, 1, 2, 9);
      symPx(ctx, 3, 5, 2, 5);
      symPx(ctx, 6, 7, 2, 3);
      // Coiled serpent heads curving inward at y = 4..6
      ctx.fillStyle = metalLight;
      ctx.fillRect(CX - 1, 0, 1, 3);
      symPx(ctx, 4, 4, 2, 1);
      symPx(ctx, 5, 5, 1, 2);
      symPx(ctx, 7, 8, 1, 2);
      // Emerald serpent eyes & central spire gem
      ctx.fillStyle = gemColor;
      ctx.fillRect(CX - 1, 8, 2, 2);
      symPx(ctx, 4, 5, 1, 1);
    } else if (house.id === 'ravenclaw') {
      // Spread eagle wings & Rowena's diadem spire
      ctx.fillStyle = metalDark;
      ctx.fillRect(CX - 1, 0, 2, 11);
      symPx(ctx, 2, 5, 7, 6);
      symPx(ctx, 8, 4, 3, 4);
      ctx.fillStyle = metalMid;
      ctx.fillRect(CX - 1, 1, 2, 9);
      symPx(ctx, 2, 6, 6, 4);
      symPx(ctx, 7, 5, 3, 2);
      // Swept feathered wingtips & diadem arc
      ctx.fillStyle = metalLight;
      ctx.fillRect(CX - 1, 0, 1, 4);
      symPx(ctx, 9, 3, 2, 1);
      symPx(ctx, 6, 5, 3, 1);
      symPx(ctx, 3, 7, 3, 1);
      // Sapphire diadem star jewel
      ctx.fillStyle = gemColor;
      ctx.fillRect(CX - 1, 7, 2, 2);
      symPx(ctx, 5, 8, 1, 1);
    } else if (house.id === 'hufflepuff') {
      // Helga's ornate twin-handled chalice & botanical scroll crest
      ctx.fillStyle = metalDark;
      ctx.fillRect(CX - 4, 3, 8, 8);
      symPx(ctx, 4, 4, 4, 5);
      ctx.fillStyle = metalMid;
      ctx.fillRect(CX - 3, 4, 6, 6);
      symPx(ctx, 5, 5, 2, 3);
      // Chalice rim, crown finial, and leaf scrolls
      ctx.fillStyle = metalLight;
      ctx.fillRect(CX - 1, 1, 2, 2);
      ctx.fillRect(CX - 4, 3, 8, 1);
      symPx(ctx, 6, 4, 2, 1);
      symPx(ctx, 6, 8, 2, 1);
      ctx.fillRect(CX - 2, 9, 4, 1);
      // Topaz/amber cup gem
      ctx.fillStyle = gemColor;
      ctx.fillRect(CX - 1, 5, 2, 3);
    } else if (house.id === 'gryffindor') {
      // Crowned lion mane & Sword of Gryffindor crossguard spire
      ctx.fillStyle = metalDark;
      ctx.fillRect(CX - 1, 0, 2, 11);
      ctx.fillRect(CX - 6, 5, 12, 6);
      ctx.fillStyle = metalMid;
      ctx.fillRect(CX - 1, 1, 2, 9);
      ctx.fillRect(CX - 5, 6, 10, 4);
      // Radiant crown spikes & hilt crossguard
      ctx.fillStyle = metalLight;
      ctx.fillRect(CX - 1, 0, 1, 4);
      symPx(ctx, 3, 3, 1, 3);
      symPx(ctx, 6, 4, 1, 3);
      ctx.fillRect(CX - 5, 6, 10, 1);
      // Ruby pommel & lion-crest gem
      ctx.fillStyle = gemColor;
      ctx.fillRect(CX - 1, 7, 2, 2);
      ctx.fillRect(CX - 1, 2, 2, 1);
    } else {
      // Classic gothic fleur-de-lis spire
      ctx.fillStyle = metalDark;
      ctx.fillRect(CX - 2, 2, 4, 9);
      symPx(ctx, 2, 5, 4, 5);
      ctx.fillStyle = metalMid;
      ctx.fillRect(CX - 1, 1, 2, 9);
      symPx(ctx, 3, 6, 2, 3);
      ctx.fillStyle = metalLight;
      ctx.fillRect(CX - 1, 0, 1, 3);
      symPx(ctx, 4, 5, 1, 2);
      ctx.fillStyle = gemColor;
      ctx.fillRect(CX - 1, 7, 2, 2);
    }
  }

  // Ornate multi-tiered gothic cornice (top) and stepped cathedral plinth (bottom)
  function drawGothicCap(inst, yTop, isBottom, tick, boosting) {
    const { ctx, metalLight, metalMid, metalDark, metalDeep, midGem, brightGem } = inst;
    const gemCol = boosting ? '#ffffff' : midGem;

    // Row mapping so bottom pedestal mirrors the top cornice
    const r = (i) => (isBottom ? yTop + (7 - i) : yTop + i);

    // Outer dark silhouette
    ctx.fillStyle = metalDeep;
    ctx.fillRect(4, r(0), W - 8, 1);
    ctx.fillRect(2, r(1), W - 4, 2);
    ctx.fillRect(1, r(3), W - 2, 2);
    ctx.fillRect(3, r(5), W - 6, 2);
    ctx.fillRect(5, r(7), W - 10, 1);

    // Metallic bevel & molding tiers
    ctx.fillStyle = metalDark;
    ctx.fillRect(5, r(0), W - 10, 1);
    ctx.fillRect(3, r(1), W - 6, 2);
    ctx.fillRect(2, r(3), W - 4, 2);
    ctx.fillRect(4, r(5), W - 8, 2);
    ctx.fillRect(6, r(7), W - 12, 1);

    ctx.fillStyle = metalMid;
    ctx.fillRect(6, r(0), W - 12, 1);
    ctx.fillRect(4, r(1), W - 8, 1);
    ctx.fillRect(3, r(3), W - 6, 1);
    ctx.fillRect(5, r(5), W - 10, 1);
    ctx.fillRect(8, r(7), W - 16, 1);

    // Specular metallic ridges
    ctx.fillStyle = metalLight;
    ctx.fillRect(8, r(1), W - 16, 1);
    ctx.fillRect(5, r(3), W - 10, 1);
    ctx.fillRect(10, r(6), W - 20, 1);

    // Gothic crenellation / dentil notches along r(2) and r(4)
    ctx.fillStyle = metalDeep;
    for (let x = 6; x <= W - 8; x += 4) {
      ctx.fillRect(x, r(2), 2, 1);
      ctx.fillRect(x + 1, r(4), 1, 1);
    }

    // Embedded house gemstones & corner rivets
    ctx.fillStyle = gemCol;
    ctx.fillRect(CX - 1, r(3), 2, 2);
    symPx(ctx, 14, r(3), 2, 1);
    ctx.fillStyle = tick % 8 < 2 ? brightGem : metalLight;
    symPx(ctx, 8, r(5), 1, 1);
  }

  function drawHourglass(inst, tick) {
    const {
      ctx,
      fillRatio,
      isLeader,
      deepGem,
      darkGem,
      midGem,
      brightGem,
      glowTint,
      metalLight,
      metalMid,
      metalDark,
      metalDeep,
      phase,
    } = inst;

    ctx.clearRect(0, 0, W, H);
    if (inst.burstTicks > 0) inst.burstTicks--;
    const boosting = inst.burstTicks > 0;

    // 1. House-Specific Ornate Gothic Finial (y = 0..13)
    drawHouseFinial(inst, tick, boosting);

    // 2. Top Gothic Cornice (y = 14..21) & Bottom Stepped Plinth (y = 112..119)
    drawGothicCap(inst, 14, false, tick, boosting);
    drawGothicCap(inst, 112, true, tick, boosting);

    // 3. Sculpted Gothic Claw Feet (y = 120..123)
    ctx.fillStyle = metalDeep;
    symPx(ctx, 14, 120, 6, 4);
    ctx.fillRect(CX - 4, 120, 8, 2);
    ctx.fillStyle = metalDark;
    symPx(ctx, 15, 120, 4, 3);
    ctx.fillRect(CX - 3, 120, 6, 1);
    ctx.fillStyle = metalMid;
    symPx(ctx, 16, 120, 2, 2);
    ctx.fillStyle = metalLight;
    symPx(ctx, 16, 120, 1, 1);

    // 4. Flanking Ornate Fluted Pillars (x = 5..7 and x = 36..38, y = 22..111)
    for (let y = 22; y <= 111; y++) {
      const isCapital = y <= 24 || y >= 109;
      const isRing = y === 36 || y === 52 || y === 66 || y === 67 || y === 81 || y === 97;

      if (isCapital) {
        ctx.fillStyle = metalDark;
        symPx(ctx, 14, y, 5, 1);
        ctx.fillStyle = metalMid;
        symPx(ctx, 15, y, 3, 1);
        if (y === 22 || y === 111) {
          ctx.fillStyle = metalLight;
          symPx(ctx, 15, y, 3, 1);
        }
      } else if (isRing) {
        ctx.fillStyle = metalDeep;
        symPx(ctx, 14, y, 5, 1);
        ctx.fillStyle = metalLight;
        symPx(ctx, 15, y, 3, 1);
      } else {
        // Fluted / twisted metallic shaft
        ctx.fillStyle = metalDeep;
        symPx(ctx, 14, y, 4, 1);
        ctx.fillStyle = metalDark;
        symPx(ctx, 15, y, 3, 1);
        ctx.fillStyle = metalMid;
        symPx(ctx, 15, y, 2, 1);
        // Spiral highlight twist
        const twist = (y % 6 < 3) ? 16 : 15;
        ctx.fillStyle = metalLight;
        symPx(ctx, twist, y, 1, 1);
      }
    }

    // 5. Sweeping Gothic Filigree Scrollwork Brackets (connecting pillars to glass)
    ctx.fillStyle = metalMid;
    // Upper corner gothic arch spandrels (y = 22..27)
    symPx(ctx, 11, 22, 3, 1);
    symPx(ctx, 12, 23, 2, 1);
    symPx(ctx, 13, 24, 1, 2);
    // Lower corner gothic arch spandrels (y = 106..111)
    symPx(ctx, 11, 111, 3, 1);
    symPx(ctx, 12, 110, 2, 1);
    symPx(ctx, 13, 108, 1, 2);

    // Mid-waist filigree scrolls arching from pillars inward toward the narrow neck
    const scrollPairs = [
      [54, 13, 2], [55, 12, 2], [56, 11, 2], [57, 10, 2],
      [58, 9, 2], [59, 9, 1], [60, 8, 2], [61, 7, 2],
      [62, 6, 2], [63, 5, 2], [64, 4, 2],
      [69, 4, 2], [70, 5, 2], [71, 6, 2], [72, 7, 2],
      [73, 8, 2], [74, 9, 1], [75, 9, 2], [76, 10, 2],
      [77, 11, 2], [78, 12, 2], [79, 13, 2],
    ];
    for (const [sy, sdx, sw] of scrollPairs) {
      ctx.fillStyle = metalDark;
      symPx(ctx, sdx - 1, sy, sw + 1, 1);
      ctx.fillStyle = (sy % 3 === 0) ? metalLight : metalMid;
      symPx(ctx, sdx, sy, sw, 1);
    }
    // Connected gothic waist lug brackets with inset house gemstones (y = 65..68)
    ctx.fillStyle = metalDark;
    symPx(ctx, 10, 65, 5, 4);
    ctx.fillStyle = metalMid;
    symPx(ctx, 11, 66, 4, 2);
    ctx.fillStyle = metalLight;
    symPx(ctx, 12, 66, 2, 1);
    ctx.fillStyle = boosting ? '#ffffff' : midGem;
    symPx(ctx, 11, 66, 1, 2);

    // 6. Elongated Blown-Glass Bulbs (dark obsidian interior + crisp rim)
    for (let y = 22; y <= 111; y++) {
      const hw = chamberHalfWidth(y);
      const xL = CX - hw;
      const xR = CX + hw - 1;

      // Dark obsidian glass backing
      ctx.fillStyle = 'rgba(5, 8, 9, 0.9)';
      ctx.fillRect(xL, y, hw * 2, 1);

      // Faint inner magical ambient house tint
      ctx.fillStyle = glowTint;
      ctx.fillRect(xL + 1, y, Math.max(0, hw * 2 - 2), 1);

      // Crisp metallic/glass outer rim
      ctx.fillStyle = metalMid;
      ctx.fillRect(xL - 1, y, 1, 1);
      ctx.fillRect(xR + 1, y, 1, 1);

      // Subtle inner glass edge sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(xL, y, 1, 1);
      ctx.fillRect(xR, y, 1, 1);
    }

    // 7. Bottom Chamber — Tall Pile of Faceted House Gemstones (y = 111 up to 70)
    const maxBottomRows = 40;
    const bottomRows = fillRatio > 0 ? Math.max(2, Math.round(fillRatio * maxBottomRows)) : 0;
    const fillTopY = 111 - bottomRows + 1;

    for (let y = 111; y >= fillTopY; y--) {
      const hw = chamberHalfWidth(y);
      for (let x = CX - hw; x < CX + hw; x++) {
        // Sculpted conical gem mound peak at the top 3 rows
        const distCenter = Math.abs(x - (CX - 0.5));
        if (y === fillTopY && distCenter > Math.max(1.5, hw - 4.5)) continue;
        if (y === fillTopY + 1 && distCenter > Math.max(3.5, hw - 2.5)) continue;
        if (y === fillTopY + 2 && distCenter > Math.max(5.5, hw - 1)) continue;

        // Cylindrical 3D shading + organic faceted cut-gem clusters
        const edgeRatio = distCenter / Math.max(1, hw);
        const cluster = ((x * 5 + y * 3) ^ (x * 2 + y * 7)) & 7;
        const sparkleSpeed = boosting ? 2 : 5;
        const hash = (x * 13 + y * 19 + Math.floor((tick + phase) / sparkleSpeed)) % 41;

        if (hash === 0 || (boosting && hash % 7 === 0)) {
          ctx.fillStyle = '#ffffff';
        } else if (hash === 1 || (edgeRatio < 0.6 && cluster === 0)) {
          ctx.fillStyle = brightGem;
        } else if (edgeRatio > 0.8 || cluster === 7) {
          ctx.fillStyle = deepGem;
        } else if (cluster <= 3) {
          ctx.fillStyle = midGem;
        } else {
          ctx.fillStyle = darkGem;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 8. Top Chamber — Residual Gem Pile (inverse of fill, up to 16 rows)
    const topRows = Math.max(3, Math.round((1 - fillRatio) * 16));
    const topStartY = 65 - topRows + 1;
    for (let y = 65; y >= topStartY; y--) {
      const hw = chamberHalfWidth(y);
      for (let x = CX - hw; x < CX + hw; x++) {
        const distCenter = Math.abs(x - (CX - 0.5));
        if (y === topStartY && distCenter > Math.max(2, hw - 2)) continue;
        const edgeRatio = distCenter / Math.max(1, hw);
        const hash = (x * 7 + y * 13 + Math.floor((tick + phase) / 7)) % 29;
        if (hash === 0) {
          ctx.fillStyle = brightGem;
        } else if (edgeRatio > 0.75) {
          ctx.fillStyle = deepGem;
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? midGem : darkGem;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 9. Falling Gem Stream Through Elongated Waist (y = 65..fillTopY)
    if (fillRatio > 0) {
      const streamEnd = Math.min(110, fillTopY);
      const speedDiv = boosting ? 1 : 2;
      const step = Math.floor((tick + phase) / speedDiv) % 4;
      for (let y = 65 + step; y < streamEnd; y += 4) {
        ctx.fillStyle = y % 2 === 0 ? '#ffffff' : brightGem;
        ctx.fillRect(CX - 1 + (y % 2), y, 1, 1);
        if (y + 1 < streamEnd) {
          ctx.fillStyle = midGem;
          ctx.fillRect(CX - (y % 2), y + 1, 1, 1);
        }
      }
      // Little impact sparkle at the crest of the bottom gem mound
      if (tick % 4 < 2 && fillTopY <= 110) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(CX - 1, fillTopY - 1, 2, 1);
        ctx.fillStyle = brightGem;
        ctx.fillRect(CX - 3, fillTopY, 1, 1);
        ctx.fillRect(CX + 2, fillTopY, 1, 1);
      }
    }

    // 10. Ornate Central Gothic Waist Collar / Clasp (y = 64..69)
    ctx.fillStyle = metalDeep;
    ctx.fillRect(CX - 5, 65, 10, 4);
    ctx.fillStyle = metalDark;
    ctx.fillRect(CX - 6, 66, 12, 2);
    ctx.fillRect(CX - 4, 65, 8, 4);
    ctx.fillStyle = metalMid;
    ctx.fillRect(CX - 5, 66, 10, 2);
    ctx.fillStyle = metalLight;
    ctx.fillRect(CX - 4, 66, 8, 1);
    // Glowing central waist gemstone
    ctx.fillStyle = boosting ? '#ffffff' : (tick % 8 < 2 ? brightGem : midGem);
    ctx.fillRect(CX - 1, 66, 2, 2);

    // 11. Elongated Curved Specular Glass Highlights (left & subtle right rim)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let y = 25; y <= 50; y++) {
      if (y % 2 === 0 || y <= 36) {
        const hw = chamberHalfWidth(y);
        ctx.fillRect(CX - hw + 1, y, 1, 1);
        if (y >= 26 && y <= 38 && y % 2 === 0) {
          ctx.fillRect(CX - hw + 2, y, 1, 1);
        }
      }
    }
    for (let y = 84; y <= 108; y++) {
      if (y % 2 === 0 || y >= 94) {
        const hw = chamberHalfWidth(y);
        ctx.fillRect(CX - hw + 1, y, 1, 1);
        if (y >= 95 && y <= 106 && y % 2 === 0) {
          ctx.fillRect(CX - hw + 2, y, 1, 1);
        }
      }
    }
    // Soft secondary right-edge glass reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    for (let y = 28; y <= 42; y += 3) {
      const hw = chamberHalfWidth(y);
      ctx.fillRect(CX + hw - 2, y, 1, 1);
    }
    for (let y = 94; y <= 106; y += 3) {
      const hw = chamberHalfWidth(y);
      ctx.fillRect(CX + hw - 2, y, 1, 1);
    }

    // 12. Subtle Magical Aura Sparkles for Leader or Click Burst
    if (isLeader || boosting) {
      const moteY1 = 10 - ((tick + Math.floor(phase)) % 10);
      const moteY2 = 34 - ((tick + Math.floor(phase * 2)) % 16);
      ctx.fillStyle = boosting ? '#ffffff' : brightGem;
      if (tick % 3 === 0) ctx.fillRect(CX - 9, moteY1, 1, 1);
      if (tick % 4 === 1) ctx.fillRect(CX + 9, moteY1 + 2, 1, 1);
      if (boosting && tick % 2 === 0) {
        ctx.fillRect(CX - 13, moteY2, 1, 1);
        ctx.fillRect(CX + 13, moteY2 + 4, 1, 1);
      }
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
