/*!
 * app.js — user interface: inputs, results, SVG graphics, validation tab.
 * All mathematics lives in calc.js; this file only reads inputs, calls
 * StressCalc and draws. No external libraries.
 */
(function () {
  'use strict';

  var C = window.StressCalc;
  var V = window.StressValidation;
  var NS = 'http://www.w3.org/2000/svg';
  var MINUS = '\u2212';

  /* ================================================================ */
  /* small helpers                                                     */
  /* ================================================================ */

  function $(id) { return document.getElementById(id); }

  function svgEl(name, attrs, parent, text) {
    var n = document.createElementNS(NS, name);
    if (attrs) { for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, attrs[k]); } } }
    if (text !== undefined && text !== null) { n.textContent = text; }
    if (parent) { parent.appendChild(n); }
    return n;
  }

  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }

  /** Fixed-point format with a typographic minus and no "-0.000". */
  function fmt(x, dp) {
    if (typeof dp !== 'number') { dp = 3; }
    if (typeof x !== 'number' || !isFinite(x)) { return '\u2014'; }
    var s = x.toFixed(dp);
    if (/^-0(\.0+)?$/.test(s)) { s = s.slice(1); }
    return s.replace('-', MINUS);
  }

  function readNum(id) {
    var raw = $(id).value;
    if (raw === null || String(raw).trim() === '') { return NaN; }
    return Number(raw);
  }

  function round6(x) { return Math.round(x * 1e6) / 1e6; }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function niceStep(range, target) {
    var raw = range / target;
    if (!(raw > 0) || !isFinite(raw)) { return 1; }
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    var step = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
    return step * mag;
  }

  function ticks(min, max, target) {
    var step = niceStep(max - min, target);
    var first = Math.ceil(min / step - 1e-9);
    var last = Math.floor(max / step + 1e-9);
    var out = [];
    for (var i = first; i <= last; i++) { out.push(Math.abs(i * step) < step * 1e-9 ? 0 : i * step); }
    return { values: out, step: step };
  }

  function tickText(v, step) {
    var dp = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    return fmt(v, Math.min(dp, 6));
  }

  function arcPath(cx, cy, r, phi0Deg, deltaDeg) {
    var a0 = phi0Deg * Math.PI / 180;
    var a1 = (phi0Deg + deltaDeg) * Math.PI / 180;
    var sweep = deltaDeg > 0 ? 1 : 0;
    var large = Math.abs(deltaDeg) > 180 ? 1 : 0;
    return 'M ' + (cx + r * Math.cos(a0)) + ' ' + (cy + r * Math.sin(a0)) +
      ' A ' + r + ' ' + r + ' 0 ' + large + ' ' + sweep + ' ' +
      (cx + r * Math.cos(a1)) + ' ' + (cy + r * Math.sin(a1));
  }

  function arrow(parent, x1, y1, x2, y2, lineCls, headCls, hs) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 1e-6) { return; }
    hs = hs || 10;
    var ux = dx / len, uy = dy / len;
    var bx = x2 - ux * hs, by = y2 - uy * hs;
    svgEl('line', { x1: x1, y1: y1, x2: bx, y2: by, 'class': lineCls }, parent);
    var k = hs * 0.4;
    svgEl('polygon', {
      points: x2 + ',' + y2 + ' ' + (bx - uy * k) + ',' + (by + ux * k) + ' ' + (bx + uy * k) + ',' + (by - ux * k),
      'class': headCls
    }, parent);
  }

  /* ================================================================ */
  /* Mohr's circle renderer (used for stress and for strain)           */
  /* ================================================================ */

  function drawMohr(o) {
    var svg = o.svg;
    clear(svg);
    var W = 640, H = 480;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var m = { l: 68, r: 26, t: 26, b: 56 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b;

    var c = o.c, R = o.R;
    var degenerate = !!o.isotropic || !(R > 0);
    var Rd = degenerate ? Math.max(Math.abs(c) * 0.35, 1) : R;
    var pad = 0.32 * Rd;
    var xmin = Math.min(c - Rd, 0) - pad;
    var xmax = Math.max(c + Rd, 0) + pad;
    var yext = Rd + pad;
    var scale = Math.min(pw / (xmax - xmin), ph / (2 * yext));
    var offX = m.l + (pw - (xmax - xmin) * scale) / 2;
    var cy0 = m.t + ph / 2;

    function px(s) { return offX + (s - xmin) * scale; }
    function py(t) { return cy0 + t * scale; }
    var cx = px(c), cyc = py(0), rpx = degenerate ? 0 : R * scale;

    var sLo = xmin - (offX - m.l) / scale;
    var sHi = sLo + pw / scale;
    var tHi = (ph / 2) / scale;

    var clipId = svg.id + '-clip';
    var defs = svgEl('defs', null, svg);
    var cp = svgEl('clipPath', { id: clipId }, defs);
    svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph }, cp);

    /* ---- grid, ticks, axes ---- */
    var gGrid = svgEl('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);
    var ts = ticks(sLo, sHi, 7);
    ts.values.forEach(function (v) {
      svgEl('line', { x1: px(v), y1: m.t, x2: px(v), y2: m.t + ph, 'class': 'grid-line' }, gGrid);
      svgEl('text', { x: px(v), y: m.t + ph + 17, 'text-anchor': 'middle', 'class': 'tick-label' }, svg, tickText(v, ts.step));
    });
    var tt = ticks(-tHi, tHi, 6);
    tt.values.forEach(function (v) {
      svgEl('line', { x1: m.l, y1: py(v), x2: m.l + pw, y2: py(v), 'class': 'grid-line' }, gGrid);
      svgEl('text', { x: m.l - 8, y: py(v) + 4, 'text-anchor': 'end', 'class': 'tick-label' }, svg, tickText(v, tt.step));
    });
    svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph, 'class': 'frame' }, svg);

    svgEl('line', { x1: m.l, y1: cyc, x2: m.l + pw - 4, y2: cyc, 'class': 'axis-line' }, svg);
    svgEl('line', { x1: px(0), y1: m.t, x2: px(0), y2: m.t + ph - 4, 'class': 'axis-line' }, svg);
    svgEl('polygon', { points: (m.l + pw) + ',' + cyc + ' ' + (m.l + pw - 9) + ',' + (cyc - 4) + ' ' + (m.l + pw - 9) + ',' + (cyc + 4), fill: 'var(--ink-soft)' }, svg);
    svgEl('polygon', { points: px(0) + ',' + (m.t + ph) + ' ' + (px(0) - 4) + ',' + (m.t + ph - 9) + ' ' + (px(0) + 4) + ',' + (m.t + ph - 9), fill: 'var(--ink-soft)' }, svg);
    svgEl('text', { x: m.l + pw - 12, y: cyc - 7, 'text-anchor': 'end', 'class': 'tick-label halo' }, svg, '+' + o.names.s);
    svgEl('text', { x: px(0) + 9, y: m.t + ph - 8, 'text-anchor': 'start', 'class': 'tick-label halo' }, svg, '+' + o.names.t + ' (down)');

    svgEl('text', { x: m.l + pw / 2, y: H - 10, 'text-anchor': 'middle', 'class': 'axis-title' }, svg, o.axisS);
    svgEl('text', { x: 17, y: m.t + ph / 2, 'text-anchor': 'middle', 'class': 'axis-title', transform: 'rotate(-90 17 ' + (m.t + ph / 2) + ')' }, svg, o.axisT);

    /* ---- helpers for labels ---- */
    function label(x, y, text, cls, anchor) {
      var t = svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'class': cls + ' halo' }, svg, text);
      return t;
    }
    function clampX(x, text) {
      var half = text.length * 3.7 + 4;
      return Math.max(m.l + half, Math.min(m.l + pw - half, x));
    }
    function radialLabel(pxx, pyy, text, cls, off) {
      var dx = pxx - cx, dy = pyy - cyc, d = Math.hypot(dx, dy);
      var ux = d > 1e-6 ? dx / d : 0.7, uy = d > 1e-6 ? dy / d : -0.7;
      var anchor = ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle';
      off = off || 13;
      label(pxx + ux * off, pyy + uy * off + 4, text, cls, anchor);
    }
    function marker(x, y, r, cls, letter) {
      svgEl('circle', { cx: x, cy: y, r: r, 'class': cls }, svg);
      if (letter) { svgEl('text', { x: x, y: y + 4.3, 'text-anchor': 'middle', 'class': 'pt-letter' }, svg, letter); }
    }

    /* ---- the circle ---- */
    if (!degenerate) {
      svgEl('circle', { cx: cx, cy: cyc, r: rpx, 'class': 'circle' }, svg);
      if (o.onDrag) { svgEl('circle', { cx: cx, cy: cyc, r: rpx, 'class': 'ring-hit' }, svg); }
    } else {
      svgEl('circle', { cx: cx, cy: cyc, r: 5, 'class': 'pt-pr' }, svg);
      label(cx, cyc - 14, o.names.degenerate || 'R = 0: the circle is a single point', 'lbl-pr', 'middle');
    }
    // centre
    svgEl('line', { x1: cx - 5, y1: cyc, x2: cx + 5, y2: cyc, stroke: 'var(--ink-soft)', 'stroke-width': 1.5 }, svg);
    svgEl('line', { x1: cx, y1: cyc - 5, x2: cx, y2: cyc + 5, stroke: 'var(--ink-soft)', 'stroke-width': 1.5 }, svg);

    /* ---- reference diameter X-Y and angle arcs ---- */
    var Xp = [px(o.X.s), py(o.X.t)], Yp = [px(o.Y.s), py(o.Y.t)];
    var Pp = [px(o.P.s), py(o.P.t)], Qp = [px(o.Pperp.s), py(o.Pperp.t)];
    var phiX = degenerate ? 0 : Math.atan2(o.X.t, o.X.s - c) * 180 / Math.PI;

    if (!degenerate) {
      svgEl('line', { x1: Xp[0], y1: Xp[1], x2: Yp[0], y2: Yp[1], 'class': 'diam-xy' }, svg);
      svgEl('line', { x1: Qp[0], y1: Qp[1], x2: Pp[0], y2: Pp[1], 'class': 'diam-p' }, svg);

      // arc from X to the principal point (2 theta_p) - drawn first, larger radius
      var dPrin = -o.thetaP1 * 2;
      if (Math.abs(dPrin) > 0.05) {
        var rA = Math.max(rpx * 0.62, 18);
        svgEl('path', { d: arcPath(cx, cyc, rA, phiX, dPrin), 'class': 'arc-prin' }, svg);
        var mid = (phiX + dPrin / 2) * Math.PI / 180;
        label(cx + (rA + 17) * Math.cos(mid), cyc + (rA + 17) * Math.sin(mid) + 4,
          '2' + o.names.thetaP + ' = ' + fmt(2 * o.thetaP1, 2) + '\u00B0', 'lbl-arc-prin', 'middle');
      }
      // arc from X to P (2 theta)
      var dSel = -2 * o.theta;
      if (Math.abs(dSel) > 0.05) {
        var rB = Math.max(rpx * 0.34, 12);
        svgEl('path', { d: arcPath(cx, cyc, rB, phiX, dSel), 'class': 'arc-sel' }, svg);
        var mid2 = (phiX + dSel / 2) * Math.PI / 180;
        label(cx + (rB + 15) * Math.cos(mid2), cyc + (rB + 15) * Math.sin(mid2) + 4,
          '2\u03B8 = ' + fmt(2 * o.theta, 2) + '\u00B0', 'lbl-arc', 'middle');
      }
    }

    /* ---- principal and maximum-shear points ---- */
    function sq(x, y, r, cls) { svgEl('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, 'class': cls }, svg); }
    if (!degenerate) {
      sq(px(c + R), cyc, 4.5, 'pt-pr');
      sq(px(c - R), cyc, 4.5, 'pt-pr');
      sq(cx, py(R), 4, 'pt-pr');
      sq(cx, py(-R), 4, 'pt-pr');
    }

    /* ---- extra points (strain gauges) ---- */
    (o.extra || []).forEach(function (e) {
      svgEl('circle', { cx: px(e.s), cy: py(e.t), r: 15, 'class': 'ring-g' }, svg);
      svgEl('circle', { cx: px(e.s), cy: py(e.t), r: 4.5, 'class': 'pt-g' }, svg);
      radialLabel(px(e.s), py(e.t), e.label, 'lbl-g', 30);
    });

    /* ---- X, Y, P ---- */
    if (!degenerate) {
      marker(Xp[0], Xp[1], 10, 'pt-x', 'X');
      marker(Yp[0], Yp[1], 10, 'pt-y', 'Y');
      marker(Qp[0], Qp[1], 6, 'pt-pp', null);
      marker(Pp[0], Pp[1], 11, 'pt-p', 'P');
      if (o.onDrag) { svgEl('circle', { cx: Pp[0], cy: Pp[1], r: 22, 'class': 'p-hit' }, svg); }
    }

    /* ---- labels of principal / max-shear points (drawn last; side chosen to keep P clear) ---- */
    if (!degenerate) {
      var avoid = [Xp, Yp, Pp, Qp].concat((o.extra || []).map(function (e) { return [px(e.s), py(e.t)]; }));
      var placeLabel = function (x, candidates, text, cls) {
        var best = null, bestScore = -1;
        candidates.forEach(function (cand) {
          var lx = clampX(x, text), ly = cand;
          var score = Infinity;
          avoid.forEach(function (a) {
            // distance from the centre of the text box to the marker, horizontal extent weighted down
            var dx = Math.max(0, Math.abs(a[0] - lx) - text.length * 3.2);
            var dy = a[1] - (ly - 4);
            score = Math.min(score, Math.hypot(dx, dy));
          });
          if (score > bestScore) { bestScore = score; best = [lx, ly]; }
        });
        label(best[0], best[1], text, cls, 'middle');
      };
      placeLabel(px(c + R), [cyc - 15, cyc + 25], o.names.p1 + ' = ' + fmt(c + R, o.dp), 'lbl-pr');
      placeLabel(px(c - R), [cyc - 15, cyc + 25], o.names.p2 + ' = ' + fmt(c - R, o.dp), 'lbl-pr');
      placeLabel(cx, [py(R) + 20, py(R) - 14], o.names.tmax + ' = ' + fmt(R, o.dp), 'lbl-pr');
      placeLabel(cx, [py(-R) - 10, py(-R) + 22], MINUS + o.names.tmax, 'lbl-pr');
    }

    /* ---- numeric read-out (top-left of plot) ---- */
    (o.readout || []).forEach(function (line, i) {
      label(m.l + 10, m.t + 20 + i * 17, line, (i === 0 ? 'lbl-p' : 'lbl-pr') + ' readout', 'start');
    });

    svg._geo = { cx: cx, cy: cyc, r: rpx, phiX: phiX, onDrag: degenerate ? null : o.onDrag };
    svg.classList.toggle('draggable', !!(o.onDrag && !degenerate));
  }

  /** Pointer interaction shared by both Mohr's circles. */
  function enableMohrDrag(svg) {
    var dragging = false;

    function toSvg(evt) {
      var pt = svg.createSVGPoint();
      pt.x = evt.clientX; pt.y = evt.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    }
    function update(evt) {
      var g = svg._geo;
      if (!g || !g.onDrag) { return; }
      var q = toSvg(evt);
      var phi = Math.atan2(q.y - g.cy, q.x - g.cx) * 180 / Math.PI;   // screen angle of the pointer
      // P sits at screen angle phiX - 2*theta  =>  theta = (phiX - phi)/2  (mod 180)
      var th = C.wrap90((g.phiX - phi) / 2);
      g.onDrag(Math.round(th * 10) / 10);
    }

    svg.addEventListener('pointerdown', function (e) {
      var g = svg._geo;
      if (!g || !g.onDrag || g.r < 4) { return; }
      var q = toSvg(e);
      var d = Math.hypot(q.x - g.cx, q.y - g.cy);
      if (Math.abs(d - g.r) < 28 || d < g.r) {
        dragging = true;
        svg.classList.add('dragging');
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* not critical */ }
        update(e);
        e.preventDefault();
      }
    });
    svg.addEventListener('pointermove', function (e) { if (dragging) { update(e); e.preventDefault(); } });
    function stop() { dragging = false; svg.classList.remove('dragging'); }
    svg.addEventListener('pointerup', stop);
    svg.addEventListener('pointercancel', stop);
    svg.addEventListener('lostpointercapture', stop);
  }

  /* ================================================================ */
  /* Stress element renderer                                           */
  /* ================================================================ */

  function drawElement(svg, o) {
    var a = o.ang * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    var h = o.size / 2;
    function Wc(lx, ly) { return [o.cx + lx * cs - ly * sn, o.cy - lx * sn - ly * cs]; }
    var eps = 1e-9 * Math.max(1, o.maxAbs);

    function lenN(v) { return 14 + 34 * Math.min(1, Math.abs(v) / o.maxAbs); }
    function lenT(v) { return 30 + 34 * Math.min(1, Math.abs(v) / o.maxAbs); }

    function text(lx, ly, txt, cls, dx, dy) {
      var p = Wc(lx, ly);
      svgEl('text', { x: p[0] + (dx || 0), y: p[1] + (dy || 4), 'text-anchor': 'middle', 'class': cls + ' halo' }, svg, txt);
    }

    // ghost of the original element and axes
    if (o.ghost) {
      var gh = [[-h, -h], [h, -h], [h, h], [-h, h]].map(function (p) { return o.cx + p[0] + ',' + (o.cy + p[1]); }).join(' ');
      svgEl('polygon', { points: gh, 'class': 'el-ghost' }, svg);
    }

    // element body
    var pts = [[-h, h], [h, h], [h, -h], [-h, -h]].map(function (p) { var w = Wc(p[0], p[1]); return w[0] + ',' + w[1]; }).join(' ');
    svgEl('polygon', { points: pts, 'class': 'el-body' }, svg);

    // normal stress arrows
    function normals(val, horizontal) {
      var L = lenN(val);
      [1, -1].forEach(function (s) {
        var base = horizontal ? Wc(s * h, 0) : Wc(0, s * h);
        var tip = horizontal ? Wc(s * (h + L), 0) : Wc(0, s * (h + L));
        if (Math.abs(val) <= eps) { return; }
        if (val > 0) { arrow(svg, base[0], base[1], tip[0], tip[1], 'arr-sigma', 'head-sigma', 11); }
        else { arrow(svg, tip[0], tip[1], base[0], base[1], 'arr-sigma', 'head-sigma', 11); }
      });
      var tag = horizontal ? o.names.nx : o.names.ny;
      var txt = tag + ' = ' + fmt(val, o.dp);
      if (horizontal) { text(h + L + 8, 0, txt, 'lbl-sigma', 28, 4); } else { text(0, h + L + 14, txt, 'lbl-sigma', 0, 4); }
    }
    normals(o.sNx, true);
    normals(o.sNy, false);

    // shear arrows (pinwheel); positive tau: +x' face up, -x' face down, +y' face right, -y' face left
    var sg = o.tau >= 0 ? 1 : -1, e = 9;
    if (Math.abs(o.tau) > eps) {
      var Ls = lenT(o.tau);
      var pairs = [
        [Wc(h + e, -sg * Ls / 2), Wc(h + e, sg * Ls / 2)],
        [Wc(-h - e, sg * Ls / 2), Wc(-h - e, -sg * Ls / 2)],
        [Wc(-sg * Ls / 2, h + e), Wc(sg * Ls / 2, h + e)],
        [Wc(sg * Ls / 2, -h - e), Wc(-sg * Ls / 2, -h - e)]
      ];
      pairs.forEach(function (p) { arrow(svg, p[0][0], p[0][1], p[1][0], p[1][1], 'arr-tau', 'head-tau', 10); });
      text(h + e + 14, sg * (Ls / 2 + 15), o.names.t + ' = ' + fmt(o.tau, o.dp), 'lbl-tau', 22, 4);
    } else {
      text(h + e + 14, 18, o.names.t + ' = 0', 'lbl-tau', 22, 4);
    }

    // axes inside the element
    var ax = 0.7 * h;
    var ox = Wc(0, 0);
    var xe = Wc(ax, 0), ye = Wc(0, ax);
    arrow(svg, ox[0], ox[1], xe[0], xe[1], 'ax-new', 'head-ax', 8);
    arrow(svg, ox[0], ox[1], ye[0], ye[1], 'ax-new', 'head-ax', 8);
    text(ax + 12, 0, o.axes.x, 'lbl-axis', 0, 4);
    text(0, ax + 12, o.axes.y, 'lbl-axis', 0, 4);

    // angle arc between original x and rotated x'
    if (o.showAngle && Math.abs(o.ang) > 0.05) {
      var r = 0.46 * h, ang = o.ang * Math.PI / 180;
      var sx0 = o.cx + r, sy0 = o.cy;
      var sx1 = o.cx + r * Math.cos(ang), sy1 = o.cy - r * Math.sin(ang);
      svgEl('path', { d: 'M ' + sx0 + ' ' + sy0 + ' A ' + r + ' ' + r + ' 0 ' + (Math.abs(o.ang) > 180 ? 1 : 0) + ' ' + (o.ang > 0 ? 0 : 1) + ' ' + sx1 + ' ' + sy1, 'class': 'arc-theta' }, svg);
      var mid = ang / 2;
      svgEl('text', { x: o.cx + (r + 11) * Math.cos(mid), y: o.cy - (r + 11) * Math.sin(mid) + 4, 'text-anchor': 'middle', 'class': 'lbl-theta halo' }, svg, '\u03B8');
    }
  }

  function drawStressElements(A, unit) {
    var svg = $('elementSvg');
    clear(svg);
    svg.setAttribute('viewBox', '0 0 800 350');
    svgEl('line', { x1: 400, y1: 16, x2: 400, y2: 334, stroke: 'var(--line)' }, svg);

    var sel = A.selected;
    var maxAbs = Math.max(Math.abs(A.input.sx), Math.abs(A.input.sy), Math.abs(A.input.txy),
      Math.abs(sel.sx), Math.abs(sel.sy), Math.abs(sel.txy), 1e-12);
    var dp = 2;

    svgEl('text', { x: 200, y: 26, 'text-anchor': 'middle', 'class': 'panel-title' }, svg, 'Original element (x\u2013y)');
    svgEl('text', { x: 600, y: 26, 'text-anchor': 'middle', 'class': 'panel-title' }, svg,
      'Rotated element (x\u2032\u2013y\u2032), \u03B8 = ' + fmt(A.input.theta, 2) + '\u00B0');

    drawElement(svg, {
      cx: 200, cy: 180, ang: 0, size: 124, maxAbs: maxAbs, dp: dp,
      sNx: A.input.sx, sNy: A.input.sy, tau: A.input.txy,
      names: { nx: '\u03C3x', ny: '\u03C3y', t: '\u03C4xy' }, axes: { x: 'x', y: 'y' }
    });
    drawElement(svg, {
      cx: 600, cy: 180, ang: A.input.theta, size: 124, maxAbs: maxAbs, dp: dp, ghost: true, showAngle: true,
      sNx: sel.sx, sNy: sel.sy, tau: sel.txy,
      names: { nx: '\u03C3x\u2032', ny: '\u03C3y\u2032', t: '\u03C4x\u2032y\u2032' }, axes: { x: 'x\u2032', y: 'y\u2032' }
    });
    svgEl('text', { x: 400, y: 342, 'text-anchor': 'middle', 'class': 'tick-label' }, svg,
      'Values in ' + unit + ' \u00B7 blue = normal stress \u00B7 orange = shear stress \u00B7 dashed square = original orientation');
  }

  /* ================================================================ */
  /* Rosette layout renderer                                           */
  /* ================================================================ */

  function drawRosette(R, theta) {
    var svg = $('rosetteSvg');
    clear(svg);
    svg.setAttribute('viewBox', '0 0 540 440');
    var cx = 270, cy = 222, rr = 160;

    function dirXY(deg, r) { var a = deg * Math.PI / 180; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    function label(x, y, txt, cls, anchor) { svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'class': cls + ' halo' }, svg, txt); }
    function anchorFor(deg) { var c = Math.cos(deg * Math.PI / 180); return c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle'; }

    svgEl('circle', { cx: cx, cy: cy, r: rr, 'class': 'frame' }, svg);

    // gauges: three co-located grids, drawn as translucent bars along their axes
    var names = ['a', 'b', 'c'], cls = ['gauge-a', 'gauge-b', 'gauge-c'];
    R.angles.forEach(function (ang, i) {
      svgEl('rect', { x: cx - 74, y: cy - 8, width: 148, height: 16, rx: 3, 'class': 'gauge ' + cls[i],
        transform: 'rotate(' + (-ang) + ' ' + cx + ' ' + cy + ')' }, svg);
    });

    // principal axes
    var st = R.strain;
    if (!st.isotropic) {
      var p1 = st.thetaP1, p2 = st.thetaP1 + 90;
      [[p1, 'prin-line'], [p2, 'prin-line-2']].forEach(function (pp) {
        var a = dirXY(pp[0], rr - 6), b = dirXY(pp[0] + 180, rr - 6);
        svgEl('line', { x1: b[0], y1: b[1], x2: a[0], y2: a[1], 'class': pp[1] }, svg);
      });
      // labels sit just inside the frame, at the positive end of each principal axis
      var l1 = dirXY(p1, rr - 22), l2 = dirXY(p2, rr - 22);
      label(l1[0], l1[1] + 4, '\u03B5\u2081 = ' + fmt(st.e1 * 1e6, 1), 'lbl-prin', 'middle');
      label(l2[0], l2[1] + 4, '\u03B5\u2082 = ' + fmt(st.e2 * 1e6, 1), 'lbl-prin-2', 'middle');
      var ra = 44;
      if (Math.abs(p1) > 0.05) {
        var a1 = p1 * Math.PI / 180;
        svgEl('path', { d: 'M ' + (cx + ra) + ' ' + cy + ' A ' + ra + ' ' + ra + ' 0 0 ' + (p1 > 0 ? 0 : 1) + ' ' + (cx + ra * Math.cos(a1)) + ' ' + (cy - ra * Math.sin(a1)), 'class': 'arc-theta' }, svg);
        label(cx + (ra + 22) * Math.cos(a1 / 2), cy - (ra + 22) * Math.sin(a1 / 2) + 4, '\u03B8p', 'lbl-theta', 'middle');
      }
    } else {
      label(cx, cy - rr - 40, 'Isotropic strain state: every direction is principal', 'lbl-prin', 'middle');
    }

    // selected direction (linked to the strain circle)
    var dsel = dirXY(theta, rr - 6);
    svgEl('line', { x1: cx, y1: cy, x2: dsel[0], y2: dsel[1], stroke: 'var(--pt-p)', 'stroke-width': 2.6 }, svg);
    svgEl('circle', { cx: dsel[0], cy: dsel[1], r: 6, 'class': 'pt-p' }, svg);
    svgEl('circle', { cx: cx, cy: cy, r: 3.5, fill: 'var(--ink)' }, svg);

    // gauge labels outside the frame
    R.angles.forEach(function (ang, i) {
      var p = dirXY(ang, rr + 14);
      var up = Math.sin(ang * Math.PI / 180);
      var lbl = names[i].toUpperCase() + ' (' + ang + '\u00B0)';
      var val = '\u03B5' + names[i] + ' = ' + fmt(R.readings[i] * 1e6, 1) + ' \u03BC\u03B5';
      var anc = anchorFor(ang);
      var y0 = p[1] + (up > 0.5 ? -18 : up < -0.5 ? 14 : -2);
      label(p[0], y0, lbl, 'lbl-g', anc);
      label(p[0], y0 + 14, val, 'tick-label', anc);
    });

    // reference axes triad (bottom-left)
    arrow(svg, 26, 412, 76, 412, 'ax-ref', 'head-ref', 9);
    arrow(svg, 26, 412, 26, 362, 'ax-ref', 'head-ref', 9);
    label(82, 416, 'x (gauge A)', 'lbl-axis', 'start');
    label(32, 358, 'y', 'lbl-axis', 'start');

    // caption (bottom-right)
    svgEl('line', { x1: 330, y1: 408, x2: 356, y2: 408, stroke: 'var(--pt-p)', 'stroke-width': 2.6 }, svg);
    label(362, 412, 'direction \u03B8 = ' + fmt(theta, 1) + '\u00B0', 'lbl-p', 'start');
    if (!st.isotropic) {
      svgEl('line', { x1: 330, y1: 390, x2: 356, y2: 390, 'class': 'prin-line' }, svg);
      label(362, 394, '\u03B8p = ' + fmt(st.thetaP1, 2) + '\u00B0 (to \u03B5\u2081)', 'lbl-prin', 'start');
    }
  }

  /* ================================================================ */
  /* Results table                                                     */
  /* ================================================================ */

  function renderTable(table, groups) {
    var html = '';
    groups.forEach(function (g) {
      html += '<tr class="group"><th colspan="3">' + g.title + '</th></tr>';
      g.rows.forEach(function (r) {
        html += '<tr' + (r.key ? ' class="key"' : '') + '><td class="sym">' + r.sym +
          (r.note ? ' <span class="note">' + r.note + '</span>' : '') +
          '</td><td class="val">' + r.val + '</td><td class="u">' + (r.unit || '') + '</td></tr>';
      });
    });
    table.innerHTML = html;
  }

  /* ================================================================ */
  /* 2D stress tab                                                     */
  /* ================================================================ */

  var stressState = { A: null };

  function stressUnit() { return $('stressUnit').value; }

  function updateStress() {
    var sx = readNum('sx'), sy = readNum('sy'), txy = readNum('txy'), th = readNum('theta');
    var errs = C.validateStressInputs(sx, sy, txy, th);
    var alertBox = $('stressAlert');
    if (errs.length) {
      alertBox.textContent = errs.join(' ');
      alertBox.hidden = false;
      return;
    }
    alertBox.hidden = true;

    var unit = stressUnit();
    document.querySelectorAll('.u-stress').forEach(function (n) { n.textContent = unit; });

    var A = C.analyzeStress(sx, sy, txy, th);
    stressState.A = A;
    var dp = 3;
    var iso = A.isotropic;
    var isoNote = iso ? 'indeterminate (isotropic)' : '';

    renderTable($('stressResults'), [
      {
        title: 'Principal stresses', rows: [
          { sym: '\u03C3<sub>1</sub> (maximum)', val: fmt(A.s1, dp), unit: unit, key: true },
          { sym: '\u03C3<sub>2</sub> (minimum)', val: fmt(A.s2, dp), unit: unit, key: true },
          { sym: '\u03B8<sub>p1</sub> <span class="note">(x to \u03C3<sub>1</sub> plane)</span>', val: iso ? '\u2014' : fmt(A.thetaP1, dp), unit: iso ? '' : '\u00B0', note: isoNote },
          { sym: '\u03B8<sub>p2</sub> <span class="note">(x to \u03C3<sub>2</sub> plane)</span>', val: iso ? '\u2014' : fmt(A.thetaP2, dp), unit: iso ? '' : '\u00B0' }
        ]
      },
      {
        title: 'Maximum in-plane shear stress', rows: [
          { sym: '\u03C4<sub>max</sub> = R', val: fmt(A.tauMax, dp), unit: unit, key: true },
          { sym: '\u03B8<sub>s</sub> <span class="note">(plane of +\u03C4<sub>max</sub>)</span>', val: iso ? '\u2014' : fmt(A.thetaS1, dp), unit: iso ? '' : '\u00B0' },
          { sym: '\u03C3<sub>avg</sub> <span class="note">(on shear planes)</span>', val: fmt(A.center, dp), unit: unit }
        ]
      },
      {
        title: 'Selected plane, \u03B8 = ' + fmt(th, 2) + '\u00B0', rows: [
          { sym: '\u03C3<sub>x\u2032</sub> <span class="note">(normal)</span>', val: fmt(A.selected.sx, dp), unit: unit, key: true },
          { sym: '\u03C4<sub>x\u2032y\u2032</sub> <span class="note">(shear)</span>', val: fmt(A.selected.txy, dp), unit: unit, key: true },
          { sym: '\u03C3<sub>y\u2032</sub> <span class="note">(plane \u22A5, \u03B8+90\u00B0)</span>', val: fmt(A.selected.sy, dp), unit: unit }
        ]
      },
      {
        title: 'Additional', rows: [
          { sym: 'Absolute max shear <span class="note">(\u03C3<sub>z</sub>=0)</span>', val: fmt(A.tauAbsMax, dp), unit: unit },
          { sym: 'von Mises <span class="note">(plane stress)</span>', val: fmt(A.vonMises, dp), unit: unit }
        ]
      }
    ]);

    // sync slider
    $('thetaSlider').value = Math.max(-90, Math.min(90, C.wrap90(th)));

    drawMohr({
      svg: $('mohrSvg'), c: A.center, R: A.radius, isotropic: A.isotropic,
      X: A.mohr.X, Y: A.mohr.Y, P: A.mohr.P, Pperp: A.mohr.Pperp,
      theta: th, thetaP1: A.thetaP1, dp: 2,
      names: { s: '\u03C3', t: '\u03C4', p1: '\u03C3\u2081', p2: '\u03C3\u2082', tmax: '\u03C4max', thetaP: '\u03B8p' },
      axisS: 'Normal stress \u03C3 [' + unit + ']',
      axisT: 'Shear stress \u03C4 [' + unit + '] \u2014 positive downward',
      readout: [
        '\u03B8 = ' + fmt(th, 2) + '\u00B0   (2\u03B8 = ' + fmt(2 * th, 2) + '\u00B0 on the circle)',
        'P: \u03C3x\u2032 = ' + fmt(A.selected.sx, 3) + ',  \u03C4x\u2032y\u2032 = ' + fmt(A.selected.txy, 3)
      ],
      onDrag: function (newTheta) { $('theta').value = newTheta; updateStress(); }
    });

    drawStressElements(A, unit);
  }

  function setTheta(value) {
    $('theta').value = round6(value);
    updateStress();
  }

  /* ================================================================ */
  /* Strain rosette tab                                                */
  /* ================================================================ */

  var rosetteState = { R: null };

  function rosetteType() {
    var r = document.querySelector('input[name="rtype"]:checked');
    return r ? r.value : 'rectangular';
  }

  function updateRosetteLabels() {
    var ang = C.ROSETTES[rosetteType()].angles;
    $('lblA').innerHTML = '\u03B5<sub>a</sub> (' + ang[0] + '\u00B0)';
    $('lblB').innerHTML = '\u03B5<sub>b</sub> (' + ang[1] + '\u00B0)';
    $('lblC').innerHTML = '\u03B5<sub>c</sub> (' + ang[2] + '\u00B0)';
  }

  function updateRosette() {
    var type = rosetteType();
    var rd = [readNum('ea'), readNum('eb'), readNum('ec')];
    var E = readNum('young'), nu = readNum('poisson'), th = readNum('rTheta');
    var v = C.validateRosetteInputs(rd, E, nu);
    var errs = v.errors.slice();
    if (!isFinite(th)) { errs.push('Enter a numeric direction θ.'); }
    var box = $('rosetteAlert'), wbox = $('rosetteWarn');
    if (errs.length) {
      box.textContent = errs.join(' ');
      box.hidden = false;
      wbox.hidden = true;
      return;
    }
    box.hidden = true;
    if (v.warnings.length) { wbox.textContent = v.warnings.join(' '); wbox.hidden = false; } else { wbox.hidden = true; }

    var R = C.analyzeRosetteMicro(type, rd, E, nu);
    rosetteState.R = R;
    var st = R.strain, S = R.stress;
    var me = 1e6;
    var at = C.strainAt(st.ex, st.ey, st.gxy, th);
    var iso = st.isotropic;
    var dp = 3;

    renderTable($('rosetteResults'), [
      {
        title: 'Strain components (x\u2013y axes)', rows: [
          { sym: '\u03B5<sub>x</sub> <span class="note">(normal)</span>', val: fmt(st.ex * me, dp), unit: '\u03BC\u03B5', key: true },
          { sym: '\u03B5<sub>y</sub> <span class="note">(normal)</span>', val: fmt(st.ey * me, dp), unit: '\u03BC\u03B5', key: true },
          { sym: '\u03B3<sub>xy</sub> <span class="note">(engineering shear)</span>', val: fmt(st.gxy * me, dp), unit: '\u03BC\u03B5', key: true },
          { sym: '\u03B5<sub>z</sub> <span class="note">(plane stress)</span>', val: fmt(R.ez * me, dp), unit: '\u03BC\u03B5' }
        ]
      },
      {
        title: 'Principal strains', rows: [
          { sym: '\u03B5<sub>1</sub> (maximum)', val: fmt(st.e1 * me, dp), unit: '\u03BC\u03B5', key: true },
          { sym: '\u03B5<sub>2</sub> (minimum)', val: fmt(st.e2 * me, dp), unit: '\u03BC\u03B5', key: true },
          { sym: '\u03B8<sub>p1</sub> <span class="note">(gauge A to \u03B5<sub>1</sub>)</span>', val: iso ? '\u2014' : fmt(st.thetaP1, dp), unit: iso ? '' : '\u00B0' },
          { sym: '\u03B8<sub>p2</sub> <span class="note">(\u03B5<sub>2</sub> direction)</span>', val: iso ? '\u2014' : fmt(st.thetaP2, dp), unit: iso ? '' : '\u00B0' },
          { sym: '\u03B3<sub>max</sub> <span class="note">(in-plane)</span>', val: fmt(st.gammaMax * me, dp), unit: '\u03BC\u03B5' }
        ]
      },
      {
        title: 'Stress components (plane stress)', rows: [
          { sym: '\u03C3<sub>x</sub>', val: fmt(S.sx, dp), unit: 'MPa', key: true },
          { sym: '\u03C3<sub>y</sub>', val: fmt(S.sy, dp), unit: 'MPa', key: true },
          { sym: '\u03C4<sub>xy</sub> <span class="note">(= G\u03B3<sub>xy</sub>, G = ' + fmt(S.G / 1000, 2) + ' GPa)</span>', val: fmt(S.txy, dp), unit: 'MPa', key: true }
        ]
      },
      {
        title: 'Principal stresses', rows: [
          { sym: '\u03C3<sub>1</sub> (maximum)', val: fmt(S.s1, dp), unit: 'MPa', key: true },
          { sym: '\u03C3<sub>2</sub> (minimum)', val: fmt(S.s2, dp), unit: 'MPa', key: true },
          { sym: '\u03B8<sub>p</sub> <span class="note">(same axes as strain)</span>', val: iso ? '\u2014' : fmt(S.thetaP1, dp), unit: iso ? '' : '\u00B0' },
          { sym: '\u03C4<sub>max</sub> <span class="note">(in-plane)</span>', val: fmt(S.tauMax, dp), unit: 'MPa' },
          { sym: 'von Mises <span class="note">(plane stress)</span>', val: fmt(S.vonMises, dp), unit: 'MPa' }
        ]
      },
      {
        title: 'Direction \u03B8 = ' + fmt(th, 2) + '\u00B0 (strain circle)', rows: [
          { sym: '\u03B5<sub>\u03B8</sub>', val: fmt(at.e * me, dp), unit: '\u03BC\u03B5' },
          { sym: '\u03B3<sub>\u03B8</sub> <span class="note">(shear, \u03B8 / \u03B8+90\u00B0 axes)</span>', val: fmt(at.g * me, dp), unit: '\u03BC\u03B5' }
        ]
      },
      {
        title: 'Self-check', rows: [
          { sym: 'Max gauge reconstruction error', val: R.gaugeResidual * me < 1e-9 ? '0' : fmt(R.gaugeResidual * me, 6), unit: '\u03BC\u03B5' }
        ]
      }
    ]);

    $('rThetaSlider').value = Math.max(-90, Math.min(90, C.wrap90(th)));

    // strain Mohr's circle, in microstrain
    var cMe = st.center * me, RMe = st.radius * me;
    var Xs = { s: st.ex * me, t: st.gxy * me / 2 };
    var Ys = { s: st.ey * me, t: -st.gxy * me / 2 };
    var extra = R.angles.map(function (ang, i) {
      var g = C.strainAt(st.ex, st.ey, st.gxy, ang);
      return { s: g.e * me, t: g.gHalf * me, label: ['A', 'B', 'C'][i] + ' (' + ang + '\u00B0)' };
    });
    drawMohr({
      svg: $('strainMohrSvg'), c: cMe, R: RMe, isotropic: iso,
      X: Xs, Y: Ys, P: { s: at.e * me, t: at.gHalf * me }, Pperp: { s: at.ePerp * me, t: -at.gHalf * me },
      theta: th, thetaP1: st.thetaP1, dp: 2,
      names: { s: '\u03B5', t: '\u03B3/2', p1: '\u03B5\u2081', p2: '\u03B5\u2082', tmax: '\u03B3max/2', thetaP: '\u03B8p', degenerate: 'R = 0: isotropic strain state (a single point)' },
      axisS: 'Normal strain \u03B5 [\u03BC\u03B5]',
      axisT: 'Half engineering shear strain \u03B3/2 [\u03BC\u03B5] \u2014 positive downward',
      extra: extra,
      readout: [
        '\u03B8 = ' + fmt(th, 2) + '\u00B0   (2\u03B8 = ' + fmt(2 * th, 2) + '\u00B0 on the circle)',
        'P: \u03B5\u03B8 = ' + fmt(at.e * me, 3) + ',  \u03B3\u03B8/2 = ' + fmt(at.gHalf * me, 3)
      ],
      onDrag: function (newTheta) { $('rTheta').value = newTheta; updateRosette(); }
    });

    drawRosette(R, th);
  }

  /* ================================================================ */
  /* Validation tab                                                    */
  /* ================================================================ */

  function describeInputs(c) {
    var i = c.inputs;
    if (c.group === 'stress') {
      return '\u03C3x = ' + i.sx + ',  \u03C3y = ' + i.sy + ',  \u03C4xy = ' + i.txy + ' MPa;   plane \u03B8 = ' + i.theta + '\u00B0';
    }
    var ang = C.ROSETTES[i.type].angles;
    return C.ROSETTES[i.type].label + ':  \u03B5a(' + ang[0] + '\u00B0) = ' + i.readings[0] + ',  \u03B5b(' + ang[1] + '\u00B0) = ' + i.readings[1] +
      ',  \u03B5c(' + ang[2] + '\u00B0) = ' + i.readings[2] + ' \u03BC\u03B5;   E = ' + i.E + ' GPa;   \u03BD = ' + i.nu;
  }

  function renderValidation() {
    var evals = V.evaluateAll(C);
    var host = $('validationCases');
    host.innerHTML = '';
    var totalChecks = 0, totalPass = 0, okCases = 0;

    V.CASES.forEach(function (c, idx) {
      var ev = evals[idx];
      totalChecks += ev.total; totalPass += ev.passed; if (ev.ok) { okCases++; }
      var card = document.createElement('article');
      card.className = 'card case';
      var rows = ev.rows.map(function (r) {
        return '<tr><td>' + escapeHtml(r.label) + '</td>' +
          '<td class="n">' + fmt(r.expected, 3) + ' ' + escapeHtml(r.unit) + '</td>' +
          '<td class="n">' + fmt(r.computed, 3) + ' ' + escapeHtml(r.unit) + '</td>' +
          '<td class="n">' + (r.diff < 5e-10 ? '0' : r.diff.toExponential(1)) + '</td>' +
          '<td class="n">\u00B1' + r.tol + '</td>' +
          '<td><span class="pill ' + (r.ok ? 'ok' : 'bad') + '">' + (r.ok ? 'PASS' : 'FAIL') + '</span></td></tr>';
      }).join('');
      var steps = c.steps.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('');
      card.innerHTML =
        '<div class="case-head"><h3 class="case-title">' + escapeHtml(c.title) + '</h3>' +
        '<span class="pill ' + (ev.ok ? 'ok' : 'bad') + '">' + ev.passed + '/' + ev.total + ' checks passed</span></div>' +
        '<p class="hint">' + escapeHtml(c.purpose) + '</p>' +
        '<div class="inputs">Inputs: ' + escapeHtml(describeInputs(c)) + '</div>' +
        '<details><summary>Hand calculation (working)</summary><ol class="steps">' + steps + '</ol></details>' +
        '<div class="scroll-x"><table class="checks"><thead><tr><th>Quantity</th><th class="n">Hand calc (expected)</th><th class="n">Application (computed)</th><th class="n">|difference|</th><th class="n">Tolerance</th><th>Result</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="btn-row"><button type="button" class="btn" data-load-case="' + c.id + '">Load these inputs into the calculator</button></div>';
      host.appendChild(card);
    });

    var summary = $('validationSummary');
    var allOk = okCases === V.CASES.length;
    var nStress = V.CASES.filter(function (c) { return c.group === 'stress'; }).length;
    var nRos = V.CASES.length - nStress;
    summary.innerHTML =
      '<span class="pill ' + (allOk ? 'ok' : 'bad') + '">' + okCases + '/' + V.CASES.length + ' scenarios passed</span>' +
      '<span class="pill ' + (allOk ? 'ok' : 'bad') + '">' + totalPass + '/' + totalChecks + ' individual checks within tolerance</span>' +
      '<span class="pill neutral">' + nStress + ' 2D-stress cases</span>' +
      '<span class="pill neutral">' + nRos + ' rosette cases (rectangular + delta)</span>';

    var chip = $('validationChip');
    chip.classList.toggle('ok', allOk);
    chip.classList.toggle('bad', !allOk);
    $('validationChipText').textContent = allOk
      ? 'Validation: ' + totalPass + '/' + totalChecks + ' checks pass'
      : 'Validation: ' + (totalChecks - totalPass) + ' checks FAIL';

    host.querySelectorAll('[data-load-case]').forEach(function (b) {
      b.addEventListener('click', function () { loadCase(b.getAttribute('data-load-case')); });
    });
  }

  function loadCase(id) {
    var c = V.CASES.filter(function (x) { return x.id === id; })[0];
    if (!c) { return; }
    var i = c.inputs;
    if (c.group === 'stress') {
      $('stressUnit').value = 'MPa';
      $('sx').value = i.sx; $('sy').value = i.sy; $('txy').value = i.txy; $('theta').value = i.theta;
      updateStress();
      showTab('stress');
    } else {
      document.querySelector('input[name="rtype"][value="' + i.type + '"]').checked = true;
      updateRosetteLabels();
      $('ea').value = i.readings[0]; $('eb').value = i.readings[1]; $('ec').value = i.readings[2];
      $('young').value = i.E; $('poisson').value = i.nu; $('rTheta').value = 0;
      updateRosette();
      showTab('rosette');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================================================================ */
  /* Tabs                                                              */
  /* ================================================================ */

  var TABS = ['stress', 'rosette', 'validation', 'theory'];

  function showTab(name) {
    if (TABS.indexOf(name) < 0) { name = 'stress'; }
    TABS.forEach(function (t) {
      var sel = t === name;
      var tab = $('tab-' + t);
      tab.setAttribute('aria-selected', sel ? 'true' : 'false');
      tab.tabIndex = sel ? 0 : -1;
      $('panel-' + t).hidden = !sel;
    });
    if (location.hash !== '#' + name) { history.replaceState(null, '', '#' + name); }
  }

  /* ================================================================ */
  /* Wiring                                                            */
  /* ================================================================ */

  function init() {
    // tabs
    document.querySelectorAll('[role="tab"]').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
      b.addEventListener('keydown', function (e) {
        var i = TABS.indexOf(b.getAttribute('data-tab'));
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          var n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
          showTab(n); $('tab-' + n).focus(); e.preventDefault();
        }
      });
    });
    window.addEventListener('hashchange', function () { showTab(location.hash.replace('#', '')); });

    // stress inputs
    ['sx', 'sy', 'txy', 'theta'].forEach(function (id) { $(id).addEventListener('input', updateStress); });
    $('stressUnit').addEventListener('change', updateStress);
    $('thetaSlider').addEventListener('input', function () { $('theta').value = $('thetaSlider').value; updateStress(); });

    document.querySelectorAll('[data-theta]').forEach(function (b) {
      b.addEventListener('click', function () {
        var A = stressState.A; if (!A) { return; }
        var k = b.getAttribute('data-theta');
        setTheta(k === 'p1' ? A.thetaP1 : k === 'p2' ? A.thetaP2 : k === 's' ? A.thetaS1 : 0);
      });
    });
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-preset').split(',').map(Number);
        $('sx').value = p[0]; $('sy').value = p[1]; $('txy').value = p[2]; $('theta').value = p[3];
        updateStress();
      });
    });

    // rosette inputs
    ['ea', 'eb', 'ec', 'young', 'poisson', 'rTheta'].forEach(function (id) { $(id).addEventListener('input', updateRosette); });
    document.querySelectorAll('input[name="rtype"]').forEach(function (r) {
      r.addEventListener('change', function () { updateRosetteLabels(); updateRosette(); });
    });
    $('rThetaSlider').addEventListener('input', function () { $('rTheta').value = $('rThetaSlider').value; updateRosette(); });
    document.querySelectorAll('[data-material]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-material').split(',');
        $('young').value = p[0]; $('poisson').value = p[1]; updateRosette();
      });
    });
    document.querySelectorAll('[data-rpreset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-rpreset').split('|');
        document.querySelector('input[name="rtype"][value="' + p[0] + '"]').checked = true;
        updateRosetteLabels();
        var r = p[1].split(',');
        $('ea').value = r[0]; $('eb').value = r[1]; $('ec').value = r[2];
        $('young').value = p[2]; $('poisson').value = p[3];
        updateRosette();
      });
    });
    $('sendToStress').addEventListener('click', function () {
      var R = rosetteState.R; if (!R) { return; }
      $('stressUnit').value = 'MPa';
      $('sx').value = round6(R.stress.sx); $('sy').value = round6(R.stress.sy); $('txy').value = round6(R.stress.txy);
      $('theta').value = 0;
      updateStress();
      showTab('stress');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    enableMohrDrag($('mohrSvg'));
    enableMohrDrag($('strainMohrSvg'));

    updateRosetteLabels();
    updateStress();
    updateRosette();
    renderValidation();
    showTab(location.hash.replace('#', '') || 'stress');
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
}());
