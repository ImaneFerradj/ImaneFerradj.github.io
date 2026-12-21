/* Two drawings to play with, one per page. Illustrative only.
     canvas[data-touch]   a soft or stiff tool pressed on a curved, compliant surface
     canvas[data-breath]  a soft form that breathes at the visitor's rhythm */
(function () {
  var TAU = Math.PI * 2, still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }

  // Runs draw(t, dt) while the canvas is on screen; with reduced motion, only after an action.
  function run(cv, draw) {
    var g = cv.getContext("2d"), v = { g: g, W: 0, H: 0, on: false, busy: false }, last = 0;
    function frame(now) {
      var dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (v.W) draw(v, now / 1000, dt);
      if (v.on && (!still || v.until > now)) requestAnimationFrame(frame); else v.busy = false;
    }
    v.wake = function () { v.until = performance.now() + 900; if (!v.busy && v.on) { v.busy = true; last = performance.now(); requestAnimationFrame(frame); } };
    function size() {
      var r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.75);
      v.W = r.width; v.H = r.height; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); g.setTransform(d, 0, 0, d, 0, 0);
      if (v.W) draw(v, performance.now() / 1000, 0);
      v.wake();
    }
    if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else addEventListener("resize", size);
    new IntersectionObserver(function (e) { v.on = e[e.length - 1].isIntersecting; if (v.on) v.wake(); }).observe(cv);
    size();
    return v;
  }

  function bell(d, s) { return Math.exp(-d * d / (s * s)); }

  // A generic face made of a few smooth bumps: half-width, and height at (x, y). Nobody's face.
  function half(y) { var up = y > .15, t = Math.abs((y - .15) / (up ? 1.0 : 1.24)); return t >= 1 ? 0 : .8 * Math.pow(1 - Math.pow(t, up ? 2.3 : 2.15), up ? .5 : .62); }
  // a generic face, made of a few smooth bumps
  function face(x, y) {
    var w = half(y) || 1e-3, q = clamp(x / w, -1, 1), ax = Math.abs(x);
var z = .66 * Math.pow(Math.max(0, 1 - q * q), .5) * Math.pow(w / .8, .75);
    // nose, eyes, brow, cheekbones, lips, chin
    var ridge = y > .3 ? bell(y - .3, .12) * .42 : y > -.2 ? mix(1, .42, (y + .2) / .5) : bell(y + .2, .05);
    z += .25 * ridge * bell(x, .07 + .05 * bell(y + .17, .1)) + .07 * bell(ax - .1, .045) * bell(y + .19, .05);
    z += -.17 * bell(ax - .28, .15) * bell(y - .21, .1) + .1 * bell(ax - .28, .095) * bell(y - .19, .05);
    z += .06 * bell(ax - .27, .19) * bell(y - .38, .055) + .055 * bell(ax - .43, .16) * bell(y + .06, .15) - .035 * bell(ax - .4, .13) * bell(y + .42, .16);
    z += .12 * bell(x, .16) * bell(y + .43, .036) + .13 * bell(x, .145) * bell(y + .545, .046) - .06 * bell(x, .2) * bell(y + .485, .016);
    z += -.05 * bell(x, .2) * bell(y + .665, .05) + .1 * bell(x, .16) * bell(y + .85, .1);
    return z;
  }

  // ------------------------------------------------------------------ touch
  document.querySelectorAll("[data-touch]").forEach(function (tc) {
    var ROWS = 92, COLS = 132, yaw = -.44, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(-.3), cp = Math.cos(-.3);
    function lift(x, y, z) { return y * cp - (z * cy - x * sy - .3) * sp; } // height on screen, seen from slightly below
    function normal(x, y) { var e = .008, a = (face(x - e, y) - face(x + e, y)) / (2 * e), b = (face(x, y - e) - face(x, y + e)) / (2 * e), l = Math.hypot(a, b, 1); return [a / l, b / l, 1 / l]; }
    var G = new Float32Array(ROWS * COLS * 4), Ink = new Float32Array(ROWS * COLS), i, j;
    for (i = 0; i < ROWS; i++) {
      var y = mix(-1.07, 1.13, i / (ROWS - 1)), w = half(y);
      for (j = 0; j < COLS; j++) {
        var x = w * Math.sin((j / (COLS - 1) - .5) * Math.PI) * .999, n = normal(x, y), k = (i * COLS + j) * 4;
        G[k] = x; G[k + 1] = y; G[k + 2] = face(x, y); G[k + 3] = (-n[0] * sy + n[2] * cy) * cp + n[1] * sp;
        var lit = clamp(n[0] * .62 + n[1] * .56 + n[2] * .55, 0, 1); Ink[i * COLS + j] = Math.pow(1 - lit, 1.15); // how much it faces the viewer
      }
    }
    var stiff = document.querySelector('[name="stiff"]') || { value: 12 }, force = document.querySelector('[name="force"]') || { value: 70 };
    var outA = document.querySelector("[data-area]"), outP = document.querySelector("[data-pressure]");
    var at = { x: .3, y: -.14 }, goal = null, a = .2, p0 = .4, P = new Float32Array(COLS * 3);
    // Hertz contact of a round tool on skin. E* combines both; same force for every tool.
    var SKIN = 100, RIGID = SKIN;
    function eff() { var E = 10 * Math.pow(10000, stiff.value / 100); return 1 / (1 / E + 1 / SKIN); }
    function readout() {
      var r = Math.pow(RIGID / eff(), 2 / 3);
      outA.textContent = r.toFixed(1) + "×"; outP.textContent = Math.round(100 / r) + "%";
    }
    function scale(v) { return Math.min(v.W / 1.85, v.H / 2.42); }
    var view = run(tc, function (v, t) {
      var g = v.g, W = v.W, H = v.H, s = scale(v), cx = W * .5 + .1 * s, cyy = H * .5, q = still ? 1 : .1;
      var E = eff(), F = .15 + .85 * force.value / 100, share = E / SKIN;
      var ta = .24 * Math.pow(F * 9.1 / E, 1 / 3), tp = Math.pow(F, 1 / 3) * Math.pow(E / RIGID, 2 / 3);
      a += (ta - a) * q; p0 += (tp - p0) * q;
      var to = goal || { x: .43 + .07 * Math.cos(t * .5), y: -.2 + .13 * Math.sin(t * .37) };
      at.x += (to.x - at.x) * q; at.y += (to.y - at.y) * q;
      var hw = half(at.y) * .9; at.x = clamp(at.x, -hw * .75, hw);
      var n = normal(at.x, at.y), zc = face(at.x, at.y), dent = a * a / .16 * share + .012;
      g.clearRect(0, 0, W, H); g.lineJoin = "round";
      var paths = [], hot = [];
      for (var b = 0; b < 8; b++) { paths.push(new Path2D()); hot.push(new Path2D()); }
      for (var i = 0; i < ROWS; i++) {
        for (var j = 0; j < COLS; j++) {
          var k = (i * COLS + j) * 4, x = G[k], y = G[k + 1], z = G[k + 2], dx = x - at.x, dy = y - at.y, dz = z - zc;
          var d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = d / a, push = r < 1 ? dent * (1 - .5 * r * r) : dent * .5 / (r * r);
          x -= n[0] * push; y -= n[1] * push; z -= n[2] * push;
          P[3 * j] = cx + (x * cy + z * sy) * s; P[3 * j + 1] = cyy - lift(x, y, z) * s; P[3 * j + 2] = r < 1 ? Math.sqrt(1 - r * r) * p0 : 0;
        }
        for (j = 0; j < COLS - 1; j += 3) {
          var near = P[3 * j + 2] > 0 || P[3 * Math.min(j + 3, COLS - 1) + 2] > 0, e = near ? j + 1 : Math.min(j + 3, COLS - 1), f = G[(i * COLS + ((j + e) >> 1)) * 4 + 3];
          if (near) j -= 2; // finer steps where the tool touches
          if (f < .02) continue;
          var pr = Math.max(P[3 * j + 2], P[3 * e + 2]), set = pr > 0 ? hot[clamp(pr * 8 | 0, 0, 7)] : paths[clamp(Ink[i * COLS + ((j + e) >> 1)] * 8.5 | 0, 0, 7)];
          set.moveTo(P[3 * j], P[3 * j + 1]); for (var h = j + 1; h <= e; h++) set.lineTo(P[3 * h], P[3 * h + 1]);
        }
      }
      for (b = 0; b < 8; b++) { g.strokeStyle = "rgba(14,34,118," + (.34 + b * .085) + ")"; g.lineWidth = (.5 + b * .42) * Math.max(.55, s / 330); g.stroke(paths[b]); }
      for (b = 0; b < 8; b++) { g.strokeStyle = "rgba(" + mix(255, 190, b / 7) + "," + mix(255, 0, b / 7) + "," + mix(255, 60, b / 7) + ",.95)"; g.lineWidth = 1.7 + b * .3; g.stroke(hot[b]); }
      // the tool: rings stacked along the surface normal; a soft one flattens where it touches
      var u = [n[2], 0, -n[0]], ul = Math.hypot(u[0], u[2]) || 1; u = [u[0] / ul, 0, u[2] / ul];
      var w = [n[1] * u[2], n[2] * u[0] - n[0] * u[2], -n[1] * u[0]];
      var squash = a * a / .16 * (1 - share);
      for (k = 0; k < 11; k++) {
        var o = .012 + k * .032, sphere = Math.sqrt(Math.max(0, .15 * .15 - Math.pow(Math.max(0, .15 - o - Math.min(squash, .1)), 2)));
        var rad = Math.max(sphere, a * Math.exp(-o * 9)), off = o - dent * .4;
        g.beginPath();
        for (h = 0; h <= 48; h++) {
          var c1 = Math.cos(h / 48 * TAU) * rad, s1 = Math.sin(h / 48 * TAU) * rad;
          var X = at.x + n[0] * off + u[0] * c1 + w[0] * s1, Y = at.y + n[1] * off + w[1] * s1, Z = zc + n[2] * off + u[2] * c1 + w[2] * s1;
          var px = cx + (X * cy + Z * sy) * s, py = cyy - lift(X, Y, Z) * s; if (h) g.lineTo(px, py); else g.moveTo(px, py);
        }
        g.strokeStyle = "rgba(255,255,255," + (.95 - k * .055) + ")"; g.lineWidth = 1.5; g.stroke();
      }
    });
    function aim(e) {
      var r = tc.getBoundingClientRect(), s = scale(view), X = (e.clientX - r.left - view.W * .5 - .1 * s) / s, Y = -(e.clientY - r.top - view.H * .5) / s;
      var x = X, y = Y, z; for (var i = 0; i < 24; i++) { z = face(x, y); x = mix(x, (X - z * sy) / cy, .5); y = clamp(mix(y, (Y + (z * cy - x * sy - .3) * sp) / cp, .5), -.95, .98); }
      goal = { x: x, y: y }; view.wake();
    }
    tc.addEventListener("pointermove", aim); tc.addEventListener("pointerdown", aim);
    tc.addEventListener("pointerleave", function () { goal = null; view.wake(); });
    if (outA) [stiff, force].forEach(function (r) { r.addEventListener("input", function () { readout(); view.wake(); }); });
    if (outA) readout();
  });

  // ------------------------------------------------------------------ breath
  document.querySelectorAll("[data-breath]").forEach(function (bc) {
    var mixW = [1, 0, 0], RINGS = 66, PTS = 150, hold = document.querySelector("[data-hold]"), moods = [].slice.call(document.querySelectorAll("[data-mood]"));
    // how each character moves: petals, depth, wobble speed, tremor, pull towards (+) or away from (-) the pointer
    var MOOD = { calm: [5, .17, .1, 0, .16], curious: [3, .22, .55, .012, .44], hesitant: [7, .09, .35, .05, -.42] };
    var m = MOOD.calm.slice(), goal = MOOD.calm, b = .1, vel = 0, pressed = false, mark = 0, inT = 4, outT = 6, phase = 0, p = { x: 0, y: 0 }, pg = { x: 0, y: 0 }, turn = 0;
    var view = run(bc, function (v, t, dt) {
      var g = v.g, W = v.W, H = v.H, q = still ? 1 : .05, to;
      for (var k = 0; k < 5; k++) if (k) m[k] += (goal[k] - m[k]) * q;
      p.x += (pg.x - p.x) * q; p.y += (pg.y - p.y) * q;
      if (pressed) { b += dt / 4.5 * (1.06 - b) * 1.7; }
      else if (still) { b += (.45 - b) * .1; }
      else {
        phase = (phase + dt) % (inT + outT);
        to = phase < inT ? .5 - .5 * Math.cos(phase / inT * Math.PI) : .5 + .5 * Math.cos((phase - inT) / outT * Math.PI);
        b += (to - b) * Math.min(1, dt * 5);
      }
      if (!still) turn += dt * m[2];
      var R = Math.min(W, H) * .41, cx = W / 2, cy = H / 2, shake = m[3];
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = "multiply"; g.lineJoin = "round";
      for (var i = RINGS - 1; i >= 0; i--) {
        var a = (i + 1) / RINGS, rise = 1 - a * a, r = R * a * (.56 + .42 * b);
        // inner rings stand higher, so they lean further
        var lx = cx + p.x * m[4] * R * rise * .75, ly = cy + p.y * m[4] * R * rise * .75 - rise * b * R * .12;
        g.beginPath();
        for (var j = 0; j <= PTS; j++) {
          var f = j / PTS * TAU, wob = 0;
          for (var c = 0; c < 3; c++) { // blend the petal counts so that a change of character is a movement
            var name = ["calm", "curious", "hesitant"][c]; wob += mixW[c] * Math.cos(MOOD[name][0] * f + a * (2.4 + 1.6 * b) + turn * (c - 1 || 1.4));
          }
          var rr = r * (1 + (m[1] * (.55 + .8 * b)) * a * wob + shake * Math.sin(f * 11 + t * 17 + i * .4) * a);
          var x = lx + Math.cos(f + a * .35) * rr, y = ly + Math.sin(f + a * .35) * rr * .94;
          if (j) g.lineTo(x, y); else g.moveTo(x, y);
        }
        var h = clamp(1 - a * (1.25 - .35 * b), 0, 1);
        g.strokeStyle = "rgba(" + (mix(20, 214, h) | 0) + "," + (mix(40, 26, h) | 0) + "," + (mix(140, 110, h) | 0) + "," + (.42 + .4 * h) + ")";
        g.lineWidth = .9 + h * .9; g.stroke();
      }
      for (c = 0; c < 3; c++) mixW[c] += ((MOOD[["calm", "curious", "hesitant"][c]] === goal ? 1 : 0) - mixW[c]) * q;
    });
    if (hold) {
    var down = function (e) { if (pressed) return; if (e) e.preventDefault(); pressed = true; mark = performance.now(); hold.classList.add("is-down"); view.wake(); };
    var up = function () {
      if (!pressed) return; pressed = false; hold.classList.remove("is-down");
      var s = (performance.now() - mark) / 1000;
      if (s > .8) { inT = clamp(s, 1.6, 8); outT = inT * 1.4; }  // keep the rhythm just given
      phase = inT + Math.acos(clamp(2 * b - 1, -1, 1)) / Math.PI * outT; view.wake();
    };
    hold.addEventListener("pointerdown", down); bc.addEventListener("pointerdown", down);
    addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("blur", up);
    hold.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") down(e); });
    hold.addEventListener("keyup", up); hold.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    }
    bc.addEventListener("pointermove", function (e) { var r = bc.getBoundingClientRect(); pg = { x: clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y: clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) }; view.wake(); });
    bc.addEventListener("pointerleave", function () { pg = { x: 0, y: 0 }; view.wake(); });
    moods.forEach(function (n) {
      n.addEventListener("click", function () {
        goal = MOOD[n.getAttribute("data-mood")]; moods.forEach(function (o) { o.setAttribute("aria-pressed", String(o === n)); }); view.wake();
      });
    });
  });
})();
