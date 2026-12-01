(() => {
  'use strict';

  const canvas = document.getElementById('bg-symbols');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // 24x24 8-bit pixel-art sprites
  // Legend:
  //   '.' = transparent
  //   '0' = crisp dark pixel outline
  //   '1' = primary house color
  //   '2' = secondary / metallic trim
  //   '3' = bright highlight / eye / fang
  //   '4' = deep shadow / contrast
  const SPRITE_MAPS = {
    // 24x24 Heraldic Quartered Crest (Neutral Grey)
    neutral: [
      '........00000000........',
      '......002332233200......',
      '.....02211122111220.....',
      '...000222223322222000...',
      '..02221111122111112220..',
      '..02111441122114411120..',
      '..02114334122143341120..',
      '..02114344122144341120..',
      '..02111441122114411120..',
      '..02111111022011111120..',
      '..02222220333302222220..',
      '..02222220344302222220..',
      '..02111110333301111120..',
      '...021111034430111120...',
      '...021144034430441120...',
      '....0214310220134120....',
      '....0211411221141120....',
      '.....02111122111120.....',
      '......021112211120......',
      '.......0211221120.......',
      '........02122120........',
      '.........023320.........',
      '..........0220..........',
      '...........00...........',
    ],

    // 24x24 Coiled Heraldic Serpent (Slytherin)
    slytherin: [
      '.........000000.........',
      '.......0011111100.......',
      '......011331111110......',
      '.....01134111211110.....',
      '...2011111111111140.....',
      '..2.001111110001140.....',
      '.....0000000...01140....',
      '..........0000011140....',
      '........001111112140....',
      '.......011211111140.....',
      '......011111111440......',
      '......01114400000.......',
      '......01111400..........',
      '.......011211100........',
      '........0011111100......',
      '..........001112110.....',
      '......00000..0111140....',
      '....00111100.0111140....',
      '...0112111110112140.....',
      '...011111111111140......',
      '....0011144111440.......',
      '......0000000000........',
      '.........01120..........',
      '..........000...........',
    ],

    // 24x24 Soaring Heraldic Eagle (Ravenclaw)
    ravenclaw: [
      '.........00000..........',
      '........01111100........',
      '.......0113111220.......',
      '.......01111112220......',
      '.00.....0111100020......',
      '0110....011410...0..00..',
      '01310..01114110....0110.',
      '011110.01122110...013110',
      '0112110111221110.0111110',
      '.0111111114411110112110.',
      '..01111111441111111110..',
      '.0111111112211111111110.',
      '..01111111111111111110..',
      '...011101144110111110...',
      '....010.011110.01100....',
      '.....0..011110..00......',
      '.......02011020.........',
      '......0220110220........',
      '......00.0110.00........',
      '........011110..........',
      '.......01144110.........',
      '......0110110110........',
      '......00.0110.00........',
      '..........00............',
    ],

    // 24x24 Heraldic Badger Head (Hufflepuff)
    hufflepuff: [
      '........................',
      '...0000..........0000...',
      '..013310........013310..',
      '..01441100000000114410..',
      '..01444111333311144410..',
      '...044411333333114440...',
      '...044411333333114440...',
      '..01444113333331144410..',
      '..01444413333331444410..',
      '.0114434133333314344110.',
      '.0114444133333314444110.',
      '.0111444113333114441110.',
      '..01144411333311444110..',
      '..01114441333314441110..',
      '...011444113311444110...',
      '....0114441331444110....',
      '.....01144144144110.....',
      '......011444444110......',
      '.......0114444110.......',
      '........01222210........',
      '.........011110.........',
      '..........0000..........',
      '........................',
      '........................',
    ],

    // 24x24 Fierce Roaring Lion Head (Gryffindor)
    gryffindor: [
      '.....00..........00.....',
      '....0110..0000..0110....',
      '...012110012210011210...',
      '..01222111222211122210..',
      '.0122442223333222442210.',
      '.0112242223333222422110.',
      '012112222222222222211210',
      '011122244422224442221110',
      '.0122224342222434222210.',
      '011122222223322222221110',
      '012122222223322222221210',
      '.0112222224444222222110.',
      '.0121222244444422221210.',
      '..01122233444433222110..',
      '..01212233344333221210..',
      '...011222244442222110...',
      '...012122344443221210...',
      '....0112234444322110....',
      '.....01212222221210.....',
      '......011122221110......',
      '.......0112112110.......',
      '........01100110........',
      '.........00..00.........',
      '........................',
    ],
  };

  const PALETTES = {
    neutral: {
      0: '#161a20',
      1: '#b8c3d1',
      2: '#828e9e',
      3: '#f2f6fb',
      4: '#48515e',
    },
    slytherin: {
      0: '#04140b',
      1: '#2eff8b',
      2: '#c5f0e0',
      3: '#ebfff4',
      4: '#105c33',
    },
    ravenclaw: {
      0: '#050d1f',
      1: '#4da6ff',
      2: '#e8b05c',
      3: '#e3f3ff',
      4: '#1a427a',
    },
    hufflepuff: {
      0: '#120e05',
      1: '#ffd026',
      2: '#ff9f1c',
      3: '#fff9d6',
      4: '#292214',
    },
    gryffindor: {
      0: '#1c0409',
      1: '#ff385c',
      2: '#ffc233',
      3: '#fff5cc',
      4: '#5c0c1c',
    },
  };

  // Pre-render each 24x24 bitmap to an offscreen canvas for crisp, fast blitting
  const spriteCache = {};
  Object.keys(SPRITE_MAPS).forEach((key) => {
    const rows = SPRITE_MAPS[key];
    const sh = rows.length;
    const sw = rows[0].length;
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    const pal = PALETTES[key];

    for (let y = 0; y < sh; y++) {
      const row = rows[y];
      for (let x = 0; x < sw; x++) {
        const ch = row[x];
        if (ch !== '.' && pal[ch]) {
          octx.fillStyle = pal[ch];
          octx.fillRect(x, y, 1, 1);
        }
      }
    }
    spriteCache[key] = off;
  });

  let width = 0;
  let height = 0;
  let activeTheme = document.documentElement.getAttribute('data-theme') || 'neutral';
  let particles = [];

  function createParticle(randomPos) {
    const depth = Math.random(); // 0 = far/medium, 1 = close/big
    // Bigger, bolder 8-bit sprites (56px to 132px)
    const size = Math.round(56 + depth * 76);
    const speed = 12 + depth * 30;
    const angle = Math.random() * Math.PI * 2;
    const dir = Math.random() < 0.5 ? -1 : 1;

    return {
      x: randomPos ? Math.random() * width : -size,
      y: randomPos ? Math.random() * height : Math.random() * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      rot: Math.random() * Math.PI * 2,
      vRot: dir * (0.16 + Math.random() * 0.95),
      alpha: 0.14 + depth * 0.18,
      boost: 0,
    };
  }

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    const targetCount = Math.max(10, Math.min(18, Math.floor((width * height) / 85000)));
    while (particles.length < targetCount) particles.push(createParticle(true));
    if (particles.length > targetCount) particles.length = targetCount;
  }

  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('house-theme-changed', (e) => {
    const next = (e.detail && e.detail.theme) || 'neutral';
    activeTheme = spriteCache[next] ? next : 'neutral';
    // Spin & speed impulse when switching houses
    particles.forEach((p) => {
      p.boost = 1.0;
    });
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;

    const sprite = spriteCache[activeTheme] || spriteCache.neutral;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.boost > 0) p.boost = Math.max(0, p.boost - dt * 2.1);

      const mult = 1 + p.boost * 3.0;
      p.x += p.vx * dt * mult;
      p.y += p.vy * dt * mult;
      p.rot += p.vRot * dt * (1 + p.boost * 4.2);

      const pad = p.size;
      if (p.x < -pad) p.x = width + pad;
      if (p.x > width + pad) p.x = -pad;
      if (p.y < -pad) p.y = height + pad;
      if (p.y > height + pad) p.y = -pad;

      ctx.save();
      ctx.globalAlpha = Math.min(0.55, p.alpha + p.boost * 0.18);
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(p.rot);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
