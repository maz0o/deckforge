// ==========================================
// DECKFORGE REAL 3D DICE ENGINE (TRUE 3D MESH: W20 ICOSAHEDRON, W6 CUBE, THICK GOLD COIN)
// Zero-dependency HiDPI Canvas 3D renderer with Blinn-Phong + Mana rim lighting,
// exact 3D-projected face numbers/pips, 3-arc bounce physics & finger drag-to-spin.
// ==========================================

const Dice3D = (() => {
  // --- 3D Vector & 3x3 Matrix Helpers ---
  const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vCross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  const vLen = (a) => Math.hypot(a[0], a[1], a[2]) || 1;
  const vNorm = (a) => {
    const l = vLen(a);
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  // Quaternion helpers: q = [x, y, z, w]
  const qNorm = (q) => {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  };
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
  const qFromAxisAngle = (axis, angle) => {
    const n = vNorm(axis);
    const half = angle * 0.5;
    const s = Math.sin(half);
    return [n[0] * s, n[1] * s, n[2] * s, Math.cos(half)];
  };
  const qSlerp = (a, b, t) => {
    let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let b2 = b;
    if (dot < 0) { dot = -dot; b2 = [-b[0], -b[1], -b[2], -b[3]]; }
    if (dot > 0.9995) {
      return qNorm([
        a[0] + (b2[0] - a[0]) * t,
        a[1] + (b2[1] - a[1]) * t,
        a[2] + (b2[2] - a[2]) * t,
        a[3] + (b2[3] - a[3]) * t
      ]);
    }
    const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
    const theta = theta0 * t;
    const sin0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - dot * Math.sin(theta) / sin0;
    const s1 = Math.sin(theta) / sin0;
    return [
      s0 * a[0] + s1 * b2[0],
      s0 * a[1] + s1 * b2[1],
      s0 * a[2] + s1 * b2[2],
      s0 * a[3] + s1 * b2[3]
    ];
  };
  const qToMat3 = (q) => {
    const [x, y, z, w] = q;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      1 - (yy + zz), xy - wz, xz + wy,
      xy + wz, 1 - (xx + zz), yz - wx,
      xz - wy, yz + wx, 1 - (xx + yy)
    ];
  };
  const mat3ToQuat = (m) => {
    // m is row-major 3x3 orthogonal rotation matrix
    const tr = m[0] + m[4] + m[8];
    let x, y, z, w;
    if (tr > 0) {
      const s = Math.sqrt(tr + 1.0) * 2;
      w = 0.25 * s;
      x = (m[7] - m[5]) / s;
      y = (m[2] - m[6]) / s;
      z = (m[3] - m[1]) / s;
    } else if (m[0] > m[4] && m[0] > m[8]) {
      const s = Math.sqrt(1.0 + m[0] - m[4] - m[8]) * 2;
      w = (m[7] - m[5]) / s;
      x = 0.25 * s;
      y = (m[1] + m[3]) / s;
      z = (m[2] + m[6]) / s;
    } else if (m[4] > m[8]) {
      const s = Math.sqrt(1.0 + m[4] - m[0] - m[8]) * 2;
      w = (m[2] - m[6]) / s;
      x = (m[1] + m[3]) / s;
      y = 0.25 * s;
      z = (m[5] + m[7]) / s;
    } else {
      const s = Math.sqrt(1.0 + m[8] - m[0] - m[4]) * 2;
      w = (m[3] - m[1]) / s;
      x = (m[2] + m[6]) / s;
      y = (m[5] + m[7]) / s;
      z = 0.25 * s;
    }
    return qNorm([x, y, z, w]);
  };
  const mat3MulVec = (m, v) => [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2]
  ];

  // Build quaternion that aligns local basis (U, V, N) to camera basis (Right=+X, Down=+Y, Front=+Z)
  function buildFaceTargetQuat(U, V, N) {
    // M * U = (1,0,0), M * V = (0,1,0), M * N = (0,0,1) => rows of M are U, V, N!
    const m = [
      U[0], U[1], U[2],
      V[0], V[1], V[2],
      N[0], N[1], N[2]
    ];
    return mat3ToQuat(m);
  }

  // ==========================================
  // 1) TRUE 20-FACED 3D ICOSAHEDRON (W20)
  // ==========================================
  function createIcosahedron() {
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1,  phi,  0], [ 1,  phi,  0], [-1, -phi,  0], [ 1, -phi,  0],
      [ 0, -1,  phi], [ 0,  1,  phi], [ 0, -1, -phi], [ 0,  1, -phi],
      [ phi,  0, -1], [ phi,  0,  1], [-phi,  0, -1], [-phi,  0,  1]
    ].map(vNorm);

    const rawFaces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];

    // Standard balanced D20 numbering (opposite faces sum near 21)
    const faceNums = [20, 2, 12, 8, 14, 18, 4, 10, 16, 6, 1, 19, 9, 13, 7, 3, 17, 11, 5, 15];

    const faces = rawFaces.map((idx, fi) => {
      let [a, b, c] = idx;
      const va = rawVerts[a], vb = rawVerts[b], vc = rawVerts[c];
      const center = vScale(vAdd(vAdd(va, vb), vc), 1 / 3);
      let normal = vNorm(vCross(vSub(vb, va), vSub(vc, va)));
      // Ensure outward normal
      if (vDot(normal, center) < 0) {
        [b, c] = [c, b];
        normal = vScale(normal, -1);
      }
      const p0 = rawVerts[a], p1 = rawVerts[b], p2 = rawVerts[c];
      // Define upright 2D tangent frame (U = right, V = down in screen space so apex p0 points UP!)
      const upDir = vNorm(vSub(p0, center)); // points toward vertex a (top of triangle)
      const V = vScale(upDir, -1); // screen +Y is down
      const U = vNorm(vCross(V, normal)); // right-handed: U x V = normal
      return {
        verts: [a, b, c],
        center,
        normal,
        U,
        V,
        value: faceNums[fi],
        targetQuat: buildFaceTargetQuat(U, V, normal)
      };
    });

    const byValue = new Map(faces.map(f => [f.value, f]));
    return { verts: rawVerts, faces, byValue };
  }

  // ==========================================
  // 2) TRUE 6-FACED 3D CUBE (W6)
  // ==========================================
  function createCube() {
    const s = 0.64;
    const verts = [
      [-s, -s,  s], [ s, -s,  s], [ s,  s,  s], [-s,  s,  s], // Front (+Z)
      [-s, -s, -s], [ s, -s, -s], [ s,  s, -s], [-s,  s, -s]  // Back (-Z)
    ];
    const specs = [
      { value: 1, verts: [0, 1, 2, 3], N: [0, 0, 1],  U: [1, 0, 0],  V: [0, 1, 0] },
      { value: 6, verts: [5, 4, 7, 6], N: [0, 0, -1], U: [-1, 0, 0], V: [0, 1, 0] },
      { value: 2, verts: [4, 5, 1, 0], N: [0, -1, 0], U: [1, 0, 0],  V: [0, 0, 1] },
      { value: 5, verts: [3, 2, 6, 7], N: [0, 1, 0],  U: [1, 0, 0],  V: [0, 0, -1] },
      { value: 3, verts: [1, 5, 6, 2], N: [1, 0, 0],  U: [0, 0, -1], V: [0, 1, 0] },
      { value: 4, verts: [4, 0, 3, 7], N: [-1, 0, 0], U: [0, 0, 1],  V: [0, 1, 0] }
    ];
    const faces = specs.map(sp => ({
      ...sp,
      center: vScale(sp.N, s),
      normal: sp.N,
      targetQuat: buildFaceTargetQuat(sp.U, sp.V, sp.N)
    }));
    const byValue = new Map(faces.map(f => [f.value, f]));
    return { verts, faces, byValue, half: s };
  }

  // ==========================================
  // 3) TRUE THICK 3D GOLD COIN (36-SEGMENT CYLINDER)
  // ==========================================
  function createCoin() {
    const segs = 36;
    const r = 0.84;
    const hz = 0.105;
    const frontRing = [];
    const backRing = [];
    for (let i = 0; i < segs; i++) {
      const a = (Math.PI * 2 * i) / segs;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      frontRing.push([x, y, hz]);
      backRing.push([x, y, -hz]);
    }
    return {
      segs, r, hz, frontRing, backRing,
      headsTarget: buildFaceTargetQuat([1, 0, 0], [0, 1, 0], [0, 0, 1]),
      tailsTarget: buildFaceTargetQuat([-1, 0, 0], [0, 1, 0], [0, 0, -1])
    };
  }

  const ICO = createIcosahedron();
  const CUBE = createCube();
  const COIN = createCoin();

  const PIP_COORDS = {
    1: [[0, 0]],
    2: [[-0.5, -0.5], [0.5, 0.5]],
    3: [[-0.5, -0.5], [0, 0], [0.5, 0.5]],
    4: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
    5: [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]],
    6: [[-0.5, -0.52], [0.5, -0.52], [-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52]]
  };

  // --- Runtime State ---
  const st = {
    mode: 'd20', // 'd20' | 'd6' | 'coin'
    quat: ICO.byValue.get(20).targetQuat,
    idlePhase: 0,
    rolling: false,
    rollStart: 0,
    rollDuration: 1050,
    startQuat: [0, 0, 0, 1],
    targetQuat: [0, 0, 0, 1],
    spinAxis: [0.6, 0.8, 0.25],
    spinTurns: 4,
    driftX: 0,
    bounce1Done: false,
    bounce2Done: false,
    onBounce1: null,
    onBounce2: null,
    onRollDone: null,
    highlight: '', // '' | 'crit' | 'fail'
    rimHex: [212, 168, 83],
    // Interactive finger drag
    dragging: false,
    dragMoved: false,
    lastPtrX: 0,
    lastPtrY: 0,
    angVelX: 0,
    angVelY: 0,
    rafId: null,
    canvas: null
  };

  function hexToRgb(hex) {
    const clean = String(hex || '#d4a853').replace('#', '');
    if (clean.length !== 6) return [212, 168, 83];
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }

  function setRimColor(hex) {
    st.rimHex = hexToRgb(hex);
  }

  function setMode(mode, initialVal) {
    st.mode = mode;
    st.rolling = false;
    st.highlight = '';
    st.angVelX = 0;
    st.angVelY = 0;
    if (mode === 'd20') {
      const f = ICO.byValue.get(Number(initialVal) || 20) || ICO.byValue.get(20);
      st.quat = qMul(qFromAxisAngle([1, -0.6, 0], 0.16), f.targetQuat);
    } else if (mode === 'd6') {
      const f = CUBE.byValue.get(Number(initialVal) || 6) || CUBE.byValue.get(6);
      st.quat = qMul(qFromAxisAngle([1, -0.8, 0], 0.28), f.targetQuat);
    } else {
      const base = initialVal === 'Zahl' ? COIN.tailsTarget : COIN.headsTarget;
      st.quat = qMul(qFromAxisAngle([0.6, 1, 0], 0.26), base);
    }
  }

  function computeBounceHeight(p) {
    if (p < 0.48) return Math.sin((p / 0.48) * Math.PI) * 74;
    if (p < 0.78) return Math.sin(((p - 0.48) / 0.30) * Math.PI) * 28;
    return Math.sin(((p - 0.78) / 0.22) * Math.PI) * 9;
  }

  function startRoll({ mode, targetValue, duration = 1080, onBounce1, onBounce2, onDone }) {
    st.mode = mode;
    st.rolling = true;
    st.highlight = '';
    st.rollStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    st.rollDuration = duration;
    st.startQuat = [...st.quat];
    st.angVelX = 0;
    st.angVelY = 0;

    let faceTarget;
    if (mode === 'd20') {
      const f = ICO.byValue.get(targetValue) || ICO.byValue.get(20);
      // Slight natural 3D viewing tilt so you still see neighboring facets!
      faceTarget = qMul(qFromAxisAngle([0.4, -0.5, 0], 0.10), f.targetQuat);
    } else if (mode === 'd6') {
      const f = CUBE.byValue.get(targetValue) || CUBE.byValue.get(1);
      faceTarget = qMul(qFromAxisAngle([0.75, -0.65, 0], 0.24), f.targetQuat);
    } else {
      const base = targetValue === 'Zahl' ? COIN.tailsTarget : COIN.headsTarget;
      faceTarget = qMul(qFromAxisAngle([0.3, 0.8, 0], 0.18), base);
    }
    st.targetQuat = faceTarget;
    st.spinAxis = mode === 'coin'
      ? vNorm([0.95, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.15])
      : vNorm([(Math.random() - 0.5) * 2 || 0.7, (Math.random() - 0.5) * 2 || 0.9, (Math.random() - 0.5) * 1.2]);
    st.spinTurns = mode === 'coin' ? 3 : (2 + Math.floor(Math.random() * 2));
    st.driftX = (Math.random() - 0.5) * 44;
    st.bounce1Done = false;
    st.bounce2Done = false;
    st.onBounce1 = onBounce1 || null;
    st.onBounce2 = onBounce2 || null;
    st.onRollDone = onDone || null;
  }

  function setHighlight(type) {
    st.highlight = type || '';
  }

  // --- Perspective Projection ---
  function project(v, cx, cy, scale, camDist = 3.9) {
    const z = camDist - v[2];
    const f = (camDist * scale) / Math.max(0.6, z);
    return [cx + v[0] * f, cy + v[1] * f, v[2], f / scale];
  }

  // Blinn-Phong + Rim Light shading
  function shadeFace(normal, baseRgb, rimRgb, specPower = 26, specStrength = 0.65) {
    const L1 = vNorm([-0.48, -0.62, 0.76]); // Top-left warm key light
    const L2 = vNorm([0.75, 0.45, 0.35]);   // Lower-right Mana rim light
    const V = [0, 0, 1];

    const diff1 = Math.max(0, vDot(normal, L1));
    const diff2 = Math.max(0, vDot(normal, L2));
    const H1 = vNorm(vAdd(L1, V));
    const spec = Math.pow(Math.max(0, vDot(normal, H1)), specPower) * specStrength;

    const ambient = 0.24;
    const r = Math.min(255, Math.round(baseRgb[0] * (ambient + diff1 * 0.85) + rimRgb[0] * diff2 * 0.42 + 255 * spec));
    const g = Math.min(255, Math.round(baseRgb[1] * (ambient + diff1 * 0.85) + rimRgb[1] * diff2 * 0.42 + 245 * spec));
    const b = Math.min(255, Math.round(baseRgb[2] * (ambient + diff1 * 0.85) + rimRgb[2] * diff2 * 0.42 + 215 * spec));
    return { css: `rgb(${r},${g},${b})`, diff: diff1, spec };
  }

  // Draw crisp 3D-oriented text/symbol on a face using affine basis projection!
  function drawFaceCanvasTransform(ctx, mat, center3, U3, V3, cx, cy, scale, drawFn) {
    const cR = mat3MulVec(mat, center3);
    const uR = mat3MulVec(mat, vAdd(center3, vScale(U3, 0.45)));
    const vR = mat3MulVec(mat, vAdd(center3, vScale(V3, 0.45)));

    const pc = project(cR, cx, cy, scale);
    const pu = project(uR, cx, cy, scale);
    const pv = project(vR, cx, cy, scale);

    // Map local unit square [-1..1] -> projected 2D triangle tangent basis
    const ux = (pu[0] - pc[0]) / 0.45;
    const uy = (pu[1] - pc[1]) / 0.45;
    const vx = (pv[0] - pc[0]) / 0.45;
    const vy = (pv[1] - pc[1]) / 0.45;

    ctx.save();
    ctx.transform(ux, uy, vx, vy, pc[0], pc[1]);
    drawFn(ctx);
    ctx.restore();
  }

  // --- Draw Shadow ---
  function drawGroundShadow(ctx, cx, cy, liftY, baseRadius) {
    const s = Math.max(0.45, 1 - liftY / 135);
    const alpha = Math.max(0.18, 0.68 - liftY / 145);
    const rx = baseRadius * s;
    const ry = baseRadius * 0.25 * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
    g.addColorStop(0.6, `rgba(0, 0, 0, ${alpha * 0.42})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- Render 3D W20 Icosahedron ---
  function renderIcosahedron(ctx, mat, cx, cy, scale) {
    const rotVerts = ICO.verts.map(v => mat3MulVec(mat, v));
    const projVerts = rotVerts.map(v => project(v, cx, cy, scale));

    const baseRgb = st.highlight === 'crit'
      ? [64, 52, 24]
      : st.highlight === 'fail'
        ? [58, 22, 26]
        : [34, 39, 54];
    const edgeCol = st.highlight === 'crit'
      ? '#fde047'
      : st.highlight === 'fail'
        ? '#f87171'
        : '#d4a853';

    const visible = [];
    for (const face of ICO.faces) {
      const nR = mat3MulVec(mat, face.normal);
      const cR = mat3MulVec(mat, face.center);
      // Perspective back-face test against camera at (0, 0, 3.9)
      const viewVec = vNorm([-cR[0], -cR[1], 3.9 - cR[2]]);
      if (vDot(nR, viewVec) <= 0.01) continue;
      visible.push({ face, nR, z: cR[2] });
    }
    visible.sort((a, b) => a.z - b.z);

    for (const { face, nR } of visible) {
      const p0 = projVerts[face.verts[0]];
      const p1 = projVerts[face.verts[1]];
      const p2 = projVerts[face.verts[2]];

      const sh = shadeFace(nR, baseRgb, st.rimHex, 30, 0.58);

      // Triangle fill
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.closePath();
      ctx.fillStyle = sh.css;
      ctx.fill();

      // Subtle beveled gold edge
      ctx.strokeStyle = edgeCol;
      ctx.globalAlpha = 0.42 + sh.diff * 0.45;
      ctx.lineWidth = 1.65;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Inner facet highlight bevel
      const midX = (p0[0] + p1[0] + p2[0]) / 3;
      const midY = (p0[1] + p1[1] + p2[1]) / 3;
      ctx.beginPath();
      ctx.moveTo(midX + (p0[0] - midX) * 0.86, midY + (p0[1] - midY) * 0.86);
      ctx.lineTo(midX + (p1[0] - midX) * 0.86, midY + (p1[1] - midY) * 0.86);
      ctx.lineTo(midX + (p2[0] - midX) * 0.86, midY + (p2[1] - midY) * 0.86);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Real 3D-tilted face number (1..20)
      drawFaceCanvasTransform(ctx, mat, face.center, face.U, face.V, cx, cy, scale, (c) => {
        const is20 = face.value === 20;
        const is1 = face.value === 1;
        c.font = `800 0.36px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        // Engraved shadow
        c.fillStyle = 'rgba(0, 0, 0, 0.72)';
        c.fillText(String(face.value), 0.014, 0.055);
        // Gold / Crit / Fail ink
        c.fillStyle = is20 ? '#fef08a' : is1 ? '#fca5a5' : '#f3d48c';
        c.globalAlpha = Math.min(1, 0.48 + nR[2] * 0.6);
        c.fillText(String(face.value), 0, 0.04);
        // Orientation dot under 6 and 9
        if (face.value === 6 || face.value === 9) {
          c.beginPath();
          c.arc(0, 0.23, 0.028, 0, Math.PI * 2);
          c.fill();
        }
      });
    }
  }

  // --- Render 3D W6 Cube ---
  function renderCube(ctx, mat, cx, cy, scale) {
    const rotVerts = CUBE.verts.map(v => mat3MulVec(mat, v));
    const projVerts = rotVerts.map(v => project(v, cx, cy, scale));

    const visible = [];
    for (const face of CUBE.faces) {
      const nR = mat3MulVec(mat, face.normal);
      const cR = mat3MulVec(mat, face.center);
      const viewVec = vNorm([-cR[0], -cR[1], 3.9 - cR[2]]);
      if (vDot(nR, viewVec) <= 0.01) continue;
      visible.push({ face, nR, z: cR[2] });
    }
    visible.sort((a, b) => a.z - b.z);

    for (const { face, nR } of visible) {
      const pts = face.verts.map(i => projVerts[i]);
      const sh = shadeFace(nR, [32, 36, 48], st.rimHex, 34, 0.62);

      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = sh.css;
      ctx.fill();

      // Gold metallic bevel border
      ctx.strokeStyle = st.highlight === 'crit' ? '#fde047' : '#d4a853';
      ctx.globalAlpha = 0.55 + sh.diff * 0.4;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 3D-projected recessed gold pips
      drawFaceCanvasTransform(ctx, mat, face.center, face.U, face.V, cx, cy, scale, (c) => {
        const s = CUBE.half;
        // Inner face recess frame
        c.strokeStyle = 'rgba(255,255,255,0.08)';
        c.lineWidth = 0.03;
        c.strokeRect(-s * 0.84, -s * 0.84, s * 1.68, s * 1.68);

        const coords = PIP_COORDS[face.value] || [];
        for (const [px, py] of coords) {
          const x = px * s * 1.15;
          const y = py * s * 1.15;
          const r = 0.125;
          // Recessed dark socket
          c.fillStyle = 'rgba(0, 0, 0, 0.65)';
          c.beginPath();
          c.arc(x + 0.012, y + 0.018, r * 1.12, 0, Math.PI * 2);
          c.fill();
          // Glowing gold pip
          const pg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
          pg.addColorStop(0, '#fef9c3');
          pg.addColorStop(0.55, '#e2b55a');
          pg.addColorStop(1, '#8c631c');
          c.fillStyle = pg;
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      });
    }
  }

  // --- Render 3D Thick Gold Coin ---
  function renderCoin(ctx, mat, cx, cy, scale) {
    const fRot = COIN.frontRing.map(v => mat3MulVec(mat, v));
    const bRot = COIN.backRing.map(v => mat3MulVec(mat, v));
    const fProj = fRot.map(v => project(v, cx, cy, scale));
    const bProj = bRot.map(v => project(v, cx, cy, scale));

    const fNorm = mat3MulVec(mat, [0, 0, 1]);
    const bNorm = mat3MulVec(mat, [0, 0, -1]);
    const fCenter = mat3MulVec(mat, [0, 0, COIN.hz]);
    const bCenter = mat3MulVec(mat, [0, 0, -COIN.hz]);
    const showFront = vDot(fNorm, vNorm([-fCenter[0], -fCenter[1], 3.9 - fCenter[2]])) >= 0;

    // 1) Draw milled 3D cylindrical rim quads
    const quads = [];
    for (let i = 0; i < COIN.segs; i++) {
      const ni = (i + 1) % COIN.segs;
      const midZ = (fRot[i][2] + fRot[ni][2] + bRot[i][2] + bRot[ni][2]) * 0.25;
      const edgeN = vNorm([
        (fRot[i][0] + fRot[ni][0]) * 0.5,
        (fRot[i][1] + fRot[ni][1]) * 0.5,
        (fRot[i][2] + fRot[ni][2]) * 0.5
      ]);
      quads.push({ i, ni, midZ, edgeN });
    }
    quads.sort((a, b) => a.midZ - b.midZ);

    for (const q of quads) {
      const sh = shadeFace(q.edgeN, q.i % 2 === 0 ? [178, 136, 56] : [132, 98, 36], st.rimHex, 42, 0.75);
      ctx.beginPath();
      ctx.moveTo(fProj[q.i][0], fProj[q.i][1]);
      ctx.lineTo(fProj[q.ni][0], fProj[q.ni][1]);
      ctx.lineTo(bProj[q.ni][0], bProj[q.ni][1]);
      ctx.lineTo(bProj[q.i][0], bProj[q.i][1]);
      ctx.closePath();
      ctx.fillStyle = sh.css;
      ctx.fill();
    }

    // 2) Draw visible face disc
    const ringProj = showFront ? fProj : bProj;
    const faceN = showFront ? fNorm : bNorm;
    const baseRgb = showFront ? [72, 58, 28] : [42, 48, 66];
    const sh = shadeFace(faceN, baseRgb, st.rimHex, 28, 0.65);

    ctx.beginPath();
    ringProj.forEach((p, idx) => idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.closePath();
    ctx.fillStyle = sh.css;
    ctx.fill();
    ctx.strokeStyle = '#f0cf85';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 3) Embossed 3D artwork on coin face
    const c3 = showFront ? [0, 0, COIN.hz] : [0, 0, -COIN.hz];
    const U3 = showFront ? [1, 0, 0] : [-1, 0, 0];
    const V3 = [0, 1, 0];
    drawFaceCanvasTransform(ctx, mat, c3, U3, V3, cx, cy, scale, (c) => {
      c.strokeStyle = 'rgba(240, 207, 133, 0.65)';
      c.lineWidth = 0.035;
      c.beginPath();
      c.arc(0, 0, 0.70, 0, Math.PI * 2);
      c.stroke();

      if (showFront) {
        // KOPF: DeckForge Hex Crest
        c.strokeStyle = '#fef08a';
        c.lineWidth = 0.055;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k - Math.PI / 2;
          const x = Math.cos(a) * 0.34;
          const y = Math.sin(a) * 0.34 - 0.06;
          if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath();
        c.stroke();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(0, -0.06, 0.11, 0, Math.PI * 2);
        c.fill();
        c.font = '800 0.16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('KOPF', 0, 0.44);
      } else {
        // ZAHL: Arcane Compass Star
        c.strokeStyle = '#e2e8f0';
        c.lineWidth = 0.05;
        c.beginPath();
        c.arc(0, -0.06, 0.30, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(0, -0.34); c.lineTo(0, 0.22);
        c.moveTo(-0.28, -0.06); c.lineTo(0.28, -0.06);
        c.stroke();
        c.fillStyle = '#e2e8f0';
        c.font = '800 0.16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('ZAHL', 0, 0.44);
      }
    });
  }

  // --- Main Render Frame ---
  function renderFrame(now) {
    const canvas = st.canvas;
    if (!canvas) { st.rafId = null; return; }
    const ctx = canvas.getContext('2d');
    if (!ctx) { st.rafId = null; return; }

    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 280, height: 240 };
    const w = Math.max(200, Math.round(rect.width || 280));
    const h = Math.max(200, Math.round(rect.height || 240));
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    let liftY = 0;
    let tx = 0;
    let renderQuat = st.quat;

    if (st.rolling) {
      const ts = now || Date.now();
      const p = Math.min(1, (ts - st.rollStart) / st.rollDuration);
      const ease = 1 - Math.pow(1 - p, 3);
      liftY = computeBounceHeight(p);
      tx = Math.sin(p * Math.PI) * st.driftX;

      if (!st.bounce1Done && p >= 0.48) { st.bounce1Done = true; if (st.onBounce1) st.onBounce1(); }
      if (!st.bounce2Done && p >= 0.78) { st.bounce2Done = true; if (st.onBounce2) st.onBounce2(); }

      // Smoothly slerp base orientation AND overlay multi-turn spin that decays cleanly to 0 at p=1!
      const baseQ = qSlerp(st.startQuat, st.targetQuat, ease);
      const spinRemain = (1 - ease) * st.spinTurns * Math.PI * 2;
      const spinQ = qFromAxisAngle(st.spinAxis, spinRemain);
      renderQuat = qNorm(qMul(spinQ, baseQ));
      st.quat = renderQuat;

      if (p >= 1) {
        st.rolling = false;
        st.quat = st.targetQuat;
        renderQuat = st.targetQuat;
        const cb = st.onRollDone;
        st.onRollDone = null;
        if (cb) cb();
      }
    } else if (!st.dragging) {
      // Gentle inertia decay after manual finger spin + subtle levitation breathing
      if (Math.abs(st.angVelX) > 0.0008 || Math.abs(st.angVelY) > 0.0008) {
        const qx = qFromAxisAngle([1, 0, 0], st.angVelY);
        const qy = qFromAxisAngle([0, 1, 0], st.angVelX);
        st.quat = qNorm(qMul(qy, qMul(qx, st.quat)));
        st.angVelX *= 0.93;
        st.angVelY *= 0.93;
      }
      st.idlePhase += 0.014;
      liftY = Math.sin(st.idlePhase) * 2.5;
      const breath = qFromAxisAngle([0.2, 1, 0], Math.sin(st.idlePhase * 0.55) * 0.025);
      renderQuat = qNorm(qMul(breath, st.quat));
    }

    const mat = qToMat3(renderQuat);
    const scale = Math.min(w, h) * 0.34;
    const cx = w * 0.5 + tx;
    const baseCy = h * 0.46;
    const cy = baseCy - liftY;

    // Ground shadow directly beneath the 3D solid
    drawGroundShadow(ctx, cx, baseCy + scale * 1.15, liftY, scale * 0.96);

    // Subtle Crit / Fail aura halo behind the 3D solid
    if (st.highlight && !st.rolling) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, scale * 0.2, cx, cy, scale * 1.45);
      g.addColorStop(0, st.highlight === 'crit' ? 'rgba(253, 224, 71, 0.34)' : 'rgba(239, 68, 68, 0.34)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drawScale = scale * (1 + liftY / 380);
    if (st.mode === 'd20') renderIcosahedron(ctx, mat, cx, cy, drawScale);
    else if (st.mode === 'd6') renderCube(ctx, mat, cx, cy, drawScale);
    else renderCoin(ctx, mat, cx, cy, drawScale);

    st.rafId = requestAnimationFrame(renderFrame);
  }

  function attach(canvas, onTapRoll) {
    if (!canvas) return;
    st.canvas = canvas;
    if (!canvas._dfDiceBound) {
      canvas._dfDiceBound = true;
      canvas.addEventListener('pointerdown', (e) => {
        if (st.rolling) return;
        st.dragging = true;
        st.dragMoved = false;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        st.angVelX = 0;
        st.angVelY = 0;
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!st.dragging || st.rolling) return;
        const dx = e.clientX - st.lastPtrX;
        const dy = e.clientY - st.lastPtrY;
        if (Math.hypot(dx, dy) > 3) st.dragMoved = true;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        const rx = dy * 0.013;
        const ry = dx * 0.013;
        const qx = qFromAxisAngle([1, 0, 0], rx);
        const qy = qFromAxisAngle([0, 1, 0], ry);
        st.quat = qNorm(qMul(qy, qMul(qx, st.quat)));
        st.angVelX = ry;
        st.angVelY = rx;
      });
      const endDrag = () => {
        if (!st.dragging) return;
        const wasTap = !st.dragMoved;
        st.dragging = false;
        if (wasTap && typeof onTapRoll === 'function') onTapRoll();
      };
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);
    }
    if (!st.rafId) {
      st.rafId = requestAnimationFrame(renderFrame);
    }
  }

  function detach() {
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = null;
    }
    st.canvas = null;
    st.rolling = false;
  }

  return {
    attach,
    detach,
    setMode,
    setRimColor,
    setHighlight,
    startRoll,
    computeBounceHeight,
    isRolling: () => st.rolling
  };
})();
