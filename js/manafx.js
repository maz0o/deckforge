// ==========================================
// DECKFORGE GPU WEBGL GLSL MANA-LAND SHADER ENGINE
// Echte GPU-berechnete Domain-Warped fBM Rauch-, Magma-, Kaustik- & Licht-Shader
// im dunklen, erwachsenen Magic: The Gathering Dark-Fantasy-Stil (0 KB externe Libs, 60 FPS).
// ==========================================

const ManaFX = (() => {
  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform float uTime;
    uniform vec2 uRes;
    uniform float uW;
    uniform float uU;
    uniform float uB;
    uniform float uR;
    uniform float uG;
    uniform float uC;
    uniform float uHasArt;
    uniform float uTapVal; // >0 = +Leben (Smaragd/Gold), <0 = -Leben (Blutrot)

    // --- Schnelles, weiches 2D-Hash & Gradient-Noise ---
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    vec2 hash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    // 4-Oktaven Fractal Brownian Motion für echten volumetrischen Rauch & Nebel
    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.52;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += amp * noise(p);
        p = rot * p * 2.03 + vec2(17.3, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    // Domain-Warped Fluid-Smoke (echte verwirbelte Rauchschwaden wie in Kinofilmen / AAA-Games)
    float warpedSmoke(vec2 p, float t) {
      vec2 q = vec2(
        fbm(p + vec2(0.0, -t * 0.42)),
        fbm(p + vec2(5.2, 1.3 - t * 0.34))
      );
      vec2 r = vec2(
        fbm(p + 2.6 * q + vec2(1.7, 9.2 - t * 0.28)),
        fbm(p + 2.6 * q + vec2(8.3, 2.8 - t * 0.24))
      );
      return fbm(p + 2.2 * r - vec2(0.0, t * 0.30));
    }

    // Voronoi-Kaustiken für realistische Tiefsee-Lichtbrechung (Blau / Insel)
    float caustics(vec2 p, float t) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      float minDist = 1.0;
      float secondDist = 1.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 nb = vec2(float(x), float(y));
          vec2 rnd = hash22(i + nb);
          vec2 pt = nb + 0.5 + 0.38 * sin(t * 0.85 + 6.2831 * rnd) - f;
          float d = length(pt);
          if (d < minDist) {
            secondDist = minDist;
            minDist = d;
          } else if (d < secondDist) {
            secondDist = d;
          }
        }
      }
      float edge = secondDist - minDist;
      return pow(clamp(1.0 - edge * 2.4, 0.0001, 1.0), 3.2);
    }

    // Langsame, realistische optische Funken / Glühwürmchen / Lichtstaub (kein Comic-Kreis!)
    float moteLayer(vec2 uv, float scale, float speedY, float driftX, float t, float sizeMul, float seed) {
      vec2 p = uv * scale;
      p.y -= t * speedY;
      p.x += sin(p.y * 0.35 + t * 0.35 + seed) * driftX;

      vec2 cell = floor(p);
      vec2 local = fract(p) - 0.5;
      vec2 rnd = hash22(cell + seed);

      // Sparsam & organisch: nicht jede Zelle hat einen Partikel
      if (rnd.x < 0.52) return 0.0;

      vec2 pos = (rnd - 0.5) * 0.62;
      pos.x += sin(t * (0.45 + rnd.y * 0.4) + rnd.x * 20.0) * 0.12;
      pos.y += cos(t * (0.35 + rnd.x * 0.35) + rnd.y * 20.0) * 0.10;

      float d = length(local - pos);
      float pulse = 0.35 + 0.65 * pow(max(0.0001, 0.5 + 0.5 * sin(t * (0.9 + rnd.y * 1.1) + rnd.x * 31.4)), 2.0);
      float core = exp(-d * d * (180.0 / max(0.05, sizeMul)));
      float halo = exp(-d * (14.0 / sqrt(max(0.05, sizeMul)))) * 0.35;
      return (core + halo) * pulse;
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uRes.x / max(1.0, uRes.y);
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

      // Sehr ruhiges, erwachsenes Tempo (kein hektisches Flimmern!)
      float t = uTime * 0.38;

      vec3 col = vec3(0.0);
      float alpha = 0.0;

      // Gesamtanzahl aktiver Farben für ausgewogenes Multi-Color-Blending
      float colorCount = max(1.0, uW + uU + uB + uR + uG + uC);
      float mixBoost = mix(1.0, 0.78, clamp((colorCount - 1.0) / 3.0, 0.0, 1.0));

      // =====================================================
      // 1) SCHWARZ (SUMPF): Schwerer, kriechender Schatten-Rauch & violett-giftiges Miasma
      // =====================================================
      if (uB > 0.01) {
        float wB = uB * mixBoost;
        float smoke1 = warpedSmoke(p * 1.85 + vec2(0.0, 0.2), t * 0.55);
        float smoke2 = warpedSmoke(p * 3.1 + vec2(4.2, -1.1), t * 0.72);
        float bottomMask = smoothstep(0.95, 0.02, uv.y);
        float mistBody = smoothstep(0.28, 0.85, smoke1) * bottomMask;
        float wispVeins = smoothstep(0.50, 0.88, smoke2) * smoothstep(0.88, 0.05, uv.y);

        // Dunkle Schatten-Tiefe + edles Violett + subtiles nekrotisches Smaragd-Glimmen tief am Grund
        vec3 bogShadow = vec3(0.06, 0.02, 0.11);
        vec3 bogViolet = vec3(0.46, 0.16, 0.78);
        vec3 bogJade = vec3(0.07, 0.52, 0.44);

        vec3 bCol = mix(bogShadow, bogViolet, smoothstep(0.32, 0.82, smoke1));
        bCol += bogJade * wispVeins * smoothstep(0.55, 0.0, uv.y) * 0.65;

        // Langsame, geisterhafte Asche-/Seelenfunken statt Cartoon-Blasen!
        float m1 = moteLayer(p, 5.2, 0.22, 0.35, t, 0.9, 11.3);
        float m2 = moteLayer(p, 8.5, 0.30, 0.25, t, 0.65, 29.7);
        bCol += vec3(0.76, 0.52, 1.0) * m1 * 0.85;
        bCol += vec3(0.22, 0.86, 0.72) * m2 * 0.65 * bottomMask;

        col += bCol * (mistBody * 0.92 + wispVeins * 0.45 + (m1 + m2) * 0.5) * wB;
        alpha = max(alpha, (mistBody * 0.68 + wispVeins * 0.28 + (m1 + m2) * 0.35) * wB);
      }

      // =====================================================
      // 2) ROT (GEBIRGE / VULKAN): Glühende Magma-Adern, schwerer Vulkanrauch & langsame Glut-Funken
      // =====================================================
      if (uR > 0.01) {
        float wR = uR * mixBoost;
        float fireWarp = warpedSmoke(p * 2.25, t * 0.78);
        float magmaNoise = fbm(p * 4.4 + vec2(0.0, -t * 0.22));
        // Scharfe glühende Lava-Risse ganz unten
        float fissure = pow(clamp(1.0 - abs(magmaNoise - 0.5) * 7.5, 0.0001, 1.0), 2.4) * smoothstep(0.36, 0.0, uv.y);

        float heatMask = smoothstep(0.88, 0.0, uv.y);
        float flameMask = smoothstep(0.42, 0.88, fireWarp + (1.0 - uv.y) * 0.32) * smoothstep(0.62, 0.0, uv.y);
        float darkPlume = smoothstep(0.34, 0.82, fireWarp) * smoothstep(1.0, 0.12, uv.y);

        vec3 rCol = vec3(0.0);
        // Dunkler, von unten glutrot beleuchteter Vulkanrauch
        rCol += mix(vec3(0.14, 0.03, 0.02), vec3(0.76, 0.16, 0.05), flameMask) * darkPlume * 0.88;
        // Flüssige Glut am unteren Rand
        rCol += vec3(1.0, 0.42, 0.08) * flameMask * 0.75;
        rCol += vec3(1.0, 0.86, 0.42) * fissure * 1.15;

        // Realistische langsame Glut-Funken (zwei Tiefenebenen!)
        float emb1 = moteLayer(p, 5.5, 0.46, 0.42, t, 0.85, 3.7);
        float emb2 = moteLayer(p, 9.5, 0.62, 0.55, t, 0.55, 41.2);
        rCol += vec3(1.0, 0.68, 0.22) * emb1 * 1.15 * (0.4 + 0.6 * heatMask);
        rCol += vec3(1.0, 0.94, 0.70) * emb2 * 1.05;

        col += rCol * wR;
        alpha = max(alpha, (darkPlume * 0.64 + flameMask * 0.45 + fissure * 0.5 + (emb1 + emb2) * 0.6) * wR);
      }

      // =====================================================
      // 3) BLAU (INSEL / TIEFSEE): Echte Voronoi-Wasserkaustiken & ruhiger Arkan-Nebel
      // =====================================================
      if (uU > 0.01) {
        float wU = uU * mixBoost;
        vec2 waterUv = p * 2.6 + vec2(fbm(p * 1.8 + t * 0.25) * 0.65, -t * 0.12);
        float caust = caustics(waterUv, t * 0.75);
        float caust2 = caustics(waterUv * 1.55 + vec2(3.1, 1.7), -t * 0.55);
        float seaMist = warpedSmoke(p * 1.9 + vec2(2.4, 0.0), t * 0.42);

        float depthGrad = smoothstep(0.95, 0.0, uv.y);
        float caustPower = (caust * 0.75 + caust2 * 0.45) * (0.35 + 0.65 * depthGrad);

        vec3 uCol = mix(vec3(0.03, 0.12, 0.26), vec3(0.08, 0.42, 0.68), seaMist) * depthGrad * 0.75;
        uCol += vec3(0.42, 0.84, 1.0) * caustPower * 0.95;

        float arcaneMote = moteLayer(p, 6.0, 0.18, 0.28, t, 0.8, 71.1);
        uCol += vec3(0.68, 0.92, 1.0) * arcaneMote * 0.85;

        col += uCol * wU;
        alpha = max(alpha, (depthGrad * seaMist * 0.52 + caustPower * 0.55 + arcaneMote * 0.4) * wU);
      }

      // =====================================================
      // 4) WEISS (EBENE / KATHEDRALE): Volumetrische Sonnenstrahlen durch ruhigen Weihrauch-Nebel
      // =====================================================
      if (uW > 0.01) {
        float wW = uW * mixBoost;
        // Schräge Kathedralen-Strahlen von oben
        float rayCoord = (p.x - (1.0 - uv.y) * 0.48) * 5.2;
        float rayWave = 0.5 + 0.5 * sin(rayCoord + sin(t * 0.45 + rayCoord * 0.4) * 0.8);
        float rayNoise = fbm(vec2(rayCoord * 0.7, t * 0.25));
        float rays = pow(max(0.0001, rayWave * 0.65 + rayNoise * 0.55), 2.6) * smoothstep(0.05, 0.96, uv.y);

        float incense = warpedSmoke(p * 1.7 + vec2(1.2, 0.5), t * 0.35);
        float sunCrown = exp(-length(vec2(p.x * 0.85, (1.0 - uv.y) * 1.35)) * 2.2);

        vec3 wCol = vec3(0.95, 0.83, 0.52) * rays * (0.45 + 0.55 * incense);
        wCol += vec3(1.0, 0.95, 0.78) * sunCrown * 0.48;

        float goldDust = moteLayer(p, 6.2, 0.14, 0.22, t, 0.75, 53.9);
        wCol += vec3(1.0, 0.93, 0.72) * goldDust * 0.95;

        col += wCol * wW;
        alpha = max(alpha, (rays * 0.52 + sunCrown * 0.34 + goldDust * 0.45) * wW);
      }

      // =====================================================
      // 5) GRÜN (WALD / URWALD): Mystischer Waldboden-Nebel & ruhige Glühwürmchen
      // =====================================================
      if (uG > 0.01) {
        float wG = uG * mixBoost;
        float mist = warpedSmoke(p * 1.8 + vec2(-2.1, 0.3), t * 0.38);
        float floorMask = smoothstep(0.88, 0.0, uv.y);
        float canopyCoord = (p.x + (1.0 - uv.y) * 0.32) * 4.5;
        float canopy = pow(max(0.0001, 0.5 + 0.5 * sin(canopyCoord + t * 0.25)), 3.0) * smoothstep(0.15, 0.95, uv.y) * 0.45;

        vec3 gCol = mix(vec3(0.03, 0.16, 0.10), vec3(0.14, 0.52, 0.26), mist) * floorMask * 0.80;
        gCol += vec3(0.45, 0.78, 0.34) * canopy * (0.4 + 0.6 * mist);

        float ff1 = moteLayer(p, 4.8, 0.10, 0.45, t, 1.05, 88.4);
        float ff2 = moteLayer(p, 7.6, 0.15, 0.38, t, 0.70, 19.6);
        gCol += vec3(0.78, 0.98, 0.46) * (ff1 * 1.05 + ff2 * 0.80);

        col += gCol * wG;
        alpha = max(alpha, (floorMask * mist * 0.55 + canopy * 0.30 + (ff1 + ff2) * 0.55) * wG);
      }

      // =====================================================
      // 6) FARBLOS (ÖDNIS / BLIND ETERNITIES): Kosmischer Silber-Obsidian-Schleier
      // =====================================================
      if (uC > 0.01) {
        float voidFlow = warpedSmoke(p * 2.1, t * 0.36);
        float shimmer = smoothstep(0.38, 0.85, voidFlow);
        float dust = moteLayer(p, 6.5, 0.14, 0.25, t, 0.7, 99.1);
        vec3 cCol = mix(vec3(0.08, 0.10, 0.15), vec3(0.55, 0.62, 0.76), shimmer) * 0.65;
        cCol += vec3(0.86, 0.90, 1.0) * dust * 0.8;
        col += cCol * uC;
        alpha = max(alpha, (shimmer * 0.45 + dust * 0.4) * uC);
      }

      // Wenn ein scharfes Commander-Artwork dahinter liegt: obere Mitte etwas freihalten, damit das Gesicht glänzt!
      if (uHasArt > 0.5) {
        float faceWindow = smoothstep(0.18, 0.58, length(vec2((uv.x - 0.5) * 1.2, (uv.y - 0.62) * 1.35)));
        float artBlend = mix(0.42, 1.0, faceWindow);
        col *= artBlend;
        alpha *= artBlend;
      }

      // Subtiler Tap-Puls beim Ändern der Lebenspunkte
      if (abs(uTapVal) > 0.005) {
        float side = uTapVal > 0.0 ? smoothstep(0.35, 1.0, uv.x) : smoothstep(0.65, 0.0, uv.x);
        vec3 tapCol = uTapVal > 0.0 ? vec3(0.28, 0.92, 0.64) : vec3(0.96, 0.26, 0.26);
        float strength = abs(uTapVal) * side * 0.55;
        col += tapCol * strength;
        alpha = max(alpha, strength);
      }

      alpha = clamp(alpha, 0.0, 0.94);
      // Premultiplied Alpha Output für butterweiches WebGL-Blending über dem Commander-Art
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `;

  const instances = new Map(); // key -> { canvas, gl, prog, locs, startOffset, tapVal }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('ManaFX shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createGlInstance(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    const opts = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'default' };
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    return {
      canvas,
      gl,
      prog,
      buf,
      startOffset: Math.random() * 80,
      tapVal: 0,
      locs: {
        uTime: gl.getUniformLocation(prog, 'uTime'),
        uRes: gl.getUniformLocation(prog, 'uRes'),
        uW: gl.getUniformLocation(prog, 'uW'),
        uU: gl.getUniformLocation(prog, 'uU'),
        uB: gl.getUniformLocation(prog, 'uB'),
        uR: gl.getUniformLocation(prog, 'uR'),
        uG: gl.getUniformLocation(prog, 'uG'),
        uC: gl.getUniformLocation(prog, 'uC'),
        uHasArt: gl.getUniformLocation(prog, 'uHasArt'),
        uTapVal: gl.getUniformLocation(prog, 'uTapVal')
      }
    };
  }

  function pulse(key, delta) {
    const inst = instances.get(key);
    if (!inst) return;
    inst.tapVal = delta > 0 ? 1.0 : -1.0;
  }

  function render(canvas, key, colors, timeSec, dt, hasArt = false) {
    if (!canvas) return false;
    let inst = instances.get(key);
    if (!inst || inst.canvas !== canvas) {
      inst = createGlInstance(canvas);
      if (!inst) return false;
      instances.set(key, inst);
    }

    const { gl, prog, locs } = inst;
    const rect = canvas.parentElement?.getBoundingClientRect?.();
    const cssW = Math.max(160, Math.round(rect?.width || 320));
    const cssH = Math.max(160, Math.round(rect?.height || 240));

    // GPU-Render-Auflösung 0.65x (bilinear hochskaliert -> butterweich wie Kino-Rauch & 60 FPS akkuschonend auf iPhone!)
    const targetW = Math.max(140, Math.round(cssW * 0.65));
    const targetH = Math.max(140, Math.round(cssH * 0.65));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    gl.viewport(0, 0, targetW, targetH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);

    const cols = Array.isArray(colors) ? colors : [];
    const has = (c) => cols.includes(c) ? 1.0 : 0.0;
    const isColorless = (has('W') + has('U') + has('B') + has('R') + has('G')) < 0.5 ? 1.0 : 0.0;

    if (Math.abs(inst.tapVal) > 0.005) {
      inst.tapVal *= Math.pow(0.86, dt || 1);
    } else {
      inst.tapVal = 0;
    }

    gl.uniform1f(locs.uTime, timeSec + inst.startOffset);
    gl.uniform2f(locs.uRes, targetW, targetH);
    gl.uniform1f(locs.uW, has('W'));
    gl.uniform1f(locs.uU, has('U'));
    gl.uniform1f(locs.uB, has('B'));
    gl.uniform1f(locs.uR, has('R'));
    gl.uniform1f(locs.uG, has('G'));
    gl.uniform1f(locs.uC, isColorless);
    gl.uniform1f(locs.uHasArt, hasArt ? 1.0 : 0.0);
    gl.uniform1f(locs.uTapVal, inst.tapVal);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  function clear(canvas, key) {
    const inst = instances.get(key);
    if (inst && inst.canvas === canvas && inst.gl) {
      inst.gl.clearColor(0, 0, 0, 0);
      inst.gl.clear(inst.gl.COLOR_BUFFER_BIT);
    }
  }

  function drop(key) {
    instances.delete(key);
  }

  function dropAll() {
    instances.clear();
  }

  return {
    render,
    clear,
    pulse,
    drop,
    dropAll
  };
})();
