/* STSIM graphs: draws the graph descriptions produced by the engine as inline SVG
   in a plain scheme similar to the default graphs students see in class (5.5 x 4 in, 1000 x 727 units).
   Pure string output, no DOM. */
(function (root, factory) {
  var mod = factory(typeof module === 'object' && module.exports ? require('./stsim-num.js') : (root.STSIM && root.STSIM.num));
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else { root.STSIM = root.STSIM || {}; root.STSIM.graph = mod; }
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  var W = 1000, H = 727;
  var PCOL = ['#1a476f', '#90353b', '#55752f', '#e37e00', '#6e8e84', '#c10534', '#938dd2', '#cac27e', '#a0522d', '#7b92a8'];
  var PFILL = ['#8da3b7', '#c89a9d', '#aabb97', '#f1bf80', '#b7c7c2', '#e08299', '#c9c6e9', '#e5e1bf', '#d0a996', '#bdc9d4'];
  var BG = '#eaf2f3', GRID = '#eaf2f3', FONT = 'Arial,Helvetica,sans-serif';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function f1(x) { return Math.round(x * 10) / 10; }
  function isM(x) { return x === null || x === undefined || x !== x; }

  /* axis labels: Stata's natscale, or calendar steps for %t formats */
  function axisTicks(lo, hi, fmt) {
    var m = /^%t([wq])/.exec(fmt || '');
    if (m) {
      var cand = m[1] === 'q' ? [1, 2, 4, 6, 8, 12, 20, 40, 80, 200] : [1, 2, 4, 13, 26, 52, 104, 260, 520, 1040, 2600];
      var raw = (hi - lo) / 5, step = cand.filter(function (c) { return c >= raw * 0.9; })[0] || cand[cand.length - 1];
      var start = m[1] === 'q' ? Math.floor(lo / 4) * 4 : Math.floor(lo / step) * step;
      var ticks = [];
      for (var t = start; t <= hi + step - 1e-9; t += step) { ticks.push(t); if (t >= hi) break; }
      var last = ticks[ticks.length - 1];
      if (ticks.length > 2 && last > hi && (hi - ticks[ticks.length - 2]) <= 0.085 * (hi - lo)) ticks.pop();
      return ticks;
    }
    if (hi === lo) { hi = lo + 1; lo = lo - 1; }
    var s = N.natscale(lo, hi, 5), out = [];
    for (var x = s.min; x <= s.max + s.delta * 1e-6; x += s.delta) out.push(+x.toPrecision(12));
    return out;
  }
  function tickText(x, fmt, comma) {
    if (/^%t/.test(fmt || '')) return N.fmtNum(Math.round(x), fmt).trim();
    var s = N.fmtG(Math.abs(x) < 1e-12 ? 0 : x, 9).trim();
    if (comma && /^-?\d{4,}$/.test(s)) s = (x < 0 ? '-' : '') + N.commas(s.replace('-', ''));
    return s;
  }

  function frame(spec, opts) {
    // opts: hasXTitle, hasYTitle, legendItems, noXAxis
    var top = 26, right = 973, left = opts.hasYTitle ? 100 : 74, bottom = 628;
    if (opts.noXAxis) bottom = opts.legend ? 630 : 694;
    else if (!opts.hasXTitle) bottom = 650;
    if (opts.legend && !opts.noXAxis) bottom -= 64;
    if (spec.title) top += 46;
    return { left: left, right: right, top: top, bottom: bottom };
  }

  function legendSVG(items, y) {
    if (!items.length) return '';
    
    var perRow = Math.min(2, items.length), rows = Math.ceil(items.length / perRow);
    var w = 0; for (var c = 0; c < perRow; c++) w = Math.max(w, 0) + Math.max.apply(null, items.filter(function (x, i) { return i % perRow === c; }).map(function (x) { return 80 + x.label.length * 13; }));
    var h = 26 + rows * 22, x0 = (W - w) / 2, s = '';
    s += '<rect x="' + f1(x0) + '" y="' + y + '" width="' + f1(w) + '" height="' + h + '" fill="#fff" stroke="#000" stroke-width="1"/>';
    var cx = x0 + 12;
    items.forEach(function (it, i) {
      var col = i % perRow, row = Math.floor(i / perRow);
      var colx = x0 + 12 + (col === 0 ? 0 : Math.max.apply(null, items.filter(function (x, k) { return k % perRow === 0; }).map(function (x) { return 80 + x.label.length * 13; })));
      var yy = y + 23 + row * 22;
      if (it.kind === 'marker') s += '<circle cx="' + f1(colx + 18) + '" cy="' + yy + '" r="6" fill="' + it.color + '"/>';
      else if (it.kind === 'box') s += '<rect x="' + f1(colx) + '" y="' + (yy - 10) + '" width="44" height="20" fill="' + it.fill + '" stroke="' + it.color + '" stroke-width="2"/>';
      else s += '<line x1="' + f1(colx) + '" y1="' + yy + '" x2="' + f1(colx + 44) + '" y2="' + yy + '" stroke="' + it.color + '" stroke-width="2"/>';
      s += '<text x="' + f1(colx + 56) + '" y="' + (yy + 7) + '" font-size="24" fill="#000">' + esc(it.label) + '</text>';
    });
    return s;
  }

  function axes(fr, xs, ys, xticks, yticks, xfmt, yfmt, opt) {
    var s = '';
    var X = function (v) { return fr.left + 15 + (v - xs[0]) / (xs[1] - xs[0]) * (fr.right - fr.left - 30); };
    var Y = function (v) { return fr.bottom - 15 - (v - ys[0]) / (ys[1] - ys[0]) * (fr.bottom - fr.top - 30); };
    s += '<rect x="' + fr.left + '" y="' + fr.top + '" width="' + (fr.right - fr.left) + '" height="' + (fr.bottom - fr.top) + '" fill="#fff"/>';
    yticks.forEach(function (t) {
      var y = f1(Y(t));
      s += '<line x1="' + fr.left + '" y1="' + y + '" x2="' + fr.right + '" y2="' + y + '" stroke="' + GRID + '" stroke-width="2"/>';
      s += '<line x1="' + (fr.left - 8) + '" y1="' + y + '" x2="' + fr.left + '" y2="' + y + '" stroke="#000" stroke-width="1"/>';
      s += '<text transform="translate(' + (fr.left - 14) + ',' + y + ') rotate(-90)" text-anchor="middle" font-size="24" fill="#000">' + esc(tickText(t, yfmt, opt.ycomma)) + '</text>';
    });
    s += '<line x1="' + fr.left + '" y1="' + fr.top + '" x2="' + fr.left + '" y2="' + fr.bottom + '" stroke="#000" stroke-width="1.2"/>';
    if (!opt.noXAxis) {
      xticks.forEach(function (t) {
        var x = f1(X(t));
        s += '<line x1="' + x + '" y1="' + fr.bottom + '" x2="' + x + '" y2="' + (fr.bottom + 8) + '" stroke="#000" stroke-width="1"/>';
        s += '<text x="' + x + '" y="' + (fr.bottom + 30) + '" text-anchor="middle" font-size="24" fill="#000">' + esc(tickText(t, xfmt, false)) + '</text>';
      });
    }
    s += '<line x1="' + fr.left + '" y1="' + fr.bottom + '" x2="' + fr.right + '" y2="' + fr.bottom + '" stroke="#000" stroke-width="1.2"/>';
    return { svg: s, X: X, Y: Y };
  }
  function range(vals, extra) {
    var lo = Infinity, hi = -Infinity;
    vals.forEach(function (v) { if (!isM(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } });
    (extra || []).forEach(function (v) { if (!isM(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } });
    if (lo === Infinity) { lo = 0; hi = 1; }
    return [lo, hi];
  }
  function scaleWith(dataRange, ticks) { return [Math.min(dataRange[0], ticks[0]), Math.max(dataRange[1], ticks[ticks.length - 1])]; }

  function titleSVG(spec) {
    if (!spec.title) return '';
    return '<text x="' + (W / 2) + '" y="50" text-anchor="middle" font-size="27" fill="#1a476f">' + esc(spec.title) + '</text>';
  }
  function wrap(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="st-graph-svg" font-family="' + FONT + '" role="img">' +
      '<rect width="' + W + '" height="' + H + '" fill="' + BG + '"/>' + inner + '</svg>';
  }

  function renderTwoway(spec) {
    var plots = spec.plots, xsAll = [], ysAll = [];
    plots.forEach(function (p) { xsAll = xsAll.concat(p.x); ysAll = ysAll.concat(p.y.filter(function (v) { return !isM(v); })); });
    var yl = (spec.yline || []).filter(function (v) { return !isM(v); });
    var xr = range(xsAll, spec.xline || []), yr = range(ysAll, yl);
    var xfmt = plots[0].xfmt || '%9.0g', yfmt = plots.length === 1 ? (plots[0].yfmt || '%9.0g') : '%9.0g';
    var xt = axisTicks(xr[0], xr[1], xfmt), yt = axisTicks(yr[0], yr[1], /^%t/.test(yfmt) ? yfmt : '%9.0g');
    var labels = plots.filter(function (p) { return !p.diag && !p.nolegend; }).map(function (p) { return p.ytitle; });
    var sameY = labels.every(function (l) { return l === labels[0]; });
    var legendOn = !spec.legendOff && !/off/.test(spec.legend || '') && labels.length > 1;
    var ytitle = spec.ytitleOpt !== undefined ? spec.ytitleOpt : (sameY || !legendOn ? labels[0] : '');
    var xtitle = spec.xtitleOpt !== undefined ? spec.xtitleOpt : (plots[0].xtitle || '');
    var items = [];
    var fr = frame(spec, { hasYTitle: !!ytitle, hasXTitle: !!xtitle, legend: legendOn });
    var A = axes(fr, scaleWith(xr, xt), scaleWith(yr, yt), xt, yt, xfmt, yfmt, {});
    var s = A.svg, k = 0;
    plots.forEach(function (p) {
      var col = p.color || (p.diag ? '#90353b' : PCOL[k % PCOL.length]);
      if (p.type === 'pcarrow') {
        var x1 = A.X(p.x[0]), y1 = A.Y(p.y[0]), x2 = A.X(p.x[1]), y2 = A.Y(p.y[1]), ang = Math.atan2(y2 - y1, x2 - x1), L = 16;
        s += '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" stroke="' + col + '" stroke-width="2"/>';
        s += '<path d="M' + f1(x2) + ' ' + f1(y2) + 'L' + f1(x2 - L * Math.cos(ang - 0.45)) + ' ' + f1(y2 - L * Math.sin(ang - 0.45)) + 'L' + f1(x2 - L * Math.cos(ang + 0.45)) + ' ' + f1(y2 - L * Math.sin(ang + 0.45)) + 'Z" fill="' + col + '"/>';
        if (p.mlabel) {   /* marker label at the tail (or head), placed by its clock position (default 3 o'clock) */
          var lx = p.head ? x2 : x1, ly = p.head ? y2 : y1, pos = p.mlabpos === undefined ? 3 : p.mlabpos, an = pos * Math.PI / 6, d = pos === 0 ? 0 : 10;
          var tx = lx + d * Math.sin(an), ty = ly - d * Math.cos(an) + 8, anc = pos === 0 || pos === 6 || pos === 12 ? 'middle' : pos < 6 ? 'start' : 'end';
          s += '<text x="' + f1(tx) + '" y="' + f1(ty) + '" text-anchor="' + anc + '" font-size="22" fill="' + col + '">' + esc(p.mlabel) + '</text>';
        }
        return;
      }
      if (p.type === 'scatter') {
        var pts = '';
        for (var i = 0; i < p.x.length; i++) if (!isM(p.y[i]) && !isM(p.x[i])) pts += '<circle cx="' + f1(A.X(p.x[i])) + '" cy="' + f1(A.Y(p.y[i])) + '" r="6"/>';
        s += '<g fill="' + col + '">' + pts + '</g>';
        items.push({ kind: 'marker', color: col, label: p.label });
      } else {
        var d = '', pen = false;
        for (var j = 0; j < p.x.length; j++) {
          if (isM(p.y[j]) || isM(p.x[j])) { pen = false; continue; }
          d += (pen ? 'L' : 'M') + f1(A.X(p.x[j])) + ' ' + f1(A.Y(p.y[j]));
          pen = true;
        }
        s += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round"/>';
        if (p.type === 'connected') { var pts2 = ''; for (var q = 0; q < p.x.length; q++) if (!isM(p.y[q])) pts2 += '<circle cx="' + f1(A.X(p.x[q])) + '" cy="' + f1(A.Y(p.y[q])) + '" r="6"/>'; s += '<g fill="' + col + '">' + pts2 + '</g>'; }
        if (!p.diag) items.push({ kind: 'line', color: col, label: p.label });
      }
      if (!p.diag) k++;
    });
    (spec.texts || []).forEach(function (t) { s += '<text x="' + f1(A.X(t.x)) + '" y="' + f1(A.Y(t.y) + 8) + '" text-anchor="middle" font-size="22" fill="#000">' + esc(t.s) + '</text>'; });
    (spec.yline || []).forEach(function (v) { if (!isM(v)) s += '<line x1="' + fr.left + '" y1="' + f1(A.Y(v)) + '" x2="' + fr.right + '" y2="' + f1(A.Y(v)) + '" stroke="#000" stroke-width="1.2"/>'; });
    (spec.xline || []).forEach(function (v) { if (!isM(v)) s += '<line x1="' + f1(A.X(v)) + '" y1="' + fr.top + '" x2="' + f1(A.X(v)) + '" y2="' + fr.bottom + '" stroke="#000" stroke-width="1.2"/>'; });
    if (ytitle) s += '<text transform="translate(' + (fr.left - 48) + ',' + f1((fr.top + fr.bottom) / 2) + ') rotate(-90)" text-anchor="middle" font-size="24" fill="#000">' + esc(ytitle) + '</text>';
    if (xtitle) s += '<text x="' + f1((fr.left + fr.right) / 2) + '" y="' + (fr.bottom + 56) + '" text-anchor="middle" font-size="24" fill="#000">' + esc(xtitle) + '</text>';
    if (legendOn) s += legendSVG(items, fr.bottom + 82);
    if (spec.note) s += '<text x="20" y="' + (H - 12) + '" font-size="16" fill="#000">' + esc(spec.note) + '</text>';
    return wrap(titleSVG(spec) + s);
  }

  function renderHist(spec) {
    var Hd = spec.H, n = Hd.n, w = Hd.width, sc = spec.scale;
    var hs = Hd.counts.map(function (c) { return sc === 'freq' ? c : sc === 'frac' ? c / n : sc === 'pct' ? 100 * c / n : c / (n * w); });
    var mult = sc === 'freq' ? n * w : sc === 'frac' ? w : sc === 'pct' ? 100 * w : 1;
    var x0 = Hd.start, x1 = Hd.start + Hd.bins * w, curve = null;
    if (spec.normal) {
      curve = { x: [], y: [] };
      for (var i = 0; i < 200; i++) { var x = Hd.min + (Hd.max - Hd.min) * i / 199; curve.x.push(x); curve.y.push(mult * N.normalden(x, Hd.mean, Hd.sd)); }
    }
    var yr = range(hs.concat(curve ? curve.y : []), [0]);
    var xt = axisTicks(x0, x1, spec.xfmt), yt = axisTicks(0, yr[1], '%9.0g');
    var ytitle = spec.ytitleOpt !== undefined ? spec.ytitleOpt : { freq: 'Frequency', frac: 'Fraction', pct: 'Percent', dens: 'Density' }[sc];
    var xtitle = spec.xtitleOpt !== undefined ? spec.xtitleOpt : spec.xtitle;
    var fr = frame(spec, { hasYTitle: true, hasXTitle: !!xtitle });
    var A = axes(fr, scaleWith([x0, x1], xt), scaleWith([0, yr[1]], yt), xt, yt, spec.xfmt, '%9.0g', {});
    var s = A.svg, bars = '';
    hs.forEach(function (h, k) {
      var xa = A.X(x0 + k * w), xb = A.X(x0 + (k + 1) * w), ya = A.Y(h), yb = A.Y(0);
      if (h > 0) bars += '<rect x="' + f1(xa) + '" y="' + f1(ya) + '" width="' + f1(xb - xa) + '" height="' + f1(yb - ya) + '"/>';
      if (spec.addlabels && h > 0) s += '<text x="' + f1((xa + xb) / 2) + '" y="' + f1(ya - 6) + '" text-anchor="middle" font-size="14" fill="#000">' + esc(N.fmtG(h, 9).trim()) + '</text>';
    });
    s = A.svg + '<g fill="#cac27e" stroke="#d7d29e" stroke-width="1.5">' + bars + '</g>' + s.slice(A.svg.length);
    if (curve) { var d = ''; curve.x.forEach(function (x, k) { d += (k ? 'L' : 'M') + f1(A.X(x)) + ' ' + f1(A.Y(curve.y[k])); }); s += '<path d="' + d + '" fill="none" stroke="#2d6d66" stroke-width="2"/>'; }
    s += '<text transform="translate(' + (fr.left - 48) + ',' + f1((fr.top + fr.bottom) / 2) + ') rotate(-90)" text-anchor="middle" font-size="24" fill="#000">' + esc(ytitle) + '</text>';
    if (xtitle) s += '<text x="' + f1((fr.left + fr.right) / 2) + '" y="' + (fr.bottom + 56) + '" text-anchor="middle" font-size="24" fill="#000">' + esc(xtitle) + '</text>';
    return wrap(titleSVG(spec) + s);
  }

  function renderBox(spec) {
    var boxes = spec.boxes, vals = [];
    boxes.forEach(function (b) { vals.push(b.lo, b.hi); vals = vals.concat(b.out); });
    var yr = range(vals), yt = axisTicks(yr[0], yr[1], '%9.0g');
    var legendOn = spec.nvars > 1;
    var hasGroups = !!spec.over;
    var fr = frame(spec, { hasYTitle: !!spec.ytitle, hasXTitle: hasGroups, noXAxis: !hasGroups, legend: legendOn });
    if (hasGroups) fr.bottom = legendOn ? 600 : 664;
    var A = axes(fr, [0, 1], scaleWith(yr, yt), [], yt, '', '%9.0g', { noXAxis: true, ycomma: true });
    var s = A.svg, nb = boxes.length, slot = (fr.right - fr.left) / nb, items = [], seen = {};
    boxes.forEach(function (b, i) {
      var col = PCOL[b.k % PCOL.length], fill = PFILL[b.k % PFILL.length];
      var cx = fr.left + slot * (i + 0.5), bw = slot * (spec.over ? 0.5 : 0.62);
      var yq1 = A.Y(b.q1), yq3 = A.Y(b.q3), ym = A.Y(b.med), ylo = A.Y(b.lo), yhi = A.Y(b.hi);
      s += '<line x1="' + f1(cx) + '" y1="' + f1(yq3) + '" x2="' + f1(cx) + '" y2="' + f1(yhi) + '" stroke="' + col + '" stroke-width="2"/>';
      s += '<line x1="' + f1(cx) + '" y1="' + f1(yq1) + '" x2="' + f1(cx) + '" y2="' + f1(ylo) + '" stroke="' + col + '" stroke-width="2"/>';
      s += '<line x1="' + f1(cx - bw / 3) + '" y1="' + f1(yhi) + '" x2="' + f1(cx + bw / 3) + '" y2="' + f1(yhi) + '" stroke="' + col + '" stroke-width="2"/>';
      s += '<line x1="' + f1(cx - bw / 3) + '" y1="' + f1(ylo) + '" x2="' + f1(cx + bw / 3) + '" y2="' + f1(ylo) + '" stroke="' + col + '" stroke-width="2"/>';
      s += '<rect x="' + f1(cx - bw / 2) + '" y="' + f1(yq3) + '" width="' + f1(bw) + '" height="' + f1(Math.max(1, yq1 - yq3)) + '" fill="' + fill + '" stroke="' + col + '" stroke-width="2"/>';
      s += '<line x1="' + f1(cx - bw / 2) + '" y1="' + f1(ym) + '" x2="' + f1(cx + bw / 2) + '" y2="' + f1(ym) + '" stroke="' + col + '" stroke-width="2"/>';
      b.out.forEach(function (v) { s += '<circle cx="' + f1(cx) + '" cy="' + f1(A.Y(v)) + '" r="5.5" fill="' + col + '"/>'; });
      if (hasGroups && (b.k === 0)) s += '<text x="' + f1(cx + (spec.nvars - 1) * slot / 2) + '" y="' + (fr.bottom + 28) + '" text-anchor="middle" font-size="24" fill="#000">' + esc(b.group) + '</text>';
      if (!seen[b.var]) { seen[b.var] = 1; items.push({ kind: 'box', color: col, fill: fill, label: b.label }); }
    });
    if (spec.ytitle) s += '<text transform="translate(' + (fr.left - 48) + ',' + f1((fr.top + fr.bottom) / 2) + ') rotate(-90)" text-anchor="middle" font-size="24" fill="#000">' + esc(spec.ytitle) + '</text>';
    if (hasGroups) s += '<text x="' + f1((fr.left + fr.right) / 2) + '" y="' + (fr.bottom + 58) + '" text-anchor="middle" font-size="16" fill="#000"></text>';
    if (legendOn) s += legendSVG(items, (hasGroups ? fr.bottom + 46 : fr.bottom + 16));
    return wrap(titleSVG(spec) + s);
  }

  function render(spec) {
    if (!spec) return '';
    if (spec.kind === 'hist') return renderHist(spec);
    if (spec.kind === 'box') return renderBox(spec);
    return renderTwoway(spec);
  }
  return { render: render, axisTicks: axisTicks };
});
