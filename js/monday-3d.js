(() => {
  'use strict';

  const VS_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FS_SRC = `
    precision highp float;

    varying vec2 vUv;

    uniform vec2 uResolution;
    uniform vec3 uCamPos;
    uniform vec3 uCamRight;
    uniform vec3 uCamUp;
    uniform vec3 uCamFwd;
    uniform float uTanHalfFov;
    uniform vec3 uAccent;
    uniform float uSunRad;
    uniform float uFocusIdx;

    uniform vec4 uBodyPosRad[10];   // xyz = pos, w = radius
    uniform vec4 uBodyColor[10];    // rgb = base color, w = kind (0..9)
    uniform vec4 uBodyState[10];    // x = wPrime (0..7), y = dir (+1/-1), z = tiltRad, w = spinRad
    uniform float uOrbitRadii[9];   // 9 heliocentric orbits (excluding Moon)

    uniform sampler2D uEarthTex;

    const float PI = 3.14159265359;
    const float TWO_PI = 6.28318530718;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
      float nx00 = mix(n000, n100, f.x);
      float nx10 = mix(n010, n110, f.x);
      float nx01 = mix(n001, n101, f.x);
      float nx11 = mix(n011, n111, f.x);
      return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
    }

    vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
      vec3 oc = ro - center;
      float b = dot(oc, rd);
      float c = dot(oc, oc) - radius * radius;
      float h = b * b - c;
      if (h < 0.0) return vec2(-1.0);
      h = sqrt(h);
      return vec2(-b - h, -b + h);
    }

    vec3 rotX(vec3 v, float a) {
      float c = cos(a);
      float s = sin(a);
      return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
    }

    vec3 rotY(vec3 v, float a) {
      float c = cos(a);
      float s = sin(a);
      return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
    }

    vec3 starfield(vec3 rd) {
      vec3 col = vec3(0.012, 0.020, 0.032);
      // Subtle galactic band
      float gal = exp(-pow(rd.y * 2.8 + rd.x * 0.7, 2.0) * 3.5);
      col += vec3(0.015, 0.024, 0.042) * gal;

      // Crisp procedural stars on spherical grid
      vec2 sph = vec2(atan(rd.x, rd.z), asin(clamp(rd.y, -1.0, 1.0)));
      vec2 grid = sph * vec2(85.0, 85.0);
      vec2 cell = floor(grid);
      vec2 f = fract(grid) - 0.5;
      float h = hash21(cell);
      if (h > 0.965) {
        vec2 off = vec2(hash21(cell + 17.3), hash21(cell + 91.7)) - 0.5;
        float d = length(f - off * 0.65);
        float bright = smoothstep(0.16, 0.0, d) * (0.45 + 0.55 * fract(h * 73.1));
        vec3 starTint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.92, 0.78), fract(h * 19.7));
        col += starTint * bright;
      }
      return col;
    }

    void main() {
      vec2 ndc = vUv * 2.0 - 1.0;
      float aspect = uResolution.x / uResolution.y;
      vec3 rd = normalize(
        uCamFwd +
        ndc.x * aspect * uTanHalfFov * uCamRight +
        ndc.y * uTanHalfFov * uCamUp
      );
      vec3 ro = uCamPos;

      vec3 col = starfield(rd);

      // Track closest opaque hit
      float bestT = 1e9;
      int hitIdx = -1; // -2 = Sun, 0..9 = planet/moon

      // 1. Test Sun at origin
      vec2 sunHit = intersectSphere(ro, rd, vec3(0.0), uSunRad);
      if (sunHit.x > 0.0 && sunHit.x < bestT) {
        bestT = sunHit.x;
        hitIdx = -2;
      }

      // 2. Test all 10 Solar System bodies
      for (int i = 0; i < 10; i++) {
        vec4 pr = uBodyPosRad[i];
        vec2 h = intersectSphere(ro, rd, pr.xyz, pr.w);
        if (h.x > 0.0 && h.x < bestT) {
          bestT = h.x;
          hitIdx = i;
        }
      }

      // 3. Draw subtle ecliptic orbit rings (y = 0 plane) behind closest opaque hit
      if (abs(rd.y) > 0.0005) {
        float tPlane = -ro.y / rd.y;
        if (tPlane > 0.0 && tPlane < bestT) {
          vec3 pPlane = ro + rd * tPlane;
          float rPlane = length(pPlane.xz);
          float fade = exp(-tPlane * 0.016);
          for (int k = 0; k < 9; k++) {
            float dRing = abs(rPlane - uOrbitRadii[k]);
            float lineW = max(0.018, tPlane * 0.0018);
            float line = smoothstep(lineW, 0.0, dRing);
            col += vec3(0.28, 0.38, 0.48) * line * 0.34 * fade;
          }
          // Subtle Moon orbit ring around Earth
          vec3 earthPos = uBodyPosRad[2].xyz;
          float dMoonRing = abs(length(pPlane.xz - earthPos.xz) - 0.92);
          float mLineW = max(0.01, tPlane * 0.0015);
          col += uAccent * smoothstep(mLineW, 0.0, dMoonRing) * 0.22 * fade;
        }
      }

      // 4. Additive Sun corona glow (when sun is in front of camera)
      float sunProj = dot(-ro, rd);
      if (sunProj > 0.0) {
        float sunDistToRay = length(ro + rd * sunProj);
        float glow = exp(-max(0.0, sunDistToRay - uSunRad * 0.85) * 1.15);
        float sunOccluded = (hitIdx >= 0 && bestT < sunProj) ? 0.15 : 1.0;
        col += mix(vec3(1.0, 0.72, 0.28), uAccent, 0.28) * glow * 0.42 * sunOccluded;
      }

      // 5. Shade opaque hit (Sun or Planet)
      if (hitIdx == -2) {
        vec3 p = ro + rd * bestT;
        vec3 n = normalize(p);
        float ndv = max(0.0, dot(n, -rd));
        float gran = noise3(n * 6.0);
        vec3 sunCore = mix(vec3(1.0, 0.62, 0.18), vec3(1.0, 0.96, 0.82), pow(ndv, 0.55) * 0.85 + gran * 0.15);
        col = mix(sunCore, uAccent, 0.12 * (1.0 - ndv));
      } else if (hitIdx >= 0) {
        vec4 pr = vec4(0.0);
        vec4 bc = vec4(0.0);
        vec4 bs = vec4(0.0);
        for (int i = 0; i < 10; i++) {
          if (i == hitIdx) {
            pr = uBodyPosRad[i];
            bc = uBodyColor[i];
            bs = uBodyState[i];
          }
        }

        vec3 hitP = ro + rd * bestT;
        vec3 nWorld = normalize(hitP - pr.xyz);

        // Transform normal into body-fixed surface frame (undo axial tilt, then spin)
        vec3 nTilted = rotX(nWorld, -bs.z);
        vec3 nBody = normalize(rotY(nTilted, -bs.w));

        float lat = asin(clamp(nBody.y, -1.0, 1.0));
        float lon = atan(nBody.x, nBody.z); // -PI..PI

        // Lighting: directional sun light + soft tactical fill so dark side stays readable
        vec3 toSun = normalize(-pr.xyz);
        float sunDot = dot(nWorld, toSun);
        float diff = smoothstep(-0.22, 0.85, sunDot);
        float light = 0.34 + 0.76 * diff;
        float ndv = max(0.0, dot(nWorld, -rd));
        float fresnel = pow(1.0 - ndv, 3.0);

        // Check if body currently has Monday anywhere (for rim glow)
        float dWeek = bs.x - 0.5;
        if (dWeek < -3.5) dWeek += 7.0;
        if (dWeek >= 3.5) dWeek -= 7.0;
        float bodyHasMonday = step(0.0001, max(0.0, 1.0 - abs(dWeek)));

        vec3 surfCol = bc.rgb;

        if (hitIdx == 2) {
          // EARTH: Sample live Earth-biome + country-border Monday map texture!
          float u = fract(lon / TWO_PI + 0.5);
          float v = clamp(0.5 - lat / PI, 0.002, 0.998);
          vec3 texCol = texture2D(uEarthTex, vec2(u, v)).rgb;

          // Subtle terrain relief modulation on land + ocean specular glint
          float isOcean = step(texCol.g * 1.12, texCol.b) * step(texCol.r * 1.45, texCol.b);
          float relief = 0.88 + 0.24 * noise3(nBody * 14.0);
          vec3 baseEarth = mix(texCol * relief, texCol, isOcean);

          // Boost emissive glow on lit Monday pixels so they pop even on night side
          float accentMatch = max(0.0, dot(normalize(texCol + 0.001), normalize(uAccent + 0.001)));
          float luma = dot(texCol, vec3(0.299, 0.587, 0.114));
          float isLitPx = smoothstep(0.26, 0.55, luma) * smoothstep(0.72, 0.95, accentMatch) * (1.0 - isOcean);

          // Sun specular highlight on ocean water
          vec3 halfVec = normalize(toSun - rd);
          float spec = pow(max(0.0, dot(nWorld, halfVec)), 28.0) * isOcean * max(0.0, sunDot);

          // Lightweight procedural cloud layer (thinner over lit Monday countries)
          float c1 = noise3(nBody * 4.4 + vec3(1.7, 0.0, 2.3));
          float c2 = noise3(nBody * 9.8 + vec3(4.1, 2.0, 0.8));
          float clouds = smoothstep(0.54, 0.78, c1 * 0.68 + c2 * 0.32) * (1.0 - isLitPx * 0.65);

          surfCol = baseEarth * (light * 1.08) + vec3(0.42, 0.64, 0.88) * spec * 0.55;
          surfCol = mix(surfCol, vec3(0.92, 0.96, 1.0) * (0.28 + 0.72 * diff), clouds * 0.44);
          surfCol += texCol * isLitPx * 0.52;

          // Crisp blue/accent atmospheric Fresnel halo
          surfCol += mix(vec3(0.28, 0.62, 0.98), uAccent, 0.35 * bodyHasMonday) * fresnel * 0.78;
        } else {
          // OTHER 9 WORLDS: Procedural surface + exact analytical Monday longitude band
          float n1 = noise3(nBody * 5.0);
          float n2 = noise3(nBody * 14.0);
          int kind = int(bc.w + 0.5);

          if (kind == 5 || kind == 6) {
            // Jupiter / Saturn gas bands
            float bands = 0.5 + 0.5 * sin(lat * 18.0 + n1 * 2.2);
            surfCol = mix(bc.rgb * 0.68, bc.rgb * 1.18, bands);
            if (kind == 5) {
              // Subtle Great Red Spot
              float spot = length(vec2((lon - 0.6) * 0.7, (lat + 0.36) * 1.5));
              surfCol = mix(surfCol, vec3(0.82, 0.34, 0.22), smoothstep(0.22, 0.08, spot) * 0.65);
            }
          } else if (kind == 0 || kind == 3 || kind == 9) {
            // Mercury / Moon / Pluto cratered/icy detail
            surfCol = bc.rgb * (0.76 + 0.34 * n1 + 0.14 * n2);
          } else if (kind == 4) {
            // Mars dusty terrain + polar cap
            surfCol = bc.rgb * (0.72 + 0.42 * n1);
            float cap = smoothstep(1.22, 1.42, abs(lat));
            surfCol = mix(surfCol, vec3(0.88, 0.85, 0.82), cap * 0.65);
          } else {
            // Venus / Uranus / Neptune atmospheric swirls
            float swirl = 0.5 + 0.5 * sin(lat * 9.0 + n1 * 3.0);
            surfCol = mix(bc.rgb * 0.82, bc.rgb * 1.12, swirl);
          }

          // Subtle longitude & latitude graticule
          float lonGrid = abs(fract((lon / TWO_PI) * 12.0 + 0.5) - 0.5);
          float latGrid = abs(fract((lat / PI) * 6.0 + 0.5) - 0.5);
          float gridLine = max(smoothstep(0.032, 0.0, lonGrid), smoothstep(0.032, 0.0, latGrid));
          surfCol = mix(surfCol, surfCol + vec3(0.14), gridLine * 0.25);

          // Dim non-Monday surface slightly so lit Monday band pops
          surfCol *= light * (bodyHasMonday > 0.5 ? 0.92 : 0.65);

          // Exact analytical Monday longitude check: wLon in [0, 1)
          float lonFrac = lon / TWO_PI; // -0.5..+0.5
          float wLon = mod(bs.x + bs.y * lonFrac + 7.0, 7.0);
          float inMonday = 1.0 - smoothstep(0.985, 1.0, wLon);
          float edgeStart = smoothstep(0.025, 0.0, wLon) + smoothstep(6.975, 7.0, wLon);
          float edgeEnd = smoothstep(0.025, 0.0, abs(wLon - 1.0));
          float edgeGlow = clamp(edgeStart + edgeEnd, 0.0, 1.0);

          // Tactical diagonal scan-hatch inside Monday band
          float hatch = smoothstep(0.35, 0.65, sin((lon * 28.0 + lat * 28.0)));
          vec3 monOverlay = uAccent * (0.48 + 0.18 * hatch);
          surfCol = mix(surfCol, surfCol * 0.55 + monOverlay, inMonday * 0.85);
          surfCol += uAccent * edgeGlow * 0.72;

          // Rim glow (accent if Monday active, soft neutral otherwise)
          vec3 rimCol = mix(vec3(0.45, 0.55, 0.68), uAccent, bodyHasMonday);
          surfCol += rimCol * fresnel * (bodyHasMonday > 0.5 ? 0.8 : 0.32);
        }

        col = surfCol;
      }

      // 6. Planetary 3D rings for Saturn (idx 6) and Uranus (idx 7) with sphere shadow
      for (int rIdx = 6; rIdx <= 7; rIdx++) {
        vec4 pr = uBodyPosRad[rIdx];
        vec4 bs = uBodyState[rIdx];
        // Ring normal is planet's tilted Y axis: rotX((0,1,0), tilt)
        vec3 ringN = normalize(rotX(vec3(0.0, 1.0, 0.0), bs.z));
        float denom = dot(rd, ringN);
        if (abs(denom) > 0.0005) {
          float tRing = dot(pr.xyz - ro, ringN) / denom;
          if (tRing > 0.0 && tRing < bestT) {
            vec3 pRing = ro + rd * tRing;
            float distR = length(pRing - pr.xyz) / pr.w;
            float rIn = (rIdx == 6) ? 1.32 : 1.38;
            float rOut = (rIdx == 6) ? 2.28 : 1.72;
            if (distR > rIn && distR < rOut) {
              float tNorm = (distR - rIn) / (rOut - rIn);
              float alpha = (rIdx == 6)
                ? (0.58 * sin(tNorm * PI) * (0.72 + 0.28 * sin(tNorm * 38.0)))
                : (0.28 * sin(tNorm * PI));
              // Cassini division on Saturn
              if (rIdx == 6 && tNorm > 0.56 && tNorm < 0.64) alpha *= 0.18;

              // Planet shadow cast onto its own rings
              vec3 toSun = normalize(-pr.xyz);
              vec2 sh = intersectSphere(pRing, toSun, pr.xyz, pr.w * 0.99);
              float shadow = (sh.x > 0.0) ? 0.24 : 1.0;

              vec3 ringCol = (rIdx == 6)
                ? mix(vec3(0.84, 0.75, 0.54), vec3(0.66, 0.58, 0.44), tNorm)
                : vec3(0.55, 0.80, 0.86);
              col = mix(col, ringCol * shadow, clamp(alpha, 0.0, 0.85));
            }
          }
        }
      }

      // Subtle vignette & tone curve
      float vig = 1.0 - dot(ndc * 0.32, ndc * 0.32);
      col *= clamp(vig, 0.72, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Compact 3D orbital layout (Moon orbits Earth)
  const ORBIT_DEFS = [
    { orbitR: 3.1,  radius: 0.24, tiltDeg: 0.03,   periodDays: 88.0,    phase: 0.4  }, // Mercury
    { orbitR: 4.4,  radius: 0.36, tiltDeg: 177.4,  periodDays: 224.7,   phase: 2.1  }, // Venus
    { orbitR: 6.0,  radius: 0.44, tiltDeg: 23.44,  periodDays: 365.25,  phase: 4.0  }, // Earth
    { orbitR: 0.92, radius: 0.14, tiltDeg: 6.68,   periodDays: 27.32,   phase: 1.2, moonOf: 2 }, // Moon
    { orbitR: 7.9,  radius: 0.31, tiltDeg: 25.19,  periodDays: 687.0,   phase: 5.3  }, // Mars
    { orbitR: 10.4, radius: 0.90, tiltDeg: 3.13,   periodDays: 4332.6,  phase: 1.1  }, // Jupiter
    { orbitR: 13.4, radius: 0.74, tiltDeg: 26.73,  periodDays: 10759.0, phase: 3.3  }, // Saturn
    { orbitR: 16.0, radius: 0.54, tiltDeg: 97.77,  periodDays: 30687.0, phase: 5.0  }, // Uranus
    { orbitR: 18.4, radius: 0.52, tiltDeg: 28.32,  periodDays: 60190.0, phase: 0.9  }, // Neptune
    { orbitR: 20.8, radius: 0.23, tiltDeg: 122.53, periodDays: 90560.0, phase: 2.8, incDeg: 10.0 }, // Pluto
  ];

  function hexToVec3(hex) {
    if (!hex || !hex.startsWith('#')) return [0.8, 0.85, 0.9];
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }
  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function createController(canvas, options) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false });
    if (!gl) return null;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Monday3D shader error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VS_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Monday3D link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);

    // Full-screen quad (2 triangles)
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    // Earth live texture
    const earthTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, earthTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const loc = {
      uResolution: gl.getUniformLocation(prog, 'uResolution'),
      uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
      uCamRight: gl.getUniformLocation(prog, 'uCamRight'),
      uCamUp: gl.getUniformLocation(prog, 'uCamUp'),
      uCamFwd: gl.getUniformLocation(prog, 'uCamFwd'),
      uTanHalfFov: gl.getUniformLocation(prog, 'uTanHalfFov'),
      uAccent: gl.getUniformLocation(prog, 'uAccent'),
      uSunRad: gl.getUniformLocation(prog, 'uSunRad'),
      uFocusIdx: gl.getUniformLocation(prog, 'uFocusIdx'),
      uBodyPosRad: gl.getUniformLocation(prog, 'uBodyPosRad'),
      uBodyColor: gl.getUniformLocation(prog, 'uBodyColor'),
      uBodyState: gl.getUniformLocation(prog, 'uBodyState'),
      uOrbitRadii: gl.getUniformLocation(prog, 'uOrbitRadii'),
      uEarthTex: gl.getUniformLocation(prog, 'uEarthTex'),
    };
    gl.uniform1i(loc.uEarthTex, 0);

    const orbitRadiiArr = new Float32Array(
      ORBIT_DEFS.filter((o) => o.moonOf == null).map((o) => o.orbitR)
    );
    gl.uniform1fv(loc.uOrbitRadii, orbitRadiiArr);

    // Camera orbit state
    let focusIdx = -1; // -1 = Solar System Orrery, 0..9 = focused body
    let yaw = 0.55;
    let pitch = 0.42;
    let dist = 26.5;
    let targetDist = 26.5;
    let lookAt = [0, 0, 0];
    let lastPositions = ORBIT_DEFS.map(() => [0, 0, 0]);
    let lastCamera = { pos: [0, 8, 25], right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], tanHalfFov: 0.466 };

    const posRadArr = new Float32Array(40);
    const colorArr = new Float32Array(40);
    const stateArr = new Float32Array(40);

    function setFocus(idx) {
      focusIdx = idx;
      if (idx < 0) {
        targetDist = 26.5;
        pitch = Math.max(pitch, 0.32);
      } else {
        targetDist = ORBIT_DEFS[idx].radius * 3.85;
        pitch = 0.18;
      }
      if (options.onFocusChange) options.onFocusChange(focusIdx);
    }

    function updateEarthTexture(sourceCanvas) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, earthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    }

    // Pointer / drag / wheel / click-to-focus interaction
    let dragging = false;
    let pointerDownPos = null;
    let lastPtr = null;
    let movedDist = 0;

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      movedDist = 0;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPtr = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || !lastPtr) return;
      const dx = e.clientX - lastPtr.x;
      const dy = e.clientY - lastPtr.y;
      movedDist += Math.hypot(dx, dy);
      lastPtr = { x: e.clientX, y: e.clientY };
      yaw -= dx * 0.007;
      pitch = Math.max(-1.38, Math.min(1.38, pitch + dy * 0.007));
    });

    canvas.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      if (movedDist < 7 && pointerDownPos) {
        pickBodyAt(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.12 : 0.89;
        const minD = focusIdx >= 0 ? ORBIT_DEFS[focusIdx].radius * 2.1 : 6.0;
        const maxD = focusIdx >= 0 ? ORBIT_DEFS[focusIdx].radius * 14.0 : 48.0;
        targetDist = Math.max(minD, Math.min(maxD, targetDist * factor));
      },
      { passive: false }
    );

    function pickBodyAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
      const aspect = canvas.width / canvas.height;
      const cam = lastCamera;
      const rd = norm3([
        cam.fwd[0] + ndcX * aspect * cam.tanHalfFov * cam.right[0] + ndcY * cam.tanHalfFov * cam.up[0],
        cam.fwd[1] + ndcX * aspect * cam.tanHalfFov * cam.right[1] + ndcY * cam.tanHalfFov * cam.up[1],
        cam.fwd[2] + ndcX * aspect * cam.tanHalfFov * cam.right[2] + ndcY * cam.tanHalfFov * cam.up[2],
      ]);

      let bestT = 1e9;
      let bestIdx = -1;
      for (let i = 0; i < ORBIT_DEFS.length; i++) {
        const c = lastPositions[i];
        // Slightly generous hit radius for easy clicking on small bodies
        const r = Math.max(ORBIT_DEFS[i].radius * 1.45, focusIdx < 0 ? 0.55 : ORBIT_DEFS[i].radius * 1.1);
        const oc = sub3(cam.pos, c);
        const b = dot3(oc, rd);
        const det = b * b - (dot3(oc, oc) - r * r);
        if (det >= 0) {
          const t = -b - Math.sqrt(det);
          if (t > 0 && t < bestT) {
            bestT = t;
            bestIdx = i;
          }
        }
      }
      if (bestIdx >= 0) {
        setFocus(bestIdx);
      } else if (focusIdx >= 0) {
        setFocus(-1);
      }
    }

    function renderFrame(infos, accentHex, baseDateMs) {
      const daysSinceEpoch = (baseDateMs - options.epochMs) / 86400000;

      // Compute 3D positions & spin angles for all 10 bodies
      for (let i = 0; i < infos.length; i++) {
        const def = ORBIT_DEFS[i];
        const info = infos[i];
        const b = info.body;
        let x = 0, y = 0, z = 0;

        if (def.moonOf != null) {
          const parent = lastPositions[def.moonOf];
          const ang = def.phase + (daysSinceEpoch / def.periodDays) * Math.PI * 2;
          x = parent[0] + Math.cos(ang) * def.orbitR;
          y = parent[1] + Math.sin(ang) * 0.08;
          z = parent[2] + Math.sin(ang) * def.orbitR;
        } else {
          const ang = def.phase + (daysSinceEpoch / def.periodDays) * Math.PI * 2;
          const inc = ((def.incDeg || 0) * Math.PI) / 180;
          x = Math.cos(ang) * def.orbitR;
          y = Math.sin(ang) * def.orbitR * Math.sin(inc);
          z = Math.sin(ang) * def.orbitR * Math.cos(inc);
        }

        lastPositions[i] = [x, y, z];
        posRadArr[i * 4 + 0] = x;
        posRadArr[i * 4 + 1] = y;
        posRadArr[i * 4 + 2] = z;
        posRadArr[i * 4 + 3] = def.radius;

        const rgb = hexToVec3(b.color);
        colorArr[i * 4 + 0] = rgb[0];
        colorArr[i * 4 + 1] = rgb[1];
        colorArr[i * 4 + 2] = rgb[2];
        colorArr[i * 4 + 3] = i;

        const dir = b.retrograde ? -1 : 1;
        const tiltRad = (def.tiltDeg * Math.PI) / 180;
        // Spin phase synced to body's solar day (so 0° meridian rotates smoothly)
        const spinRad = ((info.elapsedDays % 1 + 1) % 1) * Math.PI * 2 * dir;

        stateArr[i * 4 + 0] = info.w;
        stateArr[i * 4 + 1] = dir;
        stateArr[i * 4 + 2] = tiltRad;
        stateArr[i * 4 + 3] = spinRad;
      }

      // Smoothly interpolate camera lookAt and distance
      const desiredTarget = focusIdx >= 0 ? lastPositions[focusIdx] : [0, 0, 0];
      lookAt[0] += (desiredTarget[0] - lookAt[0]) * 0.14;
      lookAt[1] += (desiredTarget[1] - lookAt[1]) * 0.14;
      lookAt[2] += (desiredTarget[2] - lookAt[2]) * 0.14;
      dist += (targetDist - dist) * 0.14;

      // Gentle auto-orbit when idle in Orrery mode
      if (!dragging && focusIdx < 0) {
        yaw += 0.0014;
      }

      const cp = Math.cos(pitch);
      const camPos = [
        lookAt[0] + Math.sin(yaw) * cp * dist,
        lookAt[1] + Math.sin(pitch) * dist,
        lookAt[2] + Math.cos(yaw) * cp * dist,
      ];
      const fwd = norm3(sub3(lookAt, camPos));
      const right = norm3(cross3(fwd, [0, 1, 0]));
      const up = cross3(right, fwd);
      const tanHalfFov = 0.44;

      lastCamera = { pos: camPos, right, up, fwd, tanHalfFov };

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.uniform2f(loc.uResolution, canvas.width, canvas.height);
      gl.uniform3fv(loc.uCamPos, camPos);
      gl.uniform3fv(loc.uCamRight, right);
      gl.uniform3fv(loc.uCamUp, up);
      gl.uniform3fv(loc.uCamFwd, fwd);
      gl.uniform1f(loc.uTanHalfFov, tanHalfFov);
      gl.uniform3fv(loc.uAccent, hexToVec3(accentHex));
      gl.uniform1f(loc.uSunRad, 1.45);
      gl.uniform1f(loc.uFocusIdx, focusIdx);
      gl.uniform4fv(loc.uBodyPosRad, posRadArr);
      gl.uniform4fv(loc.uBodyColor, colorArr);
      gl.uniform4fv(loc.uBodyState, stateArr);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    return {
      renderFrame,
      updateEarthTexture,
      setFocus,
      getFocus: () => focusIdx,
    };
  }

  window.Monday3D = { createController };
})();
