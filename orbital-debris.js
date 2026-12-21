// Space Autonomy Lab — "Crowded Orbit" explainer (orbital-debris.html)
// Orbit view, impact calculator, charts and the toy cascade model.
document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cssVar = (node, name) => getComputedStyle(node).getPropertyValue(name).trim();
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const el = (parent, tag, attrs, text) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    if (text != null) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const rng = (seed) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };

  /* ---------- Orbit view: cross-section of low Earth orbit ---------- */
  const orbit = document.getElementById('odOrbit');
  if (orbit) {
    const ctx = orbit.getContext('2d');
    const rand = rng(7);
    const objs = [];
    const altitude = (kind) => {
      const u = rand();
      if (kind === 0) return u < 0.72 ? 470 + rand() * 110 : (u < 0.86 ? 1190 + rand() * 30 : 500 + rand() * 400); // working: big constellations low, one near 1,200 km
      if (kind === 1) { const g = (rand() + rand() + rand()) / 3; return u < 0.6 ? 700 + g * 300 : 380 + rand() * 1300; } // tracked debris: peak near 800 km
      return 350 + rand() * 1500;                                                                                       // untracked specks
    };
    for (let i = 0; i < 300; i++) objs.push({ k: 0, a: altitude(0), th: rand(), d: 1 });
    for (let i = 0; i < 800; i++) objs.push({ k: 1, a: altitude(1), th: rand(), d: rand() < 0.9 ? 1 : -1 });
    for (let i = 0; i < 2600; i++) objs.push({ k: 2, a: altitude(2), th: rand(), d: rand() < 0.85 ? 1 : -1 });
    let col = {};
    const readColours = () => {
      col = { live: cssVar(orbit, '--od-live'), debris: cssVar(orbit, '--od-debris'), speck: cssVar(orbit, '--od-speck'),
              line: cssVar(orbit, '--od-line'), label: cssVar(orbit, '--od-label'), earth: cssVar(orbit, '--od-earth') };
    };
    let T = 0;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = orbit.clientWidth, h = orbit.clientHeight;
      if (orbit.width !== Math.round(w * dpr) || orbit.height !== Math.round(h * dpr)) { orbit.width = Math.round(w * dpr); orbit.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const Re = 6371, s = (h * 0.80) / 2100, R = Re * s, cx = w / 2, cy = h * 0.86 + R; // Earth's limb sits near the bottom
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = col.earth; ctx.fill();
      ctx.strokeStyle = col.label; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '13px ' + (cssVar(orbit, '--il-font-sans') || 'sans-serif'); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      [500, 1000, 2000].forEach((a) => {
        ctx.beginPath(); ctx.arc(cx, cy, R + a * s, 0, Math.PI * 2);
        ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col.label; ctx.fillText(a.toLocaleString('en-US') + ' km', cx, cy - R - a * s - 10);
      });
      ctx.fillStyle = col.label; ctx.fillText('Earth', cx, cy - R + 18);
      const half = Math.asin(Math.min(1, (w / 2 + 20) / (R + 350 * s))) + 0.05, win = 2 * half;
      objs.forEach((o) => {
        const rr = R + o.a * s;
        let ang = o.th * win + o.d * T * Math.pow((Re + 400) / (Re + o.a), 1.5);
        ang = ((ang % win) + win) % win - half;
        const x = cx + rr * Math.sin(ang), y = cy - rr * Math.cos(ang);
        if (o.k === 2) { ctx.fillStyle = col.speck; ctx.globalAlpha = 0.6; ctx.fillRect(x, y, 1.3, 1.3); ctx.globalAlpha = 1; }
        else { ctx.fillStyle = o.k === 0 ? col.live : col.debris; ctx.beginPath(); ctx.arc(x, y, o.k === 0 ? 2.2 : 1.9, 0, Math.PI * 2); ctx.fill(); }
      });
    };
    const tick = () => { T += 0.0006; draw(); if (!reduceMotion) requestAnimationFrame(tick); };
    readColours();
    if (reduceMotion) draw(); else requestAnimationFrame(tick);
    window.addEventListener('resize', () => { readColours(); draw(); });
    // Brand colours arrive with the campus stylesheet; read them again once everything has loaded.
    window.addEventListener('load', () => { readColours(); draw(); });
  }

  /* ---------- Impact calculator ---------- */
  const size = document.getElementById('odSize'), speed = document.getElementById('odSpeed');
  if (size && speed) {
    const impact = () => {
      const dmm = Math.pow(10, size.value / 50), v = +speed.value;      // 1 mm to 100 mm on a log scale
      const r = dmm / 2000, m = 2700 * 4 / 3 * Math.PI * r * r * r, E = 0.5 * m * Math.pow(v * 1000, 2);
      document.getElementById('odSizeOut').textContent = dmm < 10 ? dmm.toFixed(1) + ' mm' : (dmm / 10).toFixed(1) + ' cm';
      document.getElementById('odSpeedOut').textContent = v + ' km/s';
      document.getElementById('odEnergy').textContent = E < 1000 ? Math.round(E) + ' J' : E < 1e6 ? (E / 1000).toFixed(E < 1e4 ? 1 : 0) + ' kJ' : (E / 1e6).toFixed(E < 1e7 ? 1 : 0) + ' MJ';
      const car = Math.sqrt(2 * E / 1500) * 3.6, tnt = E / 4.184e6;
      let text;
      if (E < 700) text = 'a pistol bullet, give or take. Enough to pit a window or cut a cable.';
      else if (car < 130) text = 'a family car at ' + Math.round(car) + ' km/h, delivered to a spot smaller than a coin.';
      else if (tnt < 1) text = Math.round(tnt * 1000) + ' grams of TNT going off against the hull.';
      else text = tnt.toFixed(tnt < 10 ? 1 : 0) + ' kg of TNT. A satellite does not survive this; it becomes thousands of new fragments.';
      document.getElementById('odEquiv').textContent = text;
    };
    size.addEventListener('input', impact); speed.addEventListener('input', impact);
    impact();
  }

  /* ---------- Starlink avoidance manoeuvres ---------- */
  const dodge = document.getElementById('odDodge');
  if (dodge) {
    const data = [['Jun–Nov 2024', 50666], ['Dec 2024–May 2025', 144404], ['Jun–Nov 2025', 148696], ['Dec 2025–May 2026', 207152]];
    const x0 = 78, bw = 135, gap = 22, base = 250, max = 220000, H = 200;
    [0, 100000, 200000].forEach((v) => {
      const y = base - v / max * H;
      el(dodge, 'line', { x1: x0 - 8, x2: 700, y1: y, y2: y, stroke: 'var(--od-rule)', 'stroke-width': 1 });
      el(dodge, 'text', { x: x0 - 14, y: y + 4, 'text-anchor': 'end' }, fmt(v));
    });
    data.forEach((d, i) => {
      const x = x0 + i * (bw + gap), h = d[1] / max * H;
      el(dodge, 'rect', { x, y: base - h, width: bw, height: h, fill: i === 3 ? 'var(--od-debris)' : 'var(--od-ink)' });
      el(dodge, 'text', { x: x + bw / 2, y: base - h - 8, 'text-anchor': 'middle', class: 'od-lbl', style: 'font-size:16px' }, fmt(d[1]));
      el(dodge, 'text', { x: x + bw / 2, y: base + 20, 'text-anchor': 'middle' }, d[0]);
    });
  }

  /* ---------- ESA health index ---------- */
  const health = document.getElementById('odHealth');
  if (health) {
    [['Tolerable limit', '1', 1, 'var(--od-live)'], ['2025 report', '≈4', 4, 'var(--od-ink)'], ['2026 report', '≈50', 50, 'var(--od-debris)']].forEach((r, i) => {
      const y = 18 + i * 44, w = Math.max(4, r[2] / 50 * 520);
      el(health, 'text', { x: 0, y: y + 18, class: 'od-lbl' }, r[0]);
      el(health, 'rect', { x: 140, y, width: w, height: 26, fill: r[3] });
      el(health, 'text', { x: 140 + w + 10, y: y + 20, class: 'od-lbl', style: 'font-size:18px' }, r[1]);
    });
  }

  /* ---------- Toy cascade model ---------- */
  const mL = document.getElementById('odLaunch'), mC = document.getElementById('odComply'), mR = document.getElementById('odRemove'), sim = document.getElementById('odSim');
  if (sim && mL && mC && mR) {
    let anim = null;
    const run = () => {
      const L = +mL.value, c = +mC.value / 100, rem = +mR.value, dt = 0.25, k = 1.5e-10, rows = [];
      let A = 11000, D = 9000, F = 20000, coll = 0;
      for (let i = 0; i <= 400; i++) {
        if (i % 4 === 0) rows.push({ t: i / 4, A, D, F });
        const retire = A / 5, C = k * (D + 0.1 * A) * (A + D + F), pulled = Math.min(rem, D / dt);
        coll += C * dt;
        A += (L - retire) * dt;
        D += ((1 - c) * retire - D / 120 - pulled - C) * dt;
        F += (1500 * C + 500 * (D / 9000) - F / 60) * dt;
        if (D < 0) D = 0;
        if (A < 0) A = 0;
      }
      return { rows, coll };
    };
    const draw = (upto) => {
      const res = run(), rows = res.rows, n = upto == null ? 100 : upto;
      while (sim.firstChild) sim.removeChild(sim.firstChild);
      const x0 = 70, x1 = 700, y0 = 290, y1 = 24;
      let max = 0; rows.forEach((r) => { max = Math.max(max, r.A, r.D, r.F); });
      const raw = max / 4, p10 = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
      const step = (raw / p10 > 5 ? 10 : raw / p10 > 2 ? 5 : raw / p10 > 1 ? 2 : 1) * p10;
      max = Math.ceil(max / step) * step;
      const X = (t) => x0 + (x1 - x0) * t / 100, Y = (v) => y0 - (y0 - y1) * v / max;
      for (let v = 0; v <= max + 1; v += step) {
        el(sim, 'line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: 'var(--od-rule)', 'stroke-width': 1 });
        el(sim, 'text', { x: x0 - 8, y: Y(v) + 4, 'text-anchor': 'end' }, fmt(v));
      }
      [0, 25, 50, 75, 100].forEach((t) => el(sim, 'text', { x: X(t), y: y0 + 20, 'text-anchor': t === 100 ? 'end' : t === 0 ? 'start' : 'middle' }, t === 0 ? 'today' : '+' + t + ' yr'));
      [['F', 'var(--od-debris)'], ['D', 'var(--od-ink)'], ['A', 'var(--od-live)']].forEach((s) => {
        let d = '', last = rows[0];
        rows.forEach((r) => { if (r.t <= n) { d += (d ? 'L' : 'M') + X(r.t).toFixed(1) + ' ' + Y(r[s[0]]).toFixed(1); last = r; } });
        el(sim, 'path', { d, fill: 'none', stroke: s[1], 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
        el(sim, 'circle', { cx: X(last.t), cy: Y(last[s[0]]), r: 4.5, fill: s[1] });
      });
      [['var(--od-debris)', 'fragments', 0], ['var(--od-ink)', 'dead satellites, rocket bodies', 120], ['var(--od-live)', 'working satellites', 390]].forEach((s) => {
        el(sim, 'rect', { x: x0 + 10 + s[2], y: 4, width: 14, height: 5, fill: s[0] });
        el(sim, 'text', { x: x0 + 30 + s[2], y: 12, class: 'od-lbl' }, s[1]);
      });
      const end = rows[100];
      document.getElementById('odSimOut').textContent = upto != null && upto < 100 ? 'Year ' + upto + '…'
        : (end.F > 2e6 ? 'Runaway. ' : '') + 'After 100 years: about ' + fmt(end.F / 1000) + ' thousand fragments (20 thousand today) and ' + fmt(res.coll) + ' major collisions along the way.';
    };
    const update = () => {
      document.getElementById('odLaunchOut').textContent = fmt(+mL.value);
      document.getElementById('odComplyOut').textContent = mC.value + '%';
      document.getElementById('odRemoveOut').textContent = mR.value;
      if (anim) { cancelAnimationFrame(anim); anim = null; }
      draw();
    };
    [mL, mC, mR].forEach((i) => i.addEventListener('input', update));
    document.getElementById('odPlay').addEventListener('click', () => {
      if (anim) cancelAnimationFrame(anim);
      if (reduceMotion) { draw(); return; }
      let start = null;
      const frame = (ts) => {
        if (start == null) start = ts;
        const year = Math.min(100, Math.floor((ts - start) / 9000 * 100));
        draw(year);
        if (year < 100) anim = requestAnimationFrame(frame); else { anim = null; draw(); }
      };
      anim = requestAnimationFrame(frame);
    });
    document.getElementById('odReset').addEventListener('click', () => { mL.value = 4000; mC.value = 90; mR.value = 0; update(); });
    update();
  }

  /* ---------- One year in dots ---------- */
  const dots = () => {
    document.querySelectorAll('canvas.od-dots').forEach((c) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, n = +c.dataset.n, g = c.getContext('2d');
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const cell = Math.sqrt(w * h / 4000), cols = Math.max(1, Math.floor(w / cell));
      g.fillStyle = cssVar(c, c.dataset.colour);
      for (let i = 0; i < n; i++) g.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, Math.max(1, cell * 0.62), Math.max(1, cell * 0.62));
      if (n === 0) { g.strokeStyle = cssVar(c, '--od-rule'); g.setLineDash([4, 5]); g.strokeRect(0.5, 0.5, w - 1, h - 1); }
    });
  };
  dots();
  window.addEventListener('resize', dots);
  window.addEventListener('load', dots);
});
