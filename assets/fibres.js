/* Fibres: one bundle of lines that draws every research field on the site.
   The same lines are re-arranged into a continuum robot, a laminate, a strain surface,
   hysteresis loops, a design space, a pair of wings... Illustrative only, no results.
   Plain canvas, no library.
     [data-hero]            the robot beside the headline
     [data-stage]           the sticky drawing beside the fields; morphs as you scroll
     canvas[data-shape=x]   a single drawing */
(function () {
  var N = 54, M = 46, TAU = Math.PI * 2;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t * t * (3 - 2 * t); }

  // ---- Shapes: write x, y (up), z and a colour value c in 0..1 for line i, point j ----
  // p.x, p.y: pointer in -1..1, used as the "actuation"
  var S = {};

  // three curvature sections, integrated along the length
  function backbone(k, len, x0, y0, a0, out) {
    var x = x0, y = y0, a = a0, ds = len / (M - 1);
    for (var j = 0; j < M; j++) {
      out[3 * j] = x; out[3 * j + 1] = y; out[3 * j + 2] = a;
      a += k[Math.min(2, (j / M * 3) | 0)] * ds; x += Math.cos(a) * ds; y += Math.sin(a) * ds;
    }
  }
  var B = new Float32Array(M * 3);

  S.continuum = {
    pre: function (t, p) {
      backbone([.5 + .35 * Math.sin(t * .5) + p.y * .5, -1.5 + .7 * Math.sin(t * .6 + 1) - p.x * .8, 1.9 + .9 * Math.sin(t * .75 + 2) + p.x * 1.4],
        2.75, -1.1, -.55, .75, B);
    },
    at: function (i, j, t, p, o) {
      var ring = i >= 40, s = ring ? (i - 40) / 13 : j / (M - 1), q = Math.round(s * (M - 1));
      var f = ring ? j / (M - 1) * TAU : i / 40 * TAU + s * .9;
      var r = (ring ? .215 : .2) * (1 - .42 * s), a = B[3 * q + 2];
      o[0] = B[3 * q] - Math.sin(a) * Math.cos(f) * r;
      o[1] = B[3 * q + 1] + Math.cos(a) * Math.cos(f) * r;
      o[2] = Math.sin(f) * r; o[3] = ring ? .95 : s * .55;
    }
  };

  S.materials = { // nine layers, six lines each, clamped on the left
    pre: function (t, p) { var v = .5 + .5 * Math.sin(t * .8); this.k = -.15 - 1.05 * v * v - p.x * .35; },
    at: function (i, j, t, p, o) {
      var L = i % 9, w = ((i / 9 | 0) / 5 - .5) * .62, s = j / (M - 1) * 2.15, k = this.k;
      var h = (L - 4) * .115, a = k * s;
      var x = Math.sin(a) / k, y = (1 - Math.cos(a)) / k;
      o[0] = -1.05 + x - Math.sin(a) * h; o[1] = .38 + y + Math.cos(a) * h; o[2] = w;
      o[3] = L < 3 ? .1 : (L % 2 ? .95 : .35);
    }
  };

  S.modeling = { // a net, coloured by how far it is strained
    at: function (i, j, t, p, o) {
      var row = i < 27, u = row ? j / (M - 1) * 2 - 1 : (i - 27) / 26 * 2 - 1, v = row ? i / 26 * 2 - 1 : j / (M - 1) * 2 - 1;
      var cx = .45 * Math.sin(t * .4) + p.x * .4, cz = .4 * Math.cos(t * .5) - p.y * .4;
      var g = Math.exp(-((u - cx) * (u - cx) + (v - cz) * (v - cz)) * 4.5);
      var h = .75 * g + .12 * Math.sin(u * 3 + t * .7) * Math.cos(v * 2.4);
      o[0] = u * .95; o[1] = h - .22; o[2] = v * .9; o[3] = clamp(g * 1.15, 0, 1);
    }
  };

  S.control = { // nested loops that close into a line as the compensation acts
    pre: function (t, p) { this.w = .05 + .57 * ease(clamp(.68 + .85 * Math.sin(t * .55 + 2.6) + p.x * .5, 0, 1)); },
    at: function (i, j, t, p, o) {
      var a = Math.pow((i + 1) / N, .8), f = j / (M - 1) * TAU, c = Math.cos(f), s = Math.sin(f), w = this.w;
      var x = a * c, lin = .82 * x, skew = .5 * x + .32 * x * x * x;
      o[0] = x * 1.15; o[1] = mix(lin, skew, w / .62) + w * a * s * Math.abs(s) * .95; o[2] = (i / N - .5) * 1.3;
      o[3] = clamp(w * 1.5 * (.35 + .65 * a), 0, 1);
    }
  };

  S.design = { // every line is a candidate robot; one is chosen
    pre: function (t, p) { this.pick = clamp((.5 + .42 * Math.sin(t * .35) + p.x * .35) * (N - 1), 0, N - 1); },
    at: function (i, j, t, p, o) {
      var s = j / (M - 1), q = i / (N - 1) * 2 - 1, k = q * 2.5, len = 1.95 - .35 * Math.abs(q) + .1 * Math.sin(i * 2.4);
      var a = k * s * len * .5, near = Math.exp(-Math.pow((i - this.pick) / 1.1, 2));
      var L = s * len, sinc = Math.abs(a) < 1e-4 ? 1 : Math.sin(a) / a;
      o[0] = L * sinc * Math.sin(a); o[1] = -.98 + L * sinc * Math.cos(a);
      o[2] = .28 * Math.sin(i * 1.7) * s; o[3] = near;
    }
  };

  S.bio = { // two flexible wings; the trailing edge lags the stroke
    at: function (i, j, t, p, o) {
      var side = i < 27 ? -1 : 1, q = i % 27, m = j / (M - 1), T = t * 2.1;
      var u = q < 15 ? q / 14 : m, v = q < 15 ? m : (q - 15) / 11; // ribs, then spars
      var ch = 1.25 * Math.pow(1 - Math.pow(u, 2.4), .6) * (.62 + .5 * u) + .04;
      var f = Math.sin(T - u * .75 - v * .8) * (.62 + p.y * .2);
      o[0] = side * (.07 + u * 1.2 * Math.cos(f * .55)); o[1] = u * f * .95 + .05;
      o[2] = (v - .3) * ch + u * .16; o[3] = clamp(.12 + v * .5 + Math.abs(f) * u * .55, 0, 1);
    }
  };

  S.medicine = { // a hollow organ and the slender robot looking around inside it
    pre: function (t, p) {
      backbone([.1, -1.1 + .8 * Math.sin(t * .4) + p.x, -2.1 + 1.6 * Math.sin(t * .55 + 1) + p.x * 1.6], 1.85, 0, -1.35, Math.PI / 2, B);
    },
    at: function (i, j, t, p, o) {
      if (i < 38) {
        var f = i / 38 * Math.PI, g = j / (M - 1) * TAU, y = Math.cos(g), r = Math.sin(g);
        r *= .92 * (1 + .16 * y) * (1 + .03 * Math.sin(t * .6 + y * 3));
        o[0] = r * Math.cos(f); o[1] = .12 + y * .84 - .1 * r * r; o[2] = r * Math.sin(f); o[3] = .18;
      } else {
        var h = (i - 38) / 16 * TAU, s = j / (M - 1), a = B[3 * j + 2], q = .06 * (1 - .25 * s);
        o[0] = B[3 * j] - Math.sin(a) * Math.cos(h) * q; o[1] = B[3 * j + 1] + Math.cos(a) * Math.cos(h) * q;
        o[2] = Math.sin(h) * q; o[3] = 1;
      }
    }
  };

  S.aesthetic = { // a soft touch travelling over a curved, compliant surface
    pre: function (t, p) { this.x = .5 * Math.sin(t * .45) + p.x * .4; this.y = .1 + .55 * Math.cos(t * .34) - p.y * .4; },
    at: function (i, j, t, p, o) {
      var v = i / (N - 1) * 2 - 1, u = j / (M - 1) * 2 - 1, wide = .86 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v), 2.6))) * (1 - .16 * (v < 0 ? -v : 0));
      var x = u * wide, dx = x - this.x * .8, dy = v - this.y, d = dx * dx + dy * dy, g = Math.exp(-d * 13);
      o[0] = x; o[1] = v * 1.12; o[2] = .62 * Math.sqrt(Math.max(0, 1 - u * u)) * wide - .3 * g + .06 * Math.exp(-Math.pow(Math.sqrt(d) - .42, 2) * 60);
      o[1] -= .16 * g * dy * 4; o[3] = clamp(.12 + g * 1.05, 0, 1);
    }
  };

  S.care = { // a soft form that breathes, about six breaths a minute
    pre: function (t) { this.b = .5 - .5 * Math.cos(t * TAU / 10); },
    at: function (i, j, t, p, o) {
      var a = (i + 1) / N, f = j / (M - 1) * TAU, b = this.b;
      var petal = 1 + (.1 + .2 * b) * a * Math.cos(5 * f + a * 3.2 + t * .08);
      var r = 1.22 * a * (.68 + .32 * b) * petal, g = f + a * .5;
      o[0] = r * Math.cos(g); o[1] = r * Math.sin(g); o[2] = (.55 - a * a * .9) * (.35 + .5 * b);
      o[3] = clamp(1 - a * (1.05 - .25 * b), 0, 1);
    }
  };
  var VIEW = { continuum: [.35, .12], materials: [-.38, .2], modeling: [.6, .55], control: [.3, .16], design: [.2, .06], bio: [.5, .5], medicine: [.3, .1], aesthetic: [-.5, .05], care: [0, .35] };

  // ---- Colour: ink-on-pearl, or light-on-lapis ----
  var PAL = {
    light: [[16, 42, 130], [74, 118, 206], [214, 96, 124]],
    dark: [[150, 190, 255], [214, 222, 255], [255, 170, 186]]
  };
  function colour(pal, c, al) {
    var a = pal[0], b = pal[1], t = c * 2;
    if (t > 1) { a = pal[1]; b = pal[2]; t -= 1; }
    return "rgba(" + (mix(a[0], b[0], t) | 0) + "," + (mix(a[1], b[1], t) | 0) + "," + (mix(a[2], b[2], t) | 0) + "," + al.toFixed(3) + ")";
  }

  // ---- Shared loop: only canvases on screen are drawn ----
  var live = [], running = false, t0 = performance.now();
  function tick(now) {
    var any = false, t = (now - t0) / 1000 + 4;
    live.forEach(function (v) { if (v.on) { any = true; v.draw(t); } });
    if (any && !still) requestAnimationFrame(tick); else running = false;
  }
  function wake() { if (!running) { running = true; requestAnimationFrame(tick); } }
  function watch(v, el) {
    live.push(v);
    function size() {
      var r = el.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 1.75);
      v.W = r.width; v.H = r.height;
      v.cv.forEach(function (c) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); c.getContext("2d").setTransform(d, 0, 0, d, 0, 0); });
      if (v.on) wake();
    }
    if (window.ResizeObserver) new ResizeObserver(size).observe(el); else window.addEventListener("resize", size);
    size();
    new IntersectionObserver(function (en) { v.on = en[en.length - 1].isIntersecting; if (v.on) wake(); }, { rootMargin: "80px" }).observe(el);
    // the pointer actuates the drawing
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      v.goal = { x: clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y: clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1) };
      if (still) wake();
    });
    el.addEventListener("pointerleave", function () { v.goal = v.rest || { x: 0, y: 0 }; if (still) wake(); });
  }

  // ---- A drawing made of N lines ----
  function Figure(canvas, name, dark) {
    var g = canvas.getContext("2d"), now = new Float32Array(N * M * 4), from = null, k = 1, o = [0, 0, 0, 0];
    var pal = dark ? PAL.dark : PAL.light, yaw = VIEW[name][0], pitch = VIEW[name][1], X = new Float32Array(M * 3), order = [];
    for (var i = 0; i < N; i++) order.push(i);
    var v = {
      cv: [canvas], p: { x: 0, y: 0 }, goal: { x: 0, y: 0 }, on: false,
      to: function (n) { if (n === name) return; from = now.slice(); name = n; k = still ? 1 : 0; wake(); },
      draw: function (t) {
        if (!v.W) return;
        var q = still ? 1 : .06, sh = S[name], n = 0;
        v.p.x += (v.goal.x - v.p.x) * q; v.p.y += (v.goal.y - v.p.y) * q;
        yaw += (VIEW[name][0] + v.p.x * .25 - yaw) * q; pitch += (VIEW[name][1] - v.p.y * .12 - pitch) * q;
        if (k < 1) k = Math.min(1, k + .013);
        if (sh.pre) sh.pre(t, v.p);
        for (var i = 0; i < N; i++) {
          // lines leave one after the other, so the bundle re-threads itself
          var m = k < 1 ? ease(clamp(k * 1.7 - i / N * .7, 0, 1)) : 1;
          for (var j = 0; j < M; j++, n += 4) {
            sh.at(i, j, t, v.p, o);
            for (var c = 0; c < 4; c++) now[n + c] = m < 1 ? mix(from[n + c], o[c], m) : o[c];
          }
        }
        var W = v.W, H = v.H, R = dark ? Math.min(W, H) * .4 : Math.min(W * .345, H * .36), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        g.clearRect(0, 0, W, H); g.lineJoin = "round"; g.lineCap = "butt";
        g.globalCompositeOperation = dark ? "lighter" : "multiply";
        for (i = 0; i < N; i++) {
          n = i * M * 4;
          for (j = 0; j < M; j++, n += 4) {
            var x = now[n] * cy + now[n + 2] * sy, z = -now[n] * sy + now[n + 2] * cy, y = now[n + 1] * cp - z * sp;
            z = now[n + 1] * sp + z * cp; var f = R * 4.2 / (4.2 - z);
            X[3 * j] = W / 2 + x * f; X[3 * j + 1] = H / 2 - y * f; X[3 * j + 2] = z;
          }
          for (j = 0; j < M - 1; j += 5) {
            var e = Math.min(j + 5, M - 1), mid = i * M * 4 + ((j + e) >> 1) * 4 + 3, col = clamp(now[mid], 0, 1), dz = clamp(.5 + X[3 * ((j + e) >> 1) + 2] * .45, .12, 1);
            g.beginPath(); g.moveTo(X[3 * j], X[3 * j + 1]);
            for (var h = j + 1; h <= e; h++) g.lineTo(X[3 * h], X[3 * h + 1]);
            g.strokeStyle = colour(pal, col, (dark ? .34 : .42) + dz * .4); g.lineWidth = .7 + dz * .6 + col * .9; g.stroke();
          }
        }
      }
    };
    return v;
  }

  // ---- Hero: a continuum robot beside the headline; its tip follows the pointer ----
  function Hero(root) {
    var back = root.querySelector("canvas"), copy = root.querySelector(".hero-copy"), K = 76, P = 96;
    var gb = back.getContext("2d"), bb = new Float32Array(P * 4);
    var v = {
      cv: [back], p: { x: .45, y: .3 }, rest: { x: .45, y: .3 }, goal: { x: .45, y: .3 }, on: false,
      draw: function (t) {
        var W = v.W, H = v.H; if (!W) return;
        var q = still ? 1 : .045, tall = W < 760;
        v.p.x += (v.goal.x - v.p.x) * q; v.p.y += (v.goal.y - v.p.y) * q;
        var rtl = document.documentElement.dir === "rtl", w1 = Math.sin(t * .37), w2 = Math.sin(t * .29 + 1.4);
        // control points, in fractions of the hero; the last one follows the pointer
        var C = tall
          ? [[-.25, .47], [.12, .44], [.62, .4 + w1 * .012], [.86, .25 + w2 * .012], [.56, .12 + w1 * .012], [.3 + v.p.x * .2, .16 - v.p.y * .05]]
          : [[.4, 1.12], [.56, .9], [.8, .8 + w1 * .02], [.9 + w2 * .008, .5], [.8, .2 + w2 * .02], [.64 + v.p.x * .07, .3 - v.p.y * .13 + w1 * .02]];
        // on phones the robot stays in the space above the text
        var room = tall ? copy.offsetTop : H;
        if (tall) C.forEach(function (c) { c[1] *= room / (H * .56); });
        C = [C[0]].concat(C, [C[C.length - 1]]);
        var seg = C.length - 3, i, j;
        for (j = 0; j < P; j++) {
          var u = j / (P - 1) * seg, a = Math.min(seg - 1, u | 0), f = u - a, c0 = C[a], c1 = C[a + 1], c2 = C[a + 2], c3 = C[a + 3];
          for (var d = 0; d < 2; d++)
            bb[4 * j + d] = .5 * (2 * c1[d] + (c2[d] - c0[d]) * f + (2 * c0[d] - 5 * c1[d] + 4 * c2[d] - c3[d]) * f * f + (3 * c1[d] - c0[d] - 3 * c2[d] + c3[d]) * f * f * f) * (d ? H : W);
          if (rtl) bb[4 * j] = W - bb[4 * j];
        }
        for (j = 0; j < P; j++) {
          var A = Math.max(0, j - 1), Z = Math.min(P - 1, j + 1), dx = bb[4 * Z] - bb[4 * A], dy = bb[4 * Z + 1] - bb[4 * A + 1], l = Math.hypot(dx, dy) || 1;
          bb[4 * j + 2] = -dy / l; bb[4 * j + 3] = dx / l;
        }
        var size = tall ? Math.min(W * .105, room * .125) : Math.min(W * .066, H * .125);
        [gb].forEach(function (g) { g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; g.lineCap = "butt"; });
        function pt(s, fi, r) { // point on the skin
          var j = s * (P - 1), a = Math.min(P - 2, j | 0), f = j - a, c = Math.cos(fi) * r;
          return [mix(bb[4 * a], bb[4 * a + 4], f) + mix(bb[4 * a + 2], bb[4 * a + 6], f) * c, mix(bb[4 * a + 1], bb[4 * a + 5], f) + mix(bb[4 * a + 3], bb[4 * a + 7], f) * c];
        }
        function rad(s) { return size * (1.12 - .72 * s) * (1 + .05 * Math.sin(s * 9 - t * 1.1)); }
        for (i = 0; i < K; i++) {
          var phi = i / K * TAU, loose = 1 + .12 * Math.sin(i * 2.7);
          for (var c = 0; c < 16; c++) {
            var s0 = c / 16, s1 = (c + 1) / 16, sm = (s0 + s1) / 2, g = gb;
            var tw = phi + sm * 5.2 + t * .1, near = .5 + .5 * Math.sin(tw);
            g.beginPath();
            for (var h = 0; h <= 6; h++) {
              var s = mix(s0, s1, h / 6), pnt = pt(s, phi + s * 5.2 + t * .1, rad(s) * loose);
              if (h) g.lineTo(pnt[0], pnt[1]); else g.moveTo(pnt[0], pnt[1]);
            }
            var glow = .5 + .5 * Math.sin(sm * 8 - t * .9 + near), col = clamp(sm * 1.05 * .75 + glow * .3, 0, 1);
            g.strokeStyle = colour(PAL.dark, col, .1 + near * near * .55); g.lineWidth = .6 + near * .9; g.stroke();
          }
        }
        // spacer discs
        for (i = 0; i < 27; i++) {
          var sd = (i + .6) / 27, gg = gb, r = rad(sd) * 1.13, jj = Math.round(sd * (P - 1));
          gg.beginPath();
          gg.ellipse(bb[4 * jj], bb[4 * jj + 1], r, r * .3, Math.atan2(bb[4 * jj + 3], bb[4 * jj + 2]), 0, TAU);
          gg.strokeStyle = "rgba(255,255,255," + (.28 + .3 * sd) + ")"; gg.lineWidth = 1.1; gg.stroke();
        }
        // the camera at the tip
        var e = 4 * (P - 1), rt = rad(1);
        var halo = gb.createRadialGradient(bb[e], bb[e + 1], 0, bb[e], bb[e + 1], rt * 4.5);
        halo.addColorStop(0, "rgba(255,190,202,.6)"); halo.addColorStop(.25, "rgba(255,170,186,.2)"); halo.addColorStop(1, "rgba(255,170,186,0)");
        gb.fillStyle = halo; gb.fillRect(bb[e] - rt * 5, bb[e + 1] - rt * 5, rt * 10, rt * 10);
      }
    };
    return v;
  }

  var hero = document.querySelector("[data-hero]");
  if (hero) watch(Hero(hero), hero);

  document.querySelectorAll("canvas[data-shape]").forEach(function (c) {
    watch(Figure(c, c.getAttribute("data-shape"), !!c.closest(".on-dark")), c);
  });

  var stage = document.querySelector("[data-stage]");
  if (stage) {
    var fields = [].slice.call(document.querySelectorAll("[data-field]")), caps = stage.querySelectorAll("[data-cap]");
    var fig = Figure(stage.querySelector("canvas"), fields[0].getAttribute("data-field"), false), links = document.querySelectorAll("[data-goto]");
    watch(fig, stage);
    var active = "";
    var pickField = function () {
      var phone = innerWidth <= 960, line = phone ? innerHeight * .68 : innerHeight * .5, best = fields[0];
      fields.forEach(function (f) { if (f.getBoundingClientRect().top < line) best = f; });
      var n = best.getAttribute("data-field");
      if (n === active) return;
      active = n; fig.to(n);
      caps.forEach(function (c) { c.classList.toggle("is-on", c.getAttribute("data-cap") === n); });
      fields.forEach(function (f) { f.classList.toggle("is-on", f === best); });
      links.forEach(function (l) { if (l.getAttribute("data-goto") === n) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
    };
    addEventListener("scroll", pickField, { passive: true }); addEventListener("resize", pickField); pickField();
  }
})();
