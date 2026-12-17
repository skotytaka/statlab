/* STSIM 1.6.0 — a Stata 13 simulator for the study books: the engine (no DOM).
   Built by build/make_engine.js from src/ (num.js, core.js, stats.js, graph.js, exercise.js); edit the sources, not this file.
   Node: require('./stsim-engine.js') (loads ./stsim-data.js). Browser: load stsim-data.js first; the engine is window.STSIM.
   The exercise JSON and the API are documented at the top of src/exercise.js. */
(function (G, isNode) {
  var NS = { STSIM: { data: isNode ? require('./stsim-data.js') : (G.STSIM && G.STSIM.data) || {} } };
/* ---- src/num.js ---- */
(function (module, self) {
/* STSIM numerics: Stata number formats, probability distributions, dates,
   linear algebra. No DOM. Part of the Stata simulator (stsim-engine.js). */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else { root.STSIM = root.STSIM || {}; root.STSIM.num = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MISS = NaN;
  function isMiss(x) { return typeof x !== 'number' || x !== x; }

  /* ------------------------------------------------------------------ */
  /* Number formats (%w.0g, %w.df, %w.de, %w.0fc ...), matched to Stata 13 */
  /* ------------------------------------------------------------------ */
  function padL(s, w) { s = String(s); while (s.length < w) s = ' ' + s; return s; }
  function padR(s, w) { s = String(s); while (s.length < w) s += ' '; return s; }
  function stripZeros(s) {
    if (s.indexOf('.') < 0 || /e/.test(s)) return s;
    s = s.replace(/0+$/, '');
    if (s.charAt(s.length - 1) === '.') s = s.slice(0, -1);
    return s;
  }
  function expForm(ax, m) {
    var s = ax.toExponential(m);              // 1.23e+7
    var p = s.split('e');
    var e = parseInt(p[1], 10);
    var es = Math.abs(e) < 10 ? '0' + Math.abs(e) : String(Math.abs(e));
    return p[0] + 'e' + (e < 0 ? '-' : '+') + es;
  }
  /* Stata's %g rounds the scaled value (x*10^d + .5), not the exact binary value */
  function roundFixed(ax, dec) {
    if (dec > 15) return ax.toFixed(dec);
    var p = Math.pow(10, dec), r = Math.floor(ax * p + 0.5) / p;
    /* a tie made by x·10^dec (…499999 + 0.5 = …5 exactly) rounds as the exact decimal value of x does */
    var ex = ax.toFixed(dec);
    if (Math.abs(r - Number(ex)) > 0.5 / p) return ex;
    if (r !== Number(ex) && Math.abs(ax * p - Math.round(ax * p)) > 0.4999999) return ex;
    return r.toFixed(dec);
  }
  /* content of %w.0g without padding (sign included) */
  function gCore(x, w) {
    if (isMiss(x)) return '.';
    if (x === 0) return '0';
    var neg = x < 0, ax = Math.abs(x), s = null;
    var avail = w - 1;
    if (ax >= 1) {
      var intd = Math.floor(Math.log10(ax)) + 1;
      if (intd <= w - 2) {
        var dec = w - 2 - intd;
        if (intd + dec > 17) dec = Math.max(0, 17 - intd);
        var t = roundFixed(ax, dec);
        var ip = t.split('.')[0];
        if (ip.length <= w - 2) s = stripZeros(t);
      }
    } else {
      var z = -Math.floor(Math.log10(ax)) - 1;          // leading zeros after the point
      if (z <= 4 && (w - 2 - z) >= 2) {
        var dec2 = w - 2;
        if (dec2 - z > 17) dec2 = z + 17;
        var t2 = roundFixed(ax, dec2);
        if (t2.charAt(0) === '1') { s = '1'; }
        else { s = stripZeros(t2).replace(/^0\./, '.'); if (s === '0') s = null; }
      }
    }
    if (s === null) {
      var m = Math.max(1, w - 7);
      s = expForm(ax, m);
      return (neg ? '-' : ' ') + s;
    }
    return (neg ? '-' : '') + s;
  }
  function fmtG(x, w) { return padL(gCore(x, w), w); }
  function fmtF(x, w, d) {
    if (isMiss(x)) return padL('.', w);
    var s = (x < 0 && Number((-x).toFixed(d)) !== 0 ? '-' : '') + Math.abs(x).toFixed(d);
    if (s.length > w && !(Math.abs(x) < 1 && s.replace(/^(-?)0\./, '$1.').length <= w)) return padL(gCore(x, w), w);
    return padL(s, w);
  }
  function fmtE(x, w, d) {
    if (isMiss(x)) return padL('.', w);
    var s = (x < 0 ? '-' : '') + expForm(Math.abs(x), d);
    return padL(s, w);
  }
  function commas(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtFC(x, w, d) {
    if (isMiss(x)) return padL('.', w);
    var t = Math.abs(x).toFixed(d).split('.');
    var s = (x < 0 ? '-' : '') + commas(t[0]) + (t.length > 1 ? '.' + t[1] : '');
    if (s.length > w) return fmtF(x, w, d);
    return padL(s, w);
  }
  /* Stata's display without a format: %10.0g trimmed */
  function fmtDisplay(x) { return gCore(x, 10).replace(/^ +/, ''); }

  /* parse a Stata format string */
  function parseFmt(f) {
    var m;
    if (!f) return null;
    if ((m = /^%(-?)(0?)(\d+)\.(\d+)(g|f|e)(c?)$/.exec(f))) return { kind: m[5], left: !!m[1], w: +m[3], d: +m[4], comma: !!m[6] };
    if ((m = /^%(-?)(\d+)s$/.exec(f))) return { kind: 's', left: !!m[1], w: +m[2] };
    if ((m = /^%(-?)(\d*)t([cCdwmqhy])(.*)$/.exec(f))) return { kind: 't', left: !!m[1], w: m[2] ? +m[2] : 0, unit: m[3], mask: m[4] };
    if ((m = /^%(-?)(\d+)\.(\d+)gc$/.exec(f))) return { kind: 'g', w: +m[2], d: +m[3], comma: true };
    return null;
  }
  function validFmt(f) { return !!parseFmt(f); }
  function fmtNum(x, f) {
    var p = typeof f === 'string' ? parseFmt(f) : f;
    if (!p) return fmtG(x, 9);
    var s;
    if (p.kind === 'g') { s = fmtG(x, p.w); if (p.comma && !/e/.test(s) && Math.abs(x) >= 1000) { var t = s.trim(), parts = t.split('.'), c = commas(parts[0].replace('-', '')); c = (x < 0 ? '-' : '') + c + (parts.length > 1 ? '.' + parts[1] : ''); if (c.length <= p.w - 1) s = padL(c, p.w); } }
    else if (p.kind === 'f') s = p.comma ? fmtFC(x, p.w, p.d) : fmtF(x, p.w, p.d);
    else if (p.kind === 'e') s = fmtE(x, p.w, p.d);
    else if (p.kind === 't') s = fmtDate(x, p);
    else s = fmtG(x, 9);
    if (p.left) s = padR(s.replace(/^ +/, ''), p.w || s.length);
    return s;
  }
  /* width a format occupies (for list / describe) */
  function fmtWidth(f) {
    var p = parseFmt(f);
    if (!p) return 9;
    if (p.kind === 't') return p.w || tDefaultWidth(p);
    return p.w;
  }

  /* ------------------------------------------------------------------ */
  /* Special functions and distributions                                 */
  /* ------------------------------------------------------------------ */
  var LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1;
    var a = LG[0], t = x + 7.5;
    for (var i = 1; i < 9; i++) a += LG[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function betacf(a, b, x) {
    var FPMIN = 1e-300, qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d; var h = d;
    for (var m = 1; m <= 10000; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return h;
  }
  /* regularized incomplete beta I_x(a,b) */
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var lbt = lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x);
    if (x < (a + 1) / (a + b + 2)) return Math.exp(lbt) * betacf(a, b, x) / a;
    return 1 - Math.exp(lbt) * betacf(b, a, 1 - x) / b;
  }
  /* regularized gamma P(a,x), Q(a,x) */
  function gammaP(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 0; n < 100000; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-17) break; }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    return 1 - gammaQcf(a, x);
  }
  function gammaQcf(a, x) {
    var FPMIN = 1e-300, b = x + 1 - a, c = 1 / FPMIN, d = 1 / b, h = d;
    for (var i = 1; i < 100000; i++) {
      var an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = b + an / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-17) break;
    }
    return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  function gammaQ(a, x) {
    if (x <= 0) return 1;
    if (x < a + 1) return 1 - gammaP(a, x);
    return gammaQcf(a, x);
  }
  function normal(z) {
    if (isMiss(z)) return MISS;
    if (z === Infinity) return 1; if (z === -Infinity) return 0;
    var h = 0.5 * gammaQ(0.5, z * z / 2);
    return z < 0 ? h : 1 - h;
  }
  function normalTail(z) { return normal(-z); }
  function normalden(x, m, s) {
    if (m === undefined) m = 0; if (s === undefined) s = 1;
    if (isMiss(x) || isMiss(m) || isMiss(s) || s <= 0) return MISS;
    var z = (x - m) / s;
    return Math.exp(-0.5 * z * z) / (s * Math.sqrt(2 * Math.PI));
  }
  function ttail(df, t) {
    if (isMiss(df) || isMiss(t) || df <= 0) return MISS;
    var p = 0.5 * ibeta(df / (df + t * t), df / 2, 0.5);
    return t >= 0 ? p : 1 - p;
  }
  function tcdf(df, t) { return 1 - ttail(df, t); }
  function Ftail(d1, d2, f) {
    if (isMiss(d1) || isMiss(d2) || isMiss(f) || d1 <= 0 || d2 <= 0) return MISS;
    if (f <= 0) return 1;
    return ibeta(d2 / (d2 + d1 * f), d2 / 2, d1 / 2);
  }
  function chi2tail(df, x) {
    if (isMiss(df) || isMiss(x) || df <= 0) return MISS;
    if (x <= 0) return 1;
    return gammaQ(df / 2, x / 2);
  }
  function tden(df, x) {
    if (isMiss(df) || isMiss(x) || df <= 0) return MISS;
    return Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2) - 0.5 * Math.log(df * Math.PI) - (df + 1) / 2 * Math.log(1 + x * x / df));
  }
  function Fden(d1, d2, x) {
    if (isMiss(d1) || isMiss(d2) || isMiss(x) || d1 <= 0 || d2 <= 0) return MISS;
    if (x < 0) return 0;
    if (x === 0) return d1 < 2 ? MISS : (d1 === 2 ? 1 : 0);
    return Math.exp(lgamma((d1 + d2) / 2) - lgamma(d1 / 2) - lgamma(d2 / 2) + (d1 / 2) * Math.log(d1 / d2) + (d1 / 2 - 1) * Math.log(x) - ((d1 + d2) / 2) * Math.log(1 + d1 * x / d2));
  }
  function chi2den(df, x) {
    if (isMiss(df) || isMiss(x) || df <= 0) return MISS;
    if (x < 0) return 0;
    if (x === 0) return df < 2 ? MISS : (df === 2 ? 0.5 : 0);
    return Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.log(2) - lgamma(df / 2));
  }
  /* inverse of a decreasing tail function f on (lo, hi) by bisection in double precision */
  function invertDecreasing(f, p, lo, hi) {
    // expand hi until f(hi) < p
    var it = 0;
    while (f(hi) > p && it++ < 2000) { lo = hi; hi *= 2; }
    for (var i = 0; i < 2000; i++) {
      var mid = 0.5 * (lo + hi);
      if (mid === lo || mid === hi) break;
      if (f(mid) > p) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }
  function invttail(df, p) {
    if (isMiss(df) || isMiss(p) || df <= 0 || p <= 0 || p >= 1) return MISS;
    if (p === 0.5) return 0;
    if (p > 0.5) return -invttail(df, 1 - p);
    return invertDecreasing(function (t) { return ttail(df, t); }, p, 0, 4);
  }
  function invFtail(d1, d2, p) {
    if (isMiss(d1) || isMiss(d2) || isMiss(p) || d1 <= 0 || d2 <= 0 || p <= 0 || p >= 1) return MISS;
    return invertDecreasing(function (f) { return Ftail(d1, d2, f); }, p, 0, 4);
  }
  function invchi2tail(df, p) {
    if (isMiss(df) || isMiss(p) || df <= 0 || p <= 0 || p >= 1) return MISS;
    return invertDecreasing(function (x) { return chi2tail(df, x); }, p, 0, df + 10);
  }
  function invnormal(p) {
    if (isMiss(p) || p <= 0 || p >= 1) return MISS;
    if (p === 0.5) return 0;
    if (p < 0.5) return -invnormal(1 - p);
    return invertDecreasing(function (z) { return normal(-z); }, 1 - p, 0, 4);
  }

  /* ------------------------------------------------------------------ */
  /* Dates (Stata: days since 01jan1960)                                 */
  /* ------------------------------------------------------------------ */
  var D0 = Date.UTC(1960, 0, 1);
  function mdy(m, d, y) {
    if (isMiss(m) || isMiss(d) || isMiss(y)) return MISS;
    var t = Date.UTC(y, m - 1, d);
    var dt = new Date(t);
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return MISS;
    return Math.round((t - D0) / 86400000);
  }
  function ymdOf(d) {
    var dt = new Date(D0 + Math.floor(d) * 86400000);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), dow: dt.getUTCDay() };
  }
  function yearOf(d) { return isMiss(d) ? MISS : ymdOf(d).y; }
  function doy(d) { var o = ymdOf(d); return d - mdy(1, 1, o.y) + 1; }
  function wofd(d) {
    if (isMiss(d)) return MISS;
    var y = ymdOf(d).y, w = Math.min(Math.floor((d - mdy(1, 1, y)) / 7), 51);
    return (y - 1960) * 52 + w;
  }
  function qofd(d) { if (isMiss(d)) return MISS; var o = ymdOf(d); return (o.y - 1960) * 4 + Math.floor((o.m - 1) / 3); }
  function mofd(d) { if (isMiss(d)) return MISS; var o = ymdOf(d); return (o.y - 1960) * 12 + o.m - 1; }
  function yw(y, w) { return (isMiss(y) || isMiss(w) || w < 1 || w > 52) ? MISS : (y - 1960) * 52 + w - 1; }
  function yq(y, q) { return (isMiss(y) || isMiss(q) || q < 1 || q > 4) ? MISS : (y - 1960) * 4 + q - 1; }
  function ym(y, m) { return (isMiss(y) || isMiss(m) || m < 1 || m > 12) ? MISS : (y - 1960) * 12 + m - 1; }
  function dofw(w) { if (isMiss(w)) return MISS; var y = 1960 + Math.floor(w / 52), k = w - (y - 1960) * 52; return mdy(1, 1, y) + 7 * k; }
  function dofq(q) { if (isMiss(q)) return MISS; var y = 1960 + Math.floor(q / 4), k = q - (y - 1960) * 4; return mdy(k * 3 + 1, 1, y); }
  function dofm(m) { if (isMiss(m)) return MISS; var y = 1960 + Math.floor(m / 12), k = m - (y - 1960) * 12; return mdy(k + 1, 1, y); }
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function two(n) { return n < 10 ? '0' + n : String(n); }
  function tDefaultWidth(p) { return { d: 9, w: 7, m: 7, q: 6, h: 6, y: 4, c: 18, C: 18 }[p.unit] || 9; }
  function fmtDate(x, p) {
    var s;
    if (isMiss(x)) s = '.';
    else if (p.unit === 'd') {
      var o = ymdOf(x);
      if (!p.mask) s = two(o.d) + MON[o.m - 1] + o.y;
      else s = dateMask(p.mask, o);
    } else if (p.unit === 'w') { var y = 1960 + Math.floor(x / 52); s = y + 'w' + (x - (y - 1960) * 52 + 1); }
    else if (p.unit === 'q') { var yq_ = 1960 + Math.floor(x / 4); s = yq_ + 'q' + (x - (yq_ - 1960) * 4 + 1); }
    else if (p.unit === 'm') { var ym_ = 1960 + Math.floor(x / 12); s = ym_ + 'm' + (x - (ym_ - 1960) * 12 + 1); }
    else if (p.unit === 'h') { var yh = 1960 + Math.floor(x / 2); s = yh + 'h' + (x - (yh - 1960) * 2 + 1); }
    else if (p.unit === 'y') s = String(x);
    else s = String(x);
    var w = p.w || tDefaultWidth(p);
    if (p.mask && !p.w) return s;
    return padL(s, w);
  }
  function dateMask(mask, o) {
    var out = '', i = 0;
    var codes = ['CCYY', 'Month', 'month', 'Mon', 'mon', 'DD', 'dd', 'NN', 'nn', 'CC', 'cc', 'YY', 'yy', 'Dayname', 'Day', 'Da', 'da', 'day', 'JJJ', 'jjj', 'D', 'd', 'M', 'N', 'n'];
    while (i < mask.length) {
      var hit = null;
      for (var k = 0; k < codes.length; k++) if (mask.substr(i, codes[k].length) === codes[k]) { hit = codes[k]; break; }
      if (!hit) { var ch = mask.charAt(i); out += (ch === '_' ? ' ' : ch); i++; continue; }
      i += hit.length;
      switch (hit) {
        case 'CCYY': out += o.y; break;
        case 'CC': out += two(Math.floor(o.y / 100)); break;
        case 'cc': out += Math.floor(o.y / 100); break;
        case 'YY': out += two(o.y % 100); break;
        case 'yy': out += (o.y % 100); break;
        case 'Month': out += MONTH[o.m - 1]; break;
        case 'month': out += MONTH[o.m - 1].toLowerCase(); break;
        case 'Mon': out += MON[o.m - 1].charAt(0).toUpperCase() + MON[o.m - 1].slice(1); break;
        case 'mon': out += MON[o.m - 1]; break;
        case 'NN': out += two(o.m); break;
        case 'nn': out += o.m; break;
        case 'DD': out += two(o.d); break;
        case 'dd': out += o.d; break;
        default: out += hit;
      }
    }
    return out;
  }
  /* parse "1997Q1" with mask "YQ" etc. */
  function parsePeriod(s, mask, unit) {
    if (typeof s !== 'string') return MISS;
    var t = s.trim(); if (!t) return MISS;
    var nums = t.match(/\d+/g);
    if (!nums || nums.length < (unit === 'y' ? 1 : 2)) return MISS;
    var M = String(mask || '').toUpperCase().replace(/[^YQMWH]/g, '');
    var y, k;
    if (unit === 'y') { y = +nums[0]; return y; }
    if (M.charAt(0) === 'Y') { y = +nums[0]; k = +nums[1]; } else { k = +nums[0]; y = +nums[1]; }
    if (unit === 'q') return yq(y, k);
    if (unit === 'm') return ym(y, k);
    if (unit === 'w') return yw(y, k);
    if (unit === 'h') return (k === 1 || k === 2) ? (y - 1960) * 2 + k - 1 : MISS;
    return MISS;
  }
  function parseDaily(s, mask) {
    if (typeof s !== 'string') return MISS;
    var nums = s.match(/\d+/g), M = String(mask).toUpperCase().replace(/[^DMY]/g, '');
    var mon = null, low = s.toLowerCase();
    for (var i = 0; i < 12; i++) if (low.indexOf(MON[i]) >= 0) { mon = i + 1; break; }
    if (!nums) return MISS;
    var vals = {}, j = 0;
    for (var c = 0; c < M.length; c++) {
      if (M[c] === 'M' && mon) { vals.M = mon; continue; }
      vals[M[c]] = +nums[j++];
    }
    return mdy(vals.M, vals.D, vals.Y);
  }

  /* ------------------------------------------------------------------ */
  /* Linear algebra                                                      */
  /* ------------------------------------------------------------------ */
  /* least squares y ~ X (n x k, columns arrays). Returns rank-aware fit. */
  function ols(cols, y, opts) {
    opts = opts || {};
    var n = y.length, k = cols.length;
    // Householder QR with check for collinearity (drop later columns)
    var keep = [], A = [], i, j;
    for (j = 0; j < k; j++) {
      var cand = keep.concat([j]);
      if (rankOK(cols, cand, n, opts.tol)) keep.push(j);
    }
    var X = keep.map(function (j2) { return cols[j2]; });
    var kk = X.length;
    var qr = householder(X, n);
    var qty = applyQt(qr, y.slice(), n);
    var b = backsolve(qr.R, qty, kk);
    var Rinv = invUpper(qr.R, kk);
    var XtXinv = [];
    for (i = 0; i < kk; i++) { XtXinv.push(new Array(kk).fill(0)); }
    for (i = 0; i < kk; i++) for (j = 0; j < kk; j++) {
      var s = 0; for (var l = Math.max(i, j); l < kk; l++) s += Rinv[i][l] * Rinv[j][l];
      XtXinv[i][j] = s;
    }
    var fit = new Array(n), res = new Array(n);
    for (i = 0; i < n; i++) { var f = 0; for (j = 0; j < kk; j++) f += X[j][i] * b[j]; fit[i] = f; res[i] = y[i] - f; }
    return { keep: keep, b: b, XtXinv: XtXinv, fit: fit, res: res };
  }
  function rankOK(cols, idx, n, tol) {
    tol = tol || 1e-11;
    // Gram-Schmidt residual norm of last column vs. previous ones
    var Q = [], j, i;
    for (var t = 0; t < idx.length; t++) {
      var v = cols[idx[t]].slice(), norm0 = 0;
      for (i = 0; i < n; i++) norm0 += v[i] * v[i];
      norm0 = Math.sqrt(norm0);
      for (var pass = 0; pass < 2; pass++) for (j = 0; j < Q.length; j++) {
        var d = 0; for (i = 0; i < n; i++) d += Q[j][i] * v[i];
        for (i = 0; i < n; i++) v[i] -= d * Q[j][i];
      }
      var nn = 0; for (i = 0; i < n; i++) nn += v[i] * v[i]; nn = Math.sqrt(nn);
      if (norm0 === 0 || nn <= tol * norm0) { if (t === idx.length - 1) return false; else continue; }
      for (i = 0; i < n; i++) v[i] /= nn;
      Q.push(v);
    }
    return true;
  }
  function householder(X, n) {
    var k = X.length, A = X.map(function (c) { return c.slice(); }), vs = [], R = [];
    for (var j = 0; j < k; j++) {
      var a = A[j], norm = 0, i;
      for (i = j; i < n; i++) norm += a[i] * a[i];
      norm = Math.sqrt(norm);
      var alpha = a[j] > 0 ? -norm : norm;
      var v = new Array(n).fill(0);
      v[j] = a[j] - alpha; for (i = j + 1; i < n; i++) v[i] = a[i];
      var vn = 0; for (i = j; i < n; i++) vn += v[i] * v[i];
      vs.push({ v: v, vn: vn });
      for (var c = j; c < k; c++) {
        if (vn === 0) continue;
        var col = A[c], d = 0;
        for (i = j; i < n; i++) d += v[i] * col[i];
        var f = 2 * d / vn;
        for (i = j; i < n; i++) col[i] -= f * v[i];
      }
    }
    for (var r = 0; r < k; r++) { R.push(new Array(k).fill(0)); for (var c2 = r; c2 < k; c2++) R[r][c2] = A[c2][r]; }
    return { vs: vs, R: R };
  }
  function applyQt(qr, y, n) {
    for (var j = 0; j < qr.vs.length; j++) {
      var v = qr.vs[j].v, vn = qr.vs[j].vn, d = 0, i;
      if (vn === 0) continue;
      for (i = j; i < n; i++) d += v[i] * y[i];
      var f = 2 * d / vn;
      for (i = j; i < n; i++) y[i] -= f * v[i];
    }
    return y;
  }
  function backsolve(R, qty, k) {
    var b = new Array(k).fill(0);
    for (var i = k - 1; i >= 0; i--) {
      var s = qty[i]; for (var j = i + 1; j < k; j++) s -= R[i][j] * b[j];
      b[i] = s / R[i][i];
    }
    return b;
  }
  function invUpper(R, k) {
    var X = []; for (var i = 0; i < k; i++) X.push(new Array(k).fill(0));
    for (var c = 0; c < k; c++) {
      for (var r = c; r >= 0; r--) {
        var s = (r === c) ? 1 : 0;
        for (var j = r + 1; j <= c; j++) s -= R[r][j] * X[j][c];
        X[r][c] = s / R[r][r];
      }
    }
    return X;
  }
  function matInv(M) {
    var n = M.length, A = M.map(function (r, i) { var e = new Array(n).fill(0); e[i] = 1; return r.slice().concat(e); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      var t = A[c]; A[c] = A[p]; A[p] = t;
      var d = A[c][c]; if (d === 0) return null;
      for (var j = 0; j < 2 * n; j++) A[c][j] /= d;
      for (r = 0; r < n; r++) if (r !== c) { var f = A[r][c]; if (f) for (j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j]; }
    }
    return A.map(function (r) { return r.slice(n); });
  }
  function matMul(A, B) {
    var n = A.length, m = B[0].length, l = B.length, C = [];
    for (var i = 0; i < n; i++) { C.push(new Array(m).fill(0)); for (var j = 0; j < m; j++) { var s = 0; for (var k = 0; k < l; k++) s += A[i][k] * B[k][j]; C[i][j] = s; } }
    return C;
  }
  /* symmetric eigen (Jacobi), for small matrices */
  function symEigen(S) {
    var n = S.length, A = S.map(function (r) { return r.slice(); }), V = [];
    for (var i = 0; i < n; i++) { V.push(new Array(n).fill(0)); V[i][i] = 1; }
    for (var sweep = 0; sweep < 100; sweep++) {
      var off = 0; for (i = 0; i < n; i++) for (var j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
      if (off < 1e-30) break;
      for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        var th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        var t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        var c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (var k = 0; k < n; k++) { var akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
        for (k = 0; k < n; k++) { var apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
        for (k = 0; k < n; k++) { var vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
      }
    }
    return { values: A.map(function (r, i) { return r[i]; }), vectors: V };
  }

  /* Stata's _natscale: nice axis labels (min, max, delta) */
  function natscale(a, b, n) {
    n = n || 5;
    if (!(b > a)) { if (a === b) { var d0 = a === 0 ? 1 : Math.pow(10, Math.floor(Math.log10(Math.abs(a)))); return { min: a - d0, max: a + d0, delta: d0 }; } }
    var raw = (b - a) / n, e = Math.floor(Math.log10(raw)), m = raw / Math.pow(10, e), s;
    if (m <= 1.1) s = 1; else if (m < 1.99) s = 2; else if (m <= 5.5) s = 5; else s = 10;
    var delta = s * Math.pow(10, e);
    var R = b - a, tol = 0.085 * R;
    var lo = Math.floor(a / delta + 1e-9) * delta;
    var loC = Math.ceil(a / delta - 1e-9) * delta;
    if (loC - a <= tol) lo = loC;
    var hi = Math.ceil(b / delta - 1e-9) * delta;
    var hiF = Math.floor(b / delta + 1e-9) * delta;
    if (b - hiF <= tol) hi = hiF;
    var dec = Math.max(0, -Math.floor(Math.log10(delta)) + 1);
    function cl(x) { return +x.toFixed(Math.min(15, dec + 2)); }
    return { min: cl(lo), max: cl(hi), delta: cl(delta) };
  }

  return {
    MISS: MISS, isMiss: isMiss, padL: padL, padR: padR, gCore: gCore, fmtG: fmtG, fmtF: fmtF, fmtE: fmtE, fmtFC: fmtFC,
    fmtDisplay: fmtDisplay, parseFmt: parseFmt, validFmt: validFmt, fmtNum: fmtNum, fmtWidth: fmtWidth, commas: commas,
    lgamma: lgamma, ibeta: ibeta, gammaP: gammaP, gammaQ: gammaQ, normal: normal, normalden: normalden, invnormal: invnormal,
    ttail: ttail, tcdf: tcdf, Ftail: Ftail, chi2tail: chi2tail, tden: tden, Fden: Fden, chi2den: chi2den,
    invttail: invttail, invFtail: invFtail, invchi2tail: invchi2tail,
    mdy: mdy, ymdOf: ymdOf, yearOf: yearOf, wofd: wofd, qofd: qofd, mofd: mofd, yw: yw, yq: yq, ym: ym, dofw: dofw, dofq: dofq, dofm: dofm,
    fmtDate: fmtDate, parsePeriod: parsePeriod, parseDaily: parseDaily, doy: doy,
    ols: ols, matInv: matInv, matMul: matMul, symEigen: symEigen, natscale: natscale
  };
});
}).call(NS, undefined, NS);
/* ---- src/core.js ---- */
(function (module, self) {
/* StatLab engine (STSIM) — simulates a subset of Stata 13 commands for exercises (no DOM). Independent implementation, not affiliated with StataCorp.
   Commands are parsed and computed on the embedded data (stsim-data.js); output follows
   the layout of Stata 13 output (test.js checks the numbers against independent numpy/scipy values).
   Exercise JSON and the public API are documented at the end of this file. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./stsim-num.js'), require('./stsim-data.js'));
  } else {
    root.STSIM = root.STSIM || {};
    var api = factory(root.STSIM.num, root.STSIM.data);
    for (var k in api) root.STSIM[k] = api[k];
  }
})(typeof self !== 'undefined' ? self : this, function (N, DATA) {
  'use strict';
  var VERSION = '1.6.0';
  var MISS = NaN, isMiss = N.isMiss, padL = N.padL, padR = N.padR, fmtG = N.fmtG, fmtF = N.fmtF;

  /* ================================================================== */
  /* Errors and output                                                    */
  /* ================================================================== */
  function StataError(msg, rc, extra) { this.msg = msg; this.rc = rc; this.extra = extra; }
  function err(msg, rc) { throw new StataError(msg, rc === undefined ? 198 : rc); }
  function rep(ch, n) { return n > 0 ? new Array(n + 1).join(ch) : ''; }
  /* abbreviate a name to n characters the way Stata does (abc~z) */
  function abbrev(s, n) { s = String(s); if (s.length <= n) return s; if (n < 3) return s.slice(0, n); return s.slice(0, n - 2) + '~' + s.slice(-1); }
  /* a line builder with Stata's _col() and _skip() */
  function Line() { this.s = ''; }
  Line.prototype.col = function (c) { while (this.s.length < c - 1) this.s += ' '; return this; };
  Line.prototype.t = function (x) { this.s += x; return this; };
  Line.prototype.skip = function (n) { this.s += rep(' ', n); return this; };

  /* ================================================================== */
  /* Command-line tokenizing                                              */
  /* ================================================================== */
  /* split at top level (outside quotes and parentheses) */
  function scanTop(s, cb) {
    var depth = 0, q = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (q) {
        if (q === 1 && c === '"') q = 0;
        else if (q === 2 && c === '"' && s.charAt(i + 1) === "'") { q = 0; i++; }
        continue;
      }
      if (c === '`' && s.charAt(i + 1) === '"') { q = 2; i++; continue; }
      if (c === '"') { q = 1; continue; }
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (depth === 0) { var r = cb(c, i); if (r) return r; }
    }
    return null;
  }
  function balanced(s) {
    var depth = 0, q = false;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === '"') q = !q;
      if (q) continue;
      if (c === '(') depth++; else if (c === ')') depth--;
    }
    return depth;
  }
  /* split "anything [if exp] [in range] [using file] [, options]" */
  function splitSyntax(rest) {
    var out = { main: rest, ifexp: null, inr: null, opts: '', hasComma: false };
    var comma = scanTop(rest, function (c, i) { return c === ',' ? { i: i } : null; });
    var body = rest;
    if (comma) { out.opts = rest.slice(comma.i + 1); body = rest.slice(0, comma.i); out.hasComma = true; }
    // find top-level "if" / "in" words
    var words = [];
    scanTop(body, function (c, i) {
      if ((c === 'i') && (i === 0 || /\s/.test(body.charAt(i - 1))) && /^(if|in)(\s|$)/.test(body.slice(i, i + 3))) words.push({ w: body.slice(i, i + 2), i: i });
      return null;
    });
    var cut = body.length, ifs = null, ins = null;
    words.forEach(function (w) { if (w.w === 'if' && ifs === null) ifs = w.i; if (w.w === 'in' && ins === null) ins = w.i; });
    if (ifs !== null || ins !== null) {
      cut = Math.min(ifs === null ? 1e9 : ifs, ins === null ? 1e9 : ins);
      if (ifs !== null) {
        var ifEnd = (ins !== null && ins > ifs) ? ins : body.length;
        out.ifexp = body.slice(ifs + 2, ifEnd).trim();
        if (out.ifexp === '') err('invalid syntax', 198);
      }
      if (ins !== null) {
        var inEnd = (ifs !== null && ifs > ins) ? ifs : body.length;
        out.inr = body.slice(ins + 2, inEnd).trim();
        if (out.inr === '') err('invalid syntax', 198);
      }
    }
    out.main = body.slice(0, cut).trim();
    return out;
  }
  /* parse options "name name(args) ..." */
  function parseOptions(s) {
    var list = [], i = 0;
    s = s || '';
    while (i < s.length) {
      while (i < s.length && /\s/.test(s.charAt(i))) i++;
      if (i >= s.length) break;
      var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      if (!m) { if (s.charAt(i) === ',') { i++; continue; } list.junk = true; break; }
      var name = m[0]; i += name.length;
      var arg = null;
      if (s.charAt(i) === '(') {
        var depth = 0, j = i, q = false;
        for (; j < s.length; j++) {
          var c = s.charAt(j);
          if (c === '"') q = !q;
          if (q) continue;
          if (c === '(') depth++;
          else if (c === ')') { depth--; if (depth === 0) break; }
        }
        if (depth !== 0) err('invalid syntax', 198);
        arg = s.slice(i + 1, j); i = j + 1;
      }
      list.push({ name: name, arg: arg });
    }
    return list;
  }
  /* match options against a spec like "Detail MEANonly SEParator(int)" */
  function matchOptions(list, spec) {
    var specs = spec.split(/\s+/).filter(Boolean).map(function (t) {
      var m = /^([A-Za-z_][A-Za-z0-9_]*)(\((\w*)\))?$/.exec(t);
      var full = m[1];
      var minLen = (full.match(/^[A-Z_0-9]*/)[0] || '').length || full.length;
      if (/^[a-z]/.test(full)) minLen = full.length;
      return { full: full.toLowerCase(), minLen: minLen, hasArg: !!m[2], type: m[3] || '' };
    });
    var res = {};
    list.forEach(function (o) {
      var lw = o.name.toLowerCase(), hit = null;
      specs.forEach(function (sp) { if (!hit && lw.length >= sp.minLen && sp.full.indexOf(lw) === 0) hit = sp; });
      if (!hit) err('option ' + o.name + ' not allowed', 198);
      if (hit.hasArg && o.arg === null && hit.type !== 'opt') err('option ' + hit.full + '() incorrectly specified', 198);
      if (!hit.hasArg && o.arg !== null) err('option ' + o.name + ' not allowed', 198);
      res[hit.full] = o.arg === null ? true : o.arg;
    });
    if (list.junk) err('invalid syntax', 198);
    return res;
  }
  function unquote(s) {
    s = String(s).trim();
    if (/^`".*"'$/.test(s)) return s.slice(2, -2);
    if (/^".*"$/.test(s)) return s.slice(1, -1);
    return s;
  }

  /* ================================================================== */
  /* Dataset                                                              */
  /* ================================================================== */
  function emptyDS() { return { vars: [], N: 0, sortedby: [], ts: null, changed: false }; }
  var TYPESIZE = { byte: 1, int: 2, long: 4, float: 4, double: 8 };
  function typeSize(t) { return TYPESIZE[t] || (+(/^str(\d+)$/.exec(t) || [0, 0])[1]); }
  function isStrType(t) { return /^str/.test(t); }
  function defaultFmt(type, len) { if (isStrType(type)) return '%' + Math.max(9, len) + 's'; return (type === 'double' || type === 'long' || type === 'int' || type === 'byte') ? (type === 'float' ? '%9.0g' : '%10.0g') : '%9.0g'; }
  function storeVal(type, v) {
    if (isStrType(type)) return v;
    if (isMiss(v)) return MISS;
    if (type === 'float') return Math.fround(v);
    if (type === 'byte' || type === 'int' || type === 'long') return (v < 0 ? Math.ceil(v) : Math.floor(v));
    return v;
  }
  function fitsType(type, v) {
    if (isMiss(v)) return true;
    if (type === 'byte') return v === Math.floor(v) && v >= -127 && v <= 100;
    if (type === 'int') return v === Math.floor(v) && v >= -32767 && v <= 32740;
    if (type === 'long') return v === Math.floor(v) && v >= -2147483647 && v <= 2147483620;
    return true;
  }

  /* ================================================================== */
  /* Session                                                              */
  /* ================================================================== */
  function Session(opts) {
    opts = opts || {};
    this.workbooks = opts.data || DATA || {};
    this.ds = emptyDS();
    this.e = null;
    this.r = { scalars: {}, macros: {}, matrices: {} };
    this.graph = null;
    this.files = {};
    this.linesize = 80;
    this.out = [];
    this.cwd = opts.cwd || 'C:\\Users\\student\\Documents';
    this.history = [];
    this.ado = {};          // user-written packages "installed" by ssc install in this session (chowtest)
  }
  Session.prototype.print = function (s, cls) { this.out.push({ s: s === undefined ? '' : String(s), c: cls || '' }); };
  Session.prototype.note = function (s) { this.print(s, 'note'); };

  /* echo of a command, wrapped at linesize like Stata */
  function echoLines(cmd, ls) {
    var s = '. ' + cmd, lines = [];
    ls = ls || 80;
    if (s.length <= ls) return [s];
    lines.push(s.slice(0, ls)); s = s.slice(ls);
    while (s.length > ls - 2) { lines.push('> ' + s.slice(0, ls - 2)); s = s.slice(ls - 2); }
    if (s.length) lines.push('> ' + s);
    return lines;
  }

  /* run one command line; returns {cmd, echo, out:[{s,c}], rc, graph} */
  Session.prototype.run = function (line) {
    var raw = String(line).replace(/\r/g, '');
    this.out = [];
    var res = { cmd: raw, echo: echoLines(raw, this.linesize), out: null, rc: 0, graph: null, open: null };
    this._graph = null; this._open = null;
    var t = raw.trim();
    try {
      if (t === '' || /^(\*|\/\/)/.test(t)) { /* comment */ }
      else this.dispatch(stripComment(t));
    } catch (e) {
      if (e instanceof StataError) {
        if (e.msg) e.msg.split('\n').forEach(function (m) { this.print(m, 'err'); }, this);
        this.print('r(' + e.rc + ');', 'rc');
        res.rc = e.rc;
      } else {
        this.print('(simulator: internal error – ' + (e && e.message) + ')', 'err');
        res.rc = 9999;
        if (typeof console !== 'undefined' && this.debug) console.error(e);
      }
    }
    res.out = this.out; res.graph = this._graph; res.open = this._open;
    if (this._graph) this.graph = this._graph;
    this.history.push(raw);
    return res;
  };
  function stripComment(t) {
    // remove // comments (outside quotes) and trailing /* */
    var q = false;
    for (var i = 0; i < t.length - 1; i++) {
      var c = t.charAt(i);
      if (c === '"') q = !q;
      if (!q && c === '/' && t.charAt(i + 1) === '/' && (i === 0 || /\s/.test(t.charAt(i - 1)))) return t.slice(0, i).trim();
      if (!q && c === '/' && t.charAt(i + 1) === '*') { var j = t.indexOf('*/', i + 2); t = t.slice(0, i) + (j < 0 ? '' : t.slice(j + 2)); i--; }
    }
    return t.trim();
  }
  /* run a do-file text: joins /// continuations, returns blocks */
  Session.prototype.runDo = function (text) {
    var lines = String(text).replace(/\r/g, '').split('\n'), cmds = [], buf = '', inBlock = false;
    lines.forEach(function (l) {
      if (inBlock) { var k = l.indexOf('*/'); if (k < 0) return; l = l.slice(k + 2); inBlock = false; }
      var b = l.indexOf('/*');
      if (b >= 0 && l.indexOf('*/', b) < 0) { l = l.slice(0, b); inBlock = true; }
      var m = /\s*\/\/\/.*$/.exec(l);
      if (m) { buf += l.slice(0, m.index) + ' '; return; }
      cmds.push(buf + l); buf = '';
    });
    if (buf) cmds.push(buf);
    var self = this, blocks = [];
    cmds.forEach(function (c) {
      var t = c.replace(/^\s*\.\s+/, '').trim();
      if (t === '') return;
      blocks.push(self.run(t));
    });
    return blocks;
  };

  /* ---------------------------------------------------------------- */
  /* Command table and dispatch                                         */
  /* ---------------------------------------------------------------- */
  var CMDS = [];   // {name, min, fn}
  function defcmd(name, min, fn) { CMDS.push({ name: name, min: min, fn: fn }); }
  function findCmd(w) {
    for (var i = 0; i < CMDS.length; i++) {
      var c = CMDS[i];
      if (w.length >= c.min && c.name.indexOf(w) === 0) return c;
    }
    return null;
  }
  // Stata commands that exist but the simulator does not run
  var KNOWN = ('anova areg arima asclogit bootstrap by bysort capture centile ci cii clogit cluster codebook collapse compress contract ' +
    'corrgram decode destring dfuller duplicates encode estimates esttab eststo expand export factor fillin forvalues foreach glm gsem ' +
    'hausman heckman insheet inspect ivregress ivreg2 jackknife label levelsof lfit logit logistic lowess margins marginsplot matrix merge mlogit ' +
    'ologit oprobit outreg2 pac ac pca pperron probit pwcorr qreg quietly recode reshape robvar save scalar sdtest search sem set ' +
    'signrank simulate spearman ssc statsby stepwise svy table tabi tobit tostring ttesti twoway use varsoc vce while xi xtreg xtset ' +
    'graph tabstat egen').split(' ');

  Session.prototype.dispatch = function (t) {
    // prefixes
    var m;
    if ((m = /^(qui|quie|quiet|quietl|quietly)\s+(.*)$/.exec(t))) { var o = this.out; this.dispatch(m[2]); this.out = o.slice(0, o.length); this.out = []; return; }
    if ((m = /^(n|no|noi|nois|noisi|noisil|noisily)\s+(.*)$/.exec(t))) return this.dispatch(m[2]);
    if ((m = /^(cap|capt|captu|captur|capture)\s+(.*)$/.exec(t))) {
      // capture runs the command silently; capture noisily shows its output and the error message (without r(#);)
      var noisy = /^(n|no|noi|nois|noisi|noisil|noisily)\s+/.test(m[2]), n0 = this.out.length;
      try { this.dispatch(m[2]); this.lastrc = 0; }
      catch (e) {
        if (!(e instanceof StataError)) throw e;
        if (noisy && e.msg) e.msg.split('\n').forEach(function (x) { this.print(x, 'err'); }, this);
        this.lastrc = e.rc;
      }
      if (!noisy) this.out.length = n0;
      return;
    }
    var w = /^[A-Za-z_][A-Za-z0-9_]*/.exec(t);
    if (!w) err('unrecognized command:  ' + t.split(/\s/)[0], 199);
    var name = w[0], rest = t.slice(name.length);
    if (/^\s*:/.test(rest)) err('unrecognized command:  ' + name, 199);
    var cmd = findCmd(name);
    if (!cmd) {
      if (KNOWN.indexOf(name) >= 0) { this.print('(the simulator does not have the command ' + name + ' – it works in Stata, but not here)', 'note'); return; }
      err('unrecognized command:  ' + name, 199);
    }
    return cmd.fn.call(this, rest.replace(/^\s+/, ''), name);
  };

  /* ================================================================== */
  /* Variables and varlists                                               */
  /* ================================================================== */
  Session.prototype.varIndex = function (name) {
    var vs = this.ds.vars;
    for (var i = 0; i < vs.length; i++) if (vs[i].name === name) return i;
    return -1;
  };
  Session.prototype.getVar = function (name) { var i = this.varIndex(name); return i < 0 ? null : this.ds.vars[i]; };
  /* resolve a (possibly abbreviated) variable name; throws Stata errors */
  Session.prototype.resolveVar = function (tok, opts) {
    opts = opts || {};
    var vs = this.ds.vars;
    for (var i = 0; i < vs.length; i++) if (vs[i].name === tok) return vs[i].name;
    var hits = vs.filter(function (v) { return v.name.indexOf(tok) === 0; });
    if (hits.length === 1) return hits[0].name;
    if (hits.length > 1) err(tok + ' ambiguous abbreviation', 111);
    if (opts.expr) err(tok + ' not found', 111);
    if (vs.length === 0) err('no variables defined', 111);
    err('variable ' + tok + ' not found', 111);
  };
  /* wildcard match */
  function wild(pat, name) {
    var re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/~/g, '.*') + '$');
    return re.test(name);
  }
  /* parse a ts operator prefix like L., L2., D., LD., F2., L(0/2). */
  function parseTsOp(tok) {
    var m = /^((?:[LlDdFfSs]\d*)+|[LlDdFf]\((\d+)\/(\d+)\))\.(.+)$/.exec(tok);
    if (!m) return null;
    var base = m[3] !== undefined ? m[4] : m[2];
    if (m[2] === undefined || /\(/.test(m[1]) === false) {
      // plain ops
      var opsStr = m[1], ops = [], r = /([LDFS])(\d*)/gi, mm;
      if (/\(/.test(opsStr)) return null;
      while ((mm = r.exec(opsStr))) ops.push({ op: mm[1].toUpperCase(), k: mm[2] ? +mm[2] : 1 });
      return { ops: [ops], base: m[4] || m[3] || tok.slice(tok.indexOf('.') + 1) };
    }
    return null;
  }
  /* factor-variable operators (1.6.0): A##(x y) -> A x y A#x A#y; A#(x y) -> A#x A#y; A##B -> A B A#B */
  function expandFV(s) {
    var out = s.replace(/(\S+?)(##|#)\(([^)]*)\)/g, function (all, a, op, inner) {
      var items = inner.trim().split(/\s+/).filter(Boolean);
      var ints = items.map(function (it) { return a + '#' + it; });
      return op === '##' ? [a].concat(items).concat(ints).join(' ') : ints.join(' ');
    });
    return out.split(/\s+/).map(function (tok) {
      if (tok.indexOf('##') < 0) return tok;
      var p = tok.split('##');
      return p[0] + ' ' + p[1] + ' ' + p[0] + '#' + p[1];
    }).join(' ');
  }
  /* expand a varlist into terms {name(base), ops:[{op,k}], label, fv} */
  Session.prototype.varlist = function (s, opts) {
    opts = opts || {};
    var src = String(s || '').trim();
    if (/#/.test(src)) { if (!opts.fv) err('factor variables and time-series operators not allowed', 101); src = expandFV(src); }
    var toks = src.split(/\s+/).filter(Boolean), terms = [], self = this;
    if (toks.length === 0) {
      if (opts.required) err('varlist required', 100);
      if (opts.defaultAll) return this.ds.vars.map(function (v) { return { name: v.name, ops: [], key: v.name }; });
      return [];
    }
    toks.forEach(function (tok) {
      var m;
      // interactions A#B (1.6.0): parts i.X / c.X / 1.X / X (a bare variable in an interaction is a factor, as in Stata)
      if (/#/.test(tok)) {
        var parts = tok.split('#').map(function (pt) {
          var mm = /^(i|c|ib\d+|ibn|\d+)\.(.+)$/i.exec(pt), kind = 'i', lev = null, nm = pt;
          if (mm) { nm = mm[2]; if (/^c$/i.test(mm[1])) kind = 'c'; else if (/^\d+$/.test(mm[1])) lev = +mm[1]; }
          var vn = self.resolveVar(nm);
          return { name: vn, kind: kind, lev: lev };
        });
        terms.push({ name: parts[0].name, ops: [], inter: parts, key: parts.map(function (q) { return (q.kind === 'c' ? 'c.' : (q.lev !== null ? q.lev + '.' : 'i.')) + q.name; }).join('#') });
        return;
      }
      // c.var: a continuous variable written with its operator
      if ((m = /^c\.([A-Za-z_]\w*)$/i.exec(tok))) {
        if (!opts.fv) err('factor variables and time-series operators not allowed', 101);
        var cn = self.resolveVar(m[1]);
        terms.push({ name: cn, ops: [], key: cn });
        return;
      }
      // a single level 1.var (as in testparm 1.BIG4)
      if ((m = /^(\d+)\.([A-Za-z_]\w*)$/.exec(tok))) {
        if (!opts.fv) err('factor variables and time-series operators not allowed', 101);
        var ln = self.resolveVar(m[2]);
        terms.push({ name: ln, ops: [], fv: 'lev', lev: +m[1], key: m[1] + '.' + ln });
        return;
      }
      // factor variables i.var / ib2.var
      if ((m = /^(i|ib\d+|ibn)\.(.+)$/i.exec(tok))) {
        if (!opts.fv) err('factor variables and time-series operators not allowed', 101);
        var vn = self.resolveVar(m[2]);
        terms.push({ name: vn, ops: [], fv: m[1].toLowerCase(), key: m[1] + '.' + vn });
        return;
      }
      // L(0/2).X
      if ((m = /^([LlDdFf])\((\d+)\/(\d+)\)\.(.+)$/.exec(tok))) {
        if (!opts.ts) err('factor variables and time-series operators not allowed', 101);
        var b = self.resolveVar(m[4]);
        for (var k = +m[2]; k <= +m[3]; k++) terms.push(tsTerm(b, k === 0 ? [] : [{ op: m[1].toUpperCase(), k: k }]));
        return;
      }
      if ((m = /^((?:[LlDdFf]\d*)+)\.(.+)$/.exec(tok))) {
        if (!opts.ts) err('factor variables and time-series operators not allowed', 101);
        if (!self.ds.ts) err('time variable not set', 111);
        var ops = [], r = /([LDF])(\d*)/gi, mm;
        while ((mm = r.exec(m[1]))) ops.push({ op: mm[1].toUpperCase(), k: mm[2] ? +mm[2] : 1 });
        terms.push(tsTerm(self.resolveVar(m[2]), ops));
        return;
      }
      if (/[*?~]/.test(tok)) {
        var hits = self.ds.vars.filter(function (v) { return wild(tok, v.name); });
        if (!hits.length) err('variable ' + tok + ' not found', 111);
        hits.forEach(function (v) { terms.push({ name: v.name, ops: [], key: v.name }); });
        return;
      }
      if ((m = /^([A-Za-z_]\w*)-([A-Za-z_]\w*)$/.exec(tok))) {
        var a = self.varIndex(self.resolveVar(m[1])), z = self.varIndex(self.resolveVar(m[2]));
        for (var q = a; q <= z; q++) terms.push({ name: self.ds.vars[q].name, ops: [], key: self.ds.vars[q].name });
        return;
      }
      if (!/^[A-Za-z_]\w*$/.test(tok)) err(tok + ' invalid name', 198);
      var vn2 = self.resolveVar(tok);
      terms.push({ name: vn2, ops: [], key: vn2 });
    });
    if (opts.numeric) terms.forEach(function (t) { var v = self.getVar(t.name); if (isStrType(v.type)) err('varlist:  ' + t.name + ':  string variable not allowed', 109); });
    if (opts.single && terms.length > 1) err('too many variables specified', 103);
    return terms;
  };
  function opLabel(ops) {
    if (!ops.length) return '';
    return ops.map(function (o) { return o.op + (o.k === 1 ? '' : o.k); }).join('');
  }
  function tsTerm(base, ops) {
    var lab = opLabel(ops);
    return { name: base, ops: ops, key: lab ? lab + '.' + base : base };
  }
  /* values of a term (with time-series operators) as an array of length N */
  Session.prototype.termValues = function (t) {
    var vv = this.getVar(t.name);
    if (!vv) err('variable ' + t.name + ' not found', 111);
    var v = vv.v;
    if (!t.ops || !t.ops.length) return v;
    var self = this, cur = v;
    t.ops.forEach(function (o) { for (var r = 0; r < o.k; r++) cur = self.applyOp(o.op, cur); });
    return cur;
  };
  Session.prototype.tsIndex = function () {
    var ts = this.ds.ts;
    if (!ts) err('time variable not set', 111);
    var tv = this.getVar(ts.tvar).v, map = {};
    for (var i = 0; i < tv.length; i++) if (!isMiss(tv[i])) map[tv[i]] = i;
    return { t: tv, map: map, delta: ts.delta || 1 };
  };
  Session.prototype.applyOp = function (op, x) {
    var ix = this.tsIndex(), n = x.length, out = new Array(n);
    for (var i = 0; i < n; i++) {
      var t = ix.t[i];
      if (isMiss(t)) { out[i] = MISS; continue; }
      var j;
      if (op === 'L') { j = ix.map[t - ix.delta]; out[i] = j === undefined ? MISS : x[j]; }
      else if (op === 'F') { j = ix.map[t + ix.delta]; out[i] = j === undefined ? MISS : x[j]; }
      else if (op === 'D') { j = ix.map[t - ix.delta]; out[i] = (j === undefined || isMiss(x[j]) || isMiss(x[i])) ? MISS : x[i] - x[j]; }
      else if (op === 'S') { j = ix.map[t - ix.delta]; out[i] = (j === undefined || isMiss(x[j]) || isMiss(x[i])) ? MISS : x[i] - x[j]; }
    }
    return out;
  };

  /* if / in → boolean mask */
  Session.prototype.mask = function (ifexp, inr) {
    var n = this.ds.N, m = new Array(n), i;
    for (i = 0; i < n; i++) m[i] = true;
    if (inr) {
      var r = this.parseIn(inr);
      for (i = 0; i < n; i++) if (i < r[0] || i > r[1]) m[i] = false;
    }
    if (ifexp) {
      var f = this.compile(ifexp);
      for (i = 0; i < n; i++) if (m[i]) { var v = f(i); m[i] = typeof v === 'string' ? err('type mismatch', 109) : (isMiss(v) ? true : v !== 0); }
    }
    return m;
  };
  Session.prototype.parseIn = function (s) {
    var n = this.ds.N, m = /^\s*(-?\d+|[fFlL])\s*(?:\/\s*(-?\d+|[fFlL]))?\s*$/.exec(s);
    if (!m) err('invalid syntax', 198);
    function val(x) { if (/^[fF]$/.test(x)) return 1; if (/^[lL]$/.test(x)) return n; var k = +x; return k < 0 ? n + k + 1 : k; }
    var a = val(m[1]), b = m[2] === undefined ? a : val(m[2]);
    if (a < 1 || b > n || a > b) err('Obs. nos. out of range', 198);
    return [a - 1, b - 1];
  };

  /* ================================================================== */
  /* Expressions                                                          */
  /* ================================================================== */
  function tokenizeExpr(s) {
    var toks = [], i = 0, m;
    while (i < s.length) {
      var c = s.charAt(i), rest = s.slice(i);
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest))) { toks.push({ t: 'num', v: parseFloat(m[0]), raw: m[0] }); i += m[0].length; if (/^[A-Za-z_]/.test(s.charAt(i))) { var mm = /^[A-Za-z0-9_]+/.exec(s.slice(i)); err(m[0] + mm[0] + ' invalid name', 198); } continue; }
      if ((m = /^\.[a-z]?(?![0-9])/.exec(rest)) && !/^\.[A-Za-z_]\w*\./.test(rest)) { toks.push({ t: 'num', v: MISS, raw: m[0] }); i += m[0].length; continue; }
      if (c === '"') { var j = s.indexOf('"', i + 1); if (j < 0) j = s.length; toks.push({ t: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue; }
      if (c === '`' && s.charAt(i + 1) === '"') { var k = s.indexOf('"\'', i + 2); if (k < 0) k = s.length; toks.push({ t: 'str', v: s.slice(i + 2, k) }); i = k + 2; continue; }
      if ((m = /^(?:[LlDdFfSs]\d*)+\.(?=[A-Za-z_])/.exec(rest))) { toks.push({ t: 'tsop', v: m[0].slice(0, -1) }); i += m[0].length; continue; }
      if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) { toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
      if ((m = /^(==|!=|~=|>=|<=|=>)/.exec(rest))) { toks.push({ t: 'op', v: m[0] }); i += 2; continue; }
      if ('+-*/^<>&|!~()[],='.indexOf(c) >= 0) { toks.push({ t: 'op', v: c }); i++; continue; }
      err('invalid syntax', 198);
    }
    return toks;
  }
  var FUN = {};   // name -> {n:[min,max], f, str}
  function fn(names, nmin, nmax, f, flags) { names.split(' ').forEach(function (nm) { FUN[nm] = { n: [nmin, nmax], f: f, flags: flags || {} }; }); }
  function num1(f) { return function (a) { return isMiss(a[0]) ? MISS : f(a[0]); }; }
  fn('ln log', 1, 1, num1(function (x) { return x > 0 ? Math.log(x) : MISS; }));
  fn('log10', 1, 1, num1(function (x) { return x > 0 ? Math.log10(x) : MISS; }));
  fn('exp', 1, 1, num1(function (x) { var r = Math.exp(x); return isFinite(r) ? r : MISS; }));
  fn('sqrt', 1, 1, num1(function (x) { return x >= 0 ? Math.sqrt(x) : MISS; }));
  fn('abs', 1, 1, num1(Math.abs));
  fn('int trunc', 1, 1, num1(function (x) { return x < 0 ? Math.ceil(x) : Math.floor(x); }));
  fn('floor', 1, 1, num1(Math.floor));
  fn('ceil', 1, 1, num1(Math.ceil));
  fn('sign', 1, 1, num1(function (x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }));
  fn('round', 1, 2, function (a) { var x = a[0], y = a.length > 1 ? a[1] : 1; if (isMiss(x) || isMiss(y)) return MISS; return y * Math.round(x / y + (x / y > 0 ? 0 : 0)) === 0 ? 0 : (Math.sign(x) * Math.floor(Math.abs(x) / y + 0.5) * y); });
  fn('mod', 2, 2, function (a) { if (isMiss(a[0]) || isMiss(a[1]) || a[1] === 0) return MISS; return a[0] - a[1] * Math.floor(a[0] / a[1]); });
  fn('max', 1, 99, function (a) { var r = MISS; a.forEach(function (x) { if (!isMiss(x) && (isMiss(r) || x > r)) r = x; }); return r; });
  fn('min', 1, 99, function (a) { var r = MISS; a.forEach(function (x) { if (!isMiss(x) && (isMiss(r) || x < r)) r = x; }); return r; });
  fn('missing', 1, 99, function (a) { return a.some(function (x) { return typeof x === 'string' ? x === '' : isMiss(x); }) ? 1 : 0; }, { anyType: true });
  fn('normal norm normprob', 1, 1, num1(N.normal));
  fn('normalden normd', 1, 3, function (a) { return N.normalden(a[0], a.length > 1 ? a[1] : 0, a.length > 2 ? a[2] : 1); });
  fn('invnormal invnorm', 1, 1, num1(N.invnormal));
  fn('ttail', 2, 2, function (a) { return N.ttail(a[0], a[1]); });
  fn('t', 2, 2, function (a) { return 1 - N.ttail(a[0], a[1]); });
  fn('Ftail', 3, 3, function (a) { return N.Ftail(a[0], a[1], a[2]); });
  fn('F', 3, 3, function (a) { return 1 - N.Ftail(a[0], a[1], a[2]); });
  fn('chi2tail', 2, 2, function (a) { return N.chi2tail(a[0], a[1]); });
  fn('chi2', 2, 2, function (a) { return 1 - N.chi2tail(a[0], a[1]); });
  fn('chiprob', 2, 2, function (a) { return N.chi2tail(a[0], a[1]); });
  fn('tprob', 2, 2, function (a) { return 2 * N.ttail(a[0], Math.abs(a[1])); });
  fn('tden', 2, 2, function (a) { return N.tden(a[0], a[1]); });
  fn('Fden', 3, 3, function (a) { return N.Fden(a[0], a[1], a[2]); });
  fn('chi2den', 2, 2, function (a) { return N.chi2den(a[0], a[1]); });
  fn('invttail', 2, 2, function (a) { return N.invttail(a[0], a[1]); });
  fn('invt', 2, 2, function (a) { return N.invttail(a[0], 1 - a[1]); });
  fn('invFtail', 3, 3, function (a) { return N.invFtail(a[0], a[1], a[2]); });
  fn('invF', 3, 3, function (a) { return N.invFtail(a[0], a[1], 1 - a[2]); });
  fn('invchi2tail', 2, 2, function (a) { return N.invchi2tail(a[0], a[1]); });
  fn('invchi2', 2, 2, function (a) { return N.invchi2tail(a[0], 1 - a[1]); });
  fn('mdy', 3, 3, function (a) { return N.mdy(a[0], a[1], a[2]); });
  fn('yw', 2, 2, function (a) { return N.yw(a[0], a[1]); });
  fn('yq', 2, 2, function (a) { return N.yq(a[0], a[1]); });
  fn('ym', 2, 2, function (a) { return N.ym(a[0], a[1]); });
  fn('wofd', 1, 1, num1(N.wofd));
  fn('qofd', 1, 1, num1(N.qofd));
  fn('mofd', 1, 1, num1(N.mofd));
  fn('dofw', 1, 1, num1(N.dofw));
  fn('dofq', 1, 1, num1(N.dofq));
  fn('dofm', 1, 1, num1(N.dofm));
  fn('year', 1, 1, num1(N.yearOf));
  fn('month', 1, 1, num1(function (d) { return N.ymdOf(d).m; }));
  fn('day', 1, 1, num1(function (d) { return N.ymdOf(d).d; }));
  fn('dow', 1, 1, num1(function (d) { return N.ymdOf(d).dow; }));
  fn('week', 1, 1, num1(function (d) { return N.wofd(d) - N.yw(N.yearOf(d), 1) + 1; }));
  fn('quarter', 1, 1, num1(function (d) { return Math.floor((N.ymdOf(d).m - 1) / 3) + 1; }));
  fn('doy', 1, 1, num1(N.doy));
  fn('quarterly', 2, 3, function (a) { return N.parsePeriod(a[0], a[1], 'q'); }, { str: [0, 1] });
  fn('monthly', 2, 3, function (a) { return N.parsePeriod(a[0], a[1], 'm'); }, { str: [0, 1] });
  fn('weekly', 2, 3, function (a) { return N.parsePeriod(a[0], a[1], 'w'); }, { str: [0, 1] });
  fn('halfyearly', 2, 3, function (a) { return N.parsePeriod(a[0], a[1], 'h'); }, { str: [0, 1] });
  fn('yearly', 2, 3, function (a) { return N.parsePeriod(a[0], a[1], 'y'); }, { str: [0, 1] });
  fn('date daily', 2, 3, function (a) { return N.parseDaily(a[0], a[1]); }, { str: [0, 1] });
  fn('real', 1, 1, function (a) { var v = parseFloat(a[0]); return isNaN(v) || !/^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(a[0]) ? MISS : v; }, { str: [0] });
  fn('string', 1, 2, function (a) { return isMiss(a[0]) ? '.' : (a.length > 1 ? N.fmtNum(a[0], a[1]).trim() : N.gCore(a[0], 17).trim()); }, { ret: 'str', str: [1] });
  fn('strlen length', 1, 1, function (a) { return String(a[0]).length; }, { str: [0] });
  fn('upper strupper', 1, 1, function (a) { return String(a[0]).toUpperCase(); }, { ret: 'str', str: [0] });
  fn('lower strlower', 1, 1, function (a) { return String(a[0]).toLowerCase(); }, { ret: 'str', str: [0] });
  fn('trim strtrim', 1, 1, function (a) { return String(a[0]).trim(); }, { ret: 'str', str: [0] });
  fn('substr', 3, 3, function (a) { var s = String(a[0]), b = a[1], l = a[2]; if (b < 0) b = s.length + b + 1; return s.substr(b - 1, isMiss(l) ? s.length : l); }, { ret: 'str', str: [0] });
  fn('word', 2, 2, function (a) { var w = String(a[0]).trim().split(/\s+/); var k = a[1]; if (k < 0) k = w.length + k + 1; return w[k - 1] || ''; }, { ret: 'str', str: [0] });
  fn('wordcount', 1, 1, function (a) { var s = String(a[0]).trim(); return s ? s.split(/\s+/).length : 0; }, { str: [0] });
  fn('inlist', 2, 99, function (a) { for (var i = 1; i < a.length; i++) if (a[i] === a[0] || (isMiss(a[i]) && isMiss(a[0]))) return 1; return 0; }, { anyType: true });
  fn('inrange', 3, 3, function (a) { var x = a[0]; return (x >= a[1] && x <= a[2]) || (isMiss(x) && isMiss(a[2])) ? 1 : 0; });
  fn('cond', 3, 4, function (a) { if (a.length === 4 && isMiss(a[0])) return a[3]; return (isMiss(a[0]) || a[0] !== 0) ? a[1] : a[2]; }, { anyType: true });
  fn('comb', 2, 2, function (a) { return Math.round(Math.exp(N.lgamma(a[0] + 1) - N.lgamma(a[1] + 1) - N.lgamma(a[0] - a[1] + 1))); });
  fn('lngamma', 1, 1, num1(N.lgamma));
  fn('runiform', 0, 0, function () { return Math.random(); });
  fn('rnormal', 0, 2, function (a) { var u = 1 - Math.random(), v = Math.random(); var z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); return (a[0] || 0) + (a.length > 1 ? a[1] : 1) * z; });

  /* compile an expression string to f(i) */
  Session.prototype.compile = function (src) {
    src = this.preTime(src);
    var toks = tokenizeExpr(src), p = 0, self = this;
    function peek() { return toks[p]; }
    function isOp(v) { var t = toks[p]; return t && t.t === 'op' && t.v === v; }
    function expect(v) { if (!isOp(v)) { if (v === ')' || v === ']') err("too few ')' or ']'", 132); err('invalid syntax', 198); } p++; }
    function parseOr() { var a = parseAnd(); while (isOp('|')) { p++; var b = parseAnd(); a = bin('|', a, b); } return a; }
    function parseAnd() { var a = parseRel(); while (isOp('&')) { p++; var b = parseRel(); a = bin('&', a, b); } return a; }
    function parseRel() {
      var a = parseAdd();
      for (;;) {
        var t = peek();
        if (t && t.t === 'op' && t.v === '=>') {
          var nx = toks[p + 1];
          err('unknown function >' + (nx && nx.t === 'id' ? nx.v : '') + '()', 133);
        }
        if (t && t.t === 'op' && ['==', '!=', '~=', '<', '>', '<=', '>='].indexOf(t.v) >= 0) { p++; var b = parseAdd(); a = bin(t.v, a, b); }
        else if (t && t.t === 'op' && t.v === '=') err('invalid syntax', 198);
        else return a;
      }
    }
    function parseAdd() { var a = parseMul(); for (;;) { if (isOp('+') || isOp('-')) { var o = toks[p++].v; var b = parseMul(); a = bin(o, a, b); } else return a; } }
    function parseMul() { var a = parseUnary(); for (;;) { if (isOp('*') || isOp('/')) { var o = toks[p++].v; var b = parseUnary(); a = bin(o, a, b); } else return a; } }
    function parseUnary() {
      if (isOp('-')) { p++; var a = parseUnary(); return { k: 'neg', a: a, s: a.s }; }
      if (isOp('+')) { p++; return parseUnary(); }
      if (isOp('!') || isOp('~')) { p++; var b = parseUnary(); return { k: 'not', a: b }; }
      return parsePow();
    }
    function parsePow() { var a = parsePrimary(); while (isOp('^')) { p++; var b = parsePrimaryU(); a = bin('^', a, b); } return a; }
    function parsePrimaryU() { if (isOp('-')) { p++; var a = parsePrimary(); return { k: 'neg', a: a }; } return parsePrimary(); }
    function parsePrimary() {
      var t = peek();
      if (!t) err('invalid syntax', 198);
      if (t.t === 'num') { p++; return { k: 'num', v: t.v }; }
      if (t.t === 'str') { p++; return { k: 'str', v: t.v, s: 1 }; }
      if (t.t === 'op' && t.v === '(') { p++; var e = parseOr(); expect(')'); return e; }
      if (t.t === 'tsop') {
        p++; var idt = toks[p++]; if (!idt || idt.t !== 'id') err('invalid syntax', 198);
        if (!self.ds.ts) err('time variable not set', 111);
        var ops = [], r = /([LDFS])(\d*)/gi, mm;
        while ((mm = r.exec(t.v))) ops.push({ op: mm[1].toUpperCase(), k: mm[2] ? +mm[2] : 1 });
        var vn = self.resolveVar(idt.v, { expr: true });
        return { k: 'tsvar', name: vn, ops: ops };
      }
      if (t.t === 'id') {
        p++;
        var name = t.v;
        if (isOp('(')) {
          p++;
          var args = [];
          if (name === 'e' || name === 'r' || name === 'c') {
            var key = toks[p]; if (!key) err('invalid syntax', 198);
            var keyName = key.t === 'id' ? key.v : null; p++;
            expect(')');
            return { k: 'ret', which: name, key: keyName };
          }
          if (name === 'tw' || name === 'tq' || name === 'tm' || name === 'td' || name === 'ty' || name === 'th') {
            var lit = ''; while (p < toks.length && !isOp(')')) { var tk = toks[p++]; lit += tk.raw || tk.v; }
            expect(')');
            return { k: 'num', v: parseTimeLit(name, lit) };
          }
          if (!isOp(')')) { args.push(parseOr()); while (isOp(',')) { p++; args.push(parseOr()); } }
          if (!isOp(')')) { if (p >= toks.length) err("too few ')' or ']'", 132); err('invalid syntax', 198); }
          expect(')');
          var F = FUN[name];
          if (!F) err('unknown function ' + name + '()', 133);
          if (args.length < F.n[0] || args.length > F.n[1]) err('invalid syntax', 198);
          return { k: 'call', name: name, F: F, args: args, s: F.flags.ret === 'str' ? 1 : 0 };
        }
        if (isOp('[')) {
          p++;
          if (name === '_b' || name === '_coef' || name === '_se') {
            var nm = ''; while (p < toks.length && !isOp(']')) { var tk2 = toks[p++]; nm += tk2.t === 'tsop' ? tk2.v + '.' : (tk2.raw || tk2.v); }
            expect(']');
            return { k: 'coef', which: name === '_se' ? 'se' : 'b', name: nm };
          }
          var ix = parseOr(); expect(']');
          var vn2 = self.resolveVar(name, { expr: true });
          return { k: 'sub', name: vn2, ix: ix, s: isStrType(self.getVar(vn2).type) ? 1 : 0 };
        }
        if (name === '_n') return { k: 'n' };
        if (name === '_N') return { k: 'N' };
        if (name === '_pi') return { k: 'num', v: Math.PI };
        if (name === '_rc') return { k: 'num', v: self.lastrc || 0 };
        if (self.ds.vars.length === 0) err('no variables defined', 111);
        var vn3 = self.resolveVar(name, { expr: true });
        return { k: 'var', name: vn3, s: isStrType(self.getVar(vn3).type) ? 1 : 0 };
      }
      err('invalid syntax', 198);
    }
    function bin(o, a, b) { var s = (o === '+' && a.s && b.s) ? 1 : 0; if (o === '+' && (a.s ^ b.s)) err('type mismatch', 109); return { k: 'bin', o: o, a: a, b: b, s: s }; }
    var ast = parseOr();
    if (p < toks.length) {
      var t = toks[p];
      if (t.t === 'op' && (t.v === ')' || t.v === ']')) err("too many ')' or ']'", 132);
      err('invalid syntax', 198);
    }
    var f = this.build(ast);
    f.isStr = !!ast.s;
    return f;
  };
  /* tw(2018w1), tq(2000q1) ... and tin(a, b) are rewritten before tokenizing */
  Session.prototype.preTime = function (src) {
    var self = this;
    src = src.replace(/\b(t[dwmqhy])\(\s*([^()]*?)\s*\)/g, function (m0, u, lit) { return '(' + parseTimeLit(u, lit) + ')'; });
    src = src.replace(/\b(tin|twithin)\(\s*([^,()]*?)\s*,\s*([^()]*?)\s*\)/g, function (m0, fn2, a, b) {
      if (!self.ds.ts) err('time variable not set', 111);
      var tv = self.getVar(self.ds.ts.tvar), u = /^%t([dwmqhy])/.exec(tv.fmt), unit = u ? 't' + u[1] : 'ty';
      var lo = a === '' ? -Infinity : parseTimeLit(unit, a), hi = b === '' ? Infinity : parseTimeLit(unit, b);
      var op1 = fn2 === 'tin' ? '>=' : '>', op2 = fn2 === 'tin' ? '<=' : '<';
      return '(' + tv.name + op1 + (isFinite(lo) ? lo : -1e300) + ' & ' + tv.name + op2 + (isFinite(hi) ? hi : 1e300) + ')';
    });
    return src;
  };
  function parseTimeLit(unit, lit) {
    lit = lit.trim();
    var m;
    if (unit === 'tw' && (m = /^(\d{4})w(\d+)$/i.exec(lit))) return N.yw(+m[1], +m[2]);
    if (unit === 'tq' && (m = /^(\d{4})q(\d)$/i.exec(lit))) return N.yq(+m[1], +m[2]);
    if (unit === 'tm' && (m = /^(\d{4})m(\d+)$/i.exec(lit))) return N.ym(+m[1], +m[2]);
    if (unit === 'ty' && /^\d{4}$/.test(lit)) return +lit;
    if (unit === 'td') { var d = N.parseDaily(lit, 'DMY'); if (!isMiss(d)) return d; }
    err('invalid syntax', 198);
  }
  Session.prototype.build = function (n) {
    var self = this, ds = this.ds;
    function cmp(o, x, y) {
      if (typeof x === 'string' || typeof y === 'string') {
        if (typeof x !== typeof y) err('type mismatch', 109);
        switch (o) { case '==': return x === y ? 1 : 0; case '!=': case '~=': return x !== y ? 1 : 0; case '<': return x < y ? 1 : 0; case '>': return x > y ? 1 : 0; case '<=': return x <= y ? 1 : 0; case '>=': return x >= y ? 1 : 0; }
      }
      var a = isMiss(x) ? Infinity : x, b = isMiss(y) ? Infinity : y;
      switch (o) { case '==': return a === b ? 1 : 0; case '!=': case '~=': return a !== b ? 1 : 0; case '<': return a < b ? 1 : 0; case '>': return a > b ? 1 : 0; case '<=': return a <= b ? 1 : 0; case '>=': return a >= b ? 1 : 0; }
    }
    switch (n.k) {
      case 'num': return function () { return n.v; };
      case 'str': return function () { return n.v; };
      case 'n': return function (i) { return i + 1; };
      case 'N': return function () { return ds.N; };
      case 'var': { var v = this.getVar(n.name).v; return function (i) { return v[i]; }; }
      case 'tsvar': {
        var arr = this.termValues({ name: n.name, ops: n.ops });
        return function (i) { return arr[i]; };
      }
      case 'sub': {
        var vv = this.getVar(n.name).v, fi = this.build(n.ix), isS = !!n.s;
        return function (i) { var k = fi(i); if (isMiss(k) || k < 1 || k > ds.N) return isS ? '' : MISS; return vv[Math.floor(k) - 1]; };
      }
      case 'coef': {
        return function () { return self.coef(n.which, n.name); };
      }
      case 'ret': {
        return function () { return self.retval(n.which, n.key); };
      }
      case 'neg': { var fa = this.build(n.a); return function (i) { var x = fa(i); return isMiss(x) ? MISS : -x; }; }
      case 'not': { var fb = this.build(n.a); return function (i) { var x = fb(i); return isMiss(x) ? 0 : (x === 0 ? 1 : 0); }; }
      case 'call': {
        var fs = n.args.map(function (a) { return self.build(a); }), F = n.F, strArgs = F.flags.str || [];
        n.args.forEach(function (a, k) { if (!F.flags.anyType && ((strArgs.indexOf(k) >= 0) !== !!a.s) && !(a.k === 'num' && isMiss(a.v))) err('type mismatch', 109); });
        return function (i) { return F.f(fs.map(function (g) { return g(i); })); };
      }
      case 'bin': {
        var A = this.build(n.a), B = this.build(n.b), o = n.o;
        if (o === '+' && n.s) return function (i) { return A(i) + B(i); };
        if (['==', '!=', '~=', '<', '>', '<=', '>='].indexOf(o) >= 0) {
          if (!!n.a.s !== !!n.b.s) err('type mismatch', 109);
          return function (i) { return cmp(o, A(i), B(i)); };
        }
        if (n.a.s || n.b.s) err('type mismatch', 109);
        switch (o) {
          case '+': return function (i) { var x = A(i), y = B(i); return (isMiss(x) || isMiss(y)) ? MISS : x + y; };
          case '-': return function (i) { var x = A(i), y = B(i); return (isMiss(x) || isMiss(y)) ? MISS : x - y; };
          case '*': return function (i) { var x = A(i), y = B(i); return (isMiss(x) || isMiss(y)) ? MISS : x * y; };
          case '/': return function (i) { var x = A(i), y = B(i); return (isMiss(x) || isMiss(y) || y === 0) ? MISS : x / y; };
          case '^': return function (i) { var x = A(i), y = B(i); if (isMiss(x) || isMiss(y)) return MISS; var r = Math.pow(x, y); return isFinite(r) ? r : MISS; };
          case '&': return function (i) { var x = A(i), y = B(i); return ((isMiss(x) || x !== 0) && (isMiss(y) || y !== 0)) ? 1 : 0; };
          case '|': return function (i) { var x = A(i), y = B(i); return ((isMiss(x) || x !== 0) || (isMiss(y) || y !== 0)) ? 1 : 0; };
        }
      }
    }
    err('invalid syntax', 198);
  };
  /* scalar evaluation of an expression (for display etc.) */
  Session.prototype.evalScalar = function (src) {
    var f = this.compile(src);
    var v = f(0);
    return v;
  };
  Session.prototype.coef = function (which, name) {
    var e = this.e;
    if (!e || !e.b) err('no variables defined', 111);
    var nm = name.trim(), names = e.b.names;
    var k = names.indexOf(nm);
    if (k < 0) {
      // allow abbreviations of variable names
      var hits = names.filter(function (x) { return x.indexOf(nm) === 0; });
      if (hits.length === 1) k = names.indexOf(hits[0]);
    }
    if (k < 0) err('[' + nm + '] not found', 111);
    if (which === 'b') return e.b.v[k];
    return Math.sqrt(e.V[k][k]);
  };
  Session.prototype.retval = function (which, key) {
    if (which === 'c') {
      var c = { N: this.ds.N, k: this.ds.vars.length, linesize: this.linesize, stata_version: 13, version: 13, pi: Math.PI, current_date: '', alpha: 'a b c', level: 95 };
      return c[key] === undefined ? MISS : c[key];
    }
    var src = which === 'e' ? (this.e || { scalars: {}, macros: {} }) : this.r;
    if (src.scalars && src.scalars[key] !== undefined) return src.scalars[key];
    if (src.macros && src.macros[key] !== undefined) return src.macros[key];
    return MISS;
  };

  /* ================================================================== */
  /* import excel                                                         */
  /* ================================================================== */
  Session.prototype.findWorkbook = function (file) {
    var base = String(file).replace(/\\/g, '/').split('/').pop().toLowerCase();
    for (var k in this.workbooks) {
      var wb = this.workbooks[k];
      if (wb.aliases.some(function (a) { return a.toLowerCase() === base; })) return wb;
    }
    return null;
  };
  Session.prototype.sheetCols = function (wb, sh) {
    if (sh.cols) return sh.cols;
    var ref = sh.same.split('|'), self = this, w2 = this.workbooks[ref[0]];
    var s2 = w2.sheets.filter(function (s) { return s.name === ref[1]; })[0];
    return self.sheetCols(w2, s2);
  };
  function excelNum2Str(x) {
    if (Math.round(x) === x && Math.abs(x) < 1e15) return String(x);
    var s = x.toPrecision(16);
    if (s.indexOf('e') < 0 && s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function stataName(s, k) {
    var t = String(s).trim().replace(/[^A-Za-z0-9_]/g, '_');
    if (!/^[A-Za-z_]/.test(t)) t = '_' + t;
    return t.slice(0, 32) || ('var' + (k + 1));
  }
  Session.prototype.importExcel = function (file, opt) {
    var wb = this.findWorkbook(file);
    if (!wb) err('file ' + String(file).replace(/\//g, '\\') + ' not found', 601);
    var sh = opt.sheet ? wb.sheets.filter(function (s) { return s.name === opt.sheet; })[0] : wb.sheets[0];
    if (!sh) err('worksheet ' + opt.sheet + ' not found', 601);
    var cols = this.sheetCols(wb, sh), R = sh.rows, first = opt.firstrow ? 1 : 0;
    var ds = emptyDS(), self = this;
    ds.N = R - first;
    cols.forEach(function (col, j) {
      var name = first ? (col.v[0] === null || col.v[0] === undefined ? letter(j) : stataName(col.v[0], j)) : letter(j);
      var label = first ? (col.v[0] === null ? '' : String(col.v[0])) : '';
      var vals = col.v.slice(first), anyStr = opt.allstring, allEmpty = true;
      vals.forEach(function (v) { if (typeof v === 'string') anyStr = true; if (v !== null) allEmpty = false; });
      var vr = { name: name, label: label };
      if (anyStr || allEmpty && false) {
        var sv = vals.map(function (v) { return v === null ? '' : (typeof v === 'number' ? (col.date ? excelNum2Str(v) : excelNum2Str(v)) : v); });
        var len = Math.max(1, sv.reduce(function (m, s) { return Math.max(m, utf8len(s)); }, 0));
        vr.type = 'str' + len; vr.fmt = '%' + Math.max(9, len) + 's'; vr.v = sv;
      } else if (col.date) {
        vr.v = vals.map(function (v) { return v === null ? MISS : v - 21916; });
        vr.type = numType(vr.v); vr.fmt = /m\/d\/y/i.test(col.nf) ? '%tdnn/dd/CCYY' : (/d\.m\.y/i.test(col.nf) ? '%tdDD.NN.CCYY' : '%td');
      } else {
        vr.v = vals.map(function (v) { return v === null ? MISS : v; });
        vr.type = numType(vr.v);
        var m = /^0\.(0+)$/.exec(col.nf || '');
        vr.fmt = m ? '%14.' + m[1].length + 'f' : '%10.0g';
      }
      ds.vars.push(vr);
    });
    // drop trailing columns that are all empty and unnamed: Stata keeps the used range
    ds.changed = true;
    this.ds = ds;
    this.loaded = { file: String(file).replace(/\\/g, '/').split('/').pop(), sheet: sh.name, firstrow: !!opt.firstrow };   // for the exercise panel's explanations
    function letter(j) { var s = ''; j++; while (j > 0) { var r = (j - 1) % 26; s = String.fromCharCode(65 + r) + s; j = Math.floor((j - 1) / 26); } return s; }
  };
  function utf8len(s) { var n = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); n += c < 128 ? 1 : (c < 2048 ? 2 : 3); } return n; }
  function numType(v) {
    var allInt = true, lo = Infinity, hi = -Infinity, any = false;
    v.forEach(function (x) { if (isMiss(x)) return; any = true; if (x !== Math.floor(x)) allInt = false; if (x < lo) lo = x; if (x > hi) hi = x; });
    if (!any) return 'byte';
    if (!allInt) return 'double';
    if (lo >= -127 && hi <= 100) return 'byte';
    if (lo >= -32767 && hi <= 32740) return 'int';
    if (lo >= -2147483647 && hi <= 2147483620) return 'long';
    return 'double';
  }

  /* ================================================================== */
  /* Commands: data                                                       */
  /* ================================================================== */
  defcmd('import', 3, function (rest) {
    var m = /^(excel|exc|exce)\b\s*(.*)$/.exec(rest);
    if (!m) { if (/^(delimited|delim|sasxport|haver)\b/.test(rest)) { this.print('(the simulator only loads embedded workbooks with import excel)', 'note'); return; } err('invalid syntax', 198); }
    var s = m[2].replace(/^using\s+/, '');
    var sp = splitSyntax(s), file = unquote(sp.main);
    if (!file) err('invalid syntax', 198);
    if (/\s/.test(file) && !/^["`]/.test(sp.main.trim())) err('invalid syntax', 198);
    var o = matchOptions(parseOptions(sp.opts), 'SHeet(string) CELLRAnge(string) FIRSTrow CASE(string) ALLstring clear LOcale(string)');
    if (this.ds.vars.length && this.ds.changed && !o.clear) err('no; data in memory would be lost', 4);
    this.importExcel(file, { sheet: o.sheet ? unquote(o.sheet) : null, firstrow: !!o.firstrow, allstring: !!o.allstring });
    this.e = null;
  });
  defcmd('use', 3, function (rest) {
    var sp = splitSyntax(rest), f = unquote(sp.main).replace(/^using\s+/, '');
    if (!f) err('invalid file specification', 198);
    if (!/\.\w+$/.test(f)) f += '.dta';
    err('file ' + f + ' not found', 601);
  });
  defcmd('sysuse', 6, function (rest) { this.print('(the simulator only has embedded workbooks – load them with import excel)', 'note'); });
  defcmd('webuse', 6, function (rest) { this.print('(the simulator only has embedded workbooks – load them with import excel)', 'note'); });
  defcmd('clear', 5, function (rest) {
    this.ds = emptyDS();
    if (/^all\b/.test(rest.trim()) || /^\*/.test(rest.trim())) { this.e = null; this.r = { scalars: {}, macros: {}, matrices: {} }; }
  });
  defcmd('set', 3, function (rest) {
    var m = /^(\w+)\s*(.*)$/.exec(rest.trim());
    if (!m) err('invalid syntax', 198);
    if (/^l(i(n(e(s(i(ze?)?)?)?)?)?)?$/.test(m[1]) && m[1].length >= 2) { var v = parseInt(m[2], 10); if (v >= 40 && v <= 255) this.linesize = v; return; }
    /* set obs #: more observations (the Data Editor issues it when a value is typed below the last row) */
    if (/^obs?$/.test(m[1])) {
      var n = parseInt(m[2], 10), ds = this.ds;
      if (!/^\s*\d+\s*$/.test(m[2]) || !(n >= 0)) err('invalid syntax', 198);
      if (n < ds.N) err('observation number out of range', 198);
      var old = ds.N;
      ds.vars.forEach(function (v) { for (var i = old; i < n; i++) v.v.push(isStrType(v.type) ? '' : NaN); });
      ds.N = n; if (n > old) ds.changed = true;
      this.print('obs was ' + old + ', now ' + n);
      return;
    }
    // set more off, set type, set seed ... accepted silently
  });
  defcmd('version', 4, function () {});
  defcmd('log', 3, function (rest) { /* logs are not kept in the simulator */ });
  defcmd('cmdlog', 6, function () {});
  defcmd('cd', 2, function (rest) {
    var p = unquote(rest.trim());
    if (p) this.cwd = p.replace(/\//g, '\\');
    this.print(this.cwd);
  });
  defcmd('pwd', 3, function () { this.print(this.cwd); });
  defcmd('exit', 4, function () {});
  defcmd('more', 4, function () {});
  defcmd('discard', 7, function () {});
  defcmd('help', 1, function (rest) { this.print('(the simulator has no help – look up ' + (rest.trim() || 'help') + ' in the Stata documentation)', 'note'); });
  defcmd('search', 3, function (rest) { this.print('(the simulator has no help search)', 'note'); });
  defcmd('browse', 2, function (rest) { this._open = { win: 'browse', vars: rest.trim() }; });
  defcmd('edit', 2, function (rest) { this._open = { win: 'browse', vars: rest.trim(), edit: true }; });
  defcmd('do', 2, function (rest) { this.print('(run a do-file with the Do button of the Do-file Editor)', 'note'); });
  defcmd('run', 3, function (rest) { this.print('(run a do-file with the Do button of the Do-file Editor)', 'note'); });
  defcmd('doedit', 5, function () { this._open = { win: 'dofile' }; });
  defcmd('db', 2, function (rest) { this._open = { win: 'dialog', name: rest.trim() }; });

  defcmd('describe', 1, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'SImple Short Fullnames Numbers REPLACE VARList');
    var ds = this.ds, self = this;
    var terms = sp.main ? this.varlist(sp.main) : null;
    var size = 0; ds.vars.forEach(function (v) { size += typeSize(v.type); });
    size *= ds.N;
    if (!terms) {
      this.print('');
      this.print('Contains data');
      this.print('  obs:' + padL(N.commas(String(ds.N)), 14) + rep(' ', 26));
      this.print(' vars:' + padL(String(ds.vars.length), 14) + rep(' ', 26));
      this.print(' size:' + padL(N.commas(String(size)), 14) + rep(' ', 26));
      if (o.short) {
        this.print('Sorted by:  ' + ds.sortedby.join(' '));
        if (ds.changed) this.print('     Note:  dataset has changed since last saved');
        return;
      }
      if (ds.vars.length === 0) { this.print('Sorted by:  '); return; }
      this.print(rep('-', 80));
    } else this.print('');
    this.print(rep(' ', 14) + 'storage   display    value');
    this.print('variable name   type    format     label      variable label');
    this.print(rep('-', 80));
    var list = terms ? terms.map(function (t) { return self.getVar(t.name); }) : ds.vars;
    list.forEach(function (v) {
      var fmt = v.fmt.length > 9 ? v.fmt.slice(0, 3) + '..' : v.fmt;
      self.print((padR(abbrev(v.name, 15), 16) + padR(v.type, 8) + padR(fmt, 11) + padR(v.vlab || '', 11) + v.label).replace(/\s+$/, function (s) { return v.label ? '' : s; }));
    });
    if (!terms) {
      this.print(rep('-', 80));
      this.print('Sorted by:  ' + ds.sortedby.join(' '));
      if (ds.changed) this.print('     Note:  dataset has changed since last saved');
    }
  });

  /* formatted value of variable v at row i (trimmed) */
  function cellText(v, i) {
    var x = v.v[i];
    if (isStrType(v.type)) return x;
    return N.fmtNum(x, v.fmt).trim();
  }
  defcmd('list', 1, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Clean NOObs SEParator(integer) NOLabel ABbreviate(integer) Table Display Header');
    var self = this, ds = this.ds;
    var terms = sp.main ? this.varlist(sp.main, { ts: true }) : ds.vars.map(function (v) { return { name: v.name, ops: [], key: v.name }; });
    if (!ds.vars.length || !ds.N) return;
    var m = this.mask(sp.ifexp, sp.inr), rows = [];
    for (var i = 0; i < ds.N; i++) if (m[i]) rows.push(i);
    if (!rows.length) return;
    var cols = terms.map(function (t) {
      var v = self.getVar(t.name), vals = t.ops.length ? self.termValues(t) : v.v;
      var vv = { type: v.type, fmt: v.fmt, v: vals };
      var texts = rows.map(function (r) { return cellText(vv, r); });
      var w = texts.reduce(function (a, s) { return Math.max(a, s.length); }, 0);
      var head = t.key, hw = Math.max(w, Math.min(head.length, 8));
      w = Math.max(w, hw);
      return { head: abbrev(head, w), texts: texts, w: w, str: isStrType(v.type) };
    });
    var L = Math.max(3, String(rows[rows.length - 1] + 1).length);
    var inner = cols.map(function (c, k) { return (k === 0 ? ' ' : '   ') + padL(c.head, c.w); }).join('') + ' ';
    var sep = o.separator !== undefined ? +o.separator : 5;
    if (o.clean) {
      this.print('');
      this.print(rep(' ', L + 1) + cols.map(function (c) { return '   ' + padL(c.head, c.w); }).join('') + '  ');
      rows.forEach(function (r, j) {
        self.print(padL(String(r + 1), L) + '.' + cols.map(function (c) { return '   ' + padL(c.texts[j], c.w); }).join('') + '  ');
      });
      return;
    }
    var pre = o.noobs ? '  ' : rep(' ', L + 2);
    this.print('');
    this.print(pre + '+' + rep('-', inner.length) + '+');
    this.print(pre + '|' + inner + '|');
    this.print(pre + '|' + rep('-', inner.length) + '|');
    rows.forEach(function (r, j) {
      if (j > 0 && sep > 0 && j % sep === 0) self.print(pre + '|' + rep('-', inner.length) + '|');
      var line = cols.map(function (c, k) { return (k === 0 ? ' ' : '   ') + padL(c.texts[j], c.w); }).join('') + ' ';
      self.print((o.noobs ? '  ' : padL(String(r + 1), L) + '. ') + '|' + line + '|');
    });
    this.print(pre + '+' + rep('-', inner.length) + '+');
  });

  function validName(s) { return /^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(s) && ['_all', '_n', '_N', '_b', '_coef', '_cons', '_pi', '_pred', '_rc', '_se', '_skip', 'byte', 'double', 'float', 'if', 'in', 'int', 'long', 'using', 'with'].indexOf(s) < 0; }
  defcmd('generate', 1, function (rest, cmdname) {
    var sp = splitSyntax(rest);
    var m = /^(?:(byte|int|long|float|double|str\d+|str)\s+)?([^\s=]+)\s*=\s*(.*)$/.exec(sp.main);
    if (!m) err('invalid syntax', 198);
    var type = m[1] || null, name = m[2], expr = m[3].trim();
    if (!validName(name)) err(name + ' invalid name', 198);
    if (this.varIndex(name) >= 0) err(name + ' already defined', 110);
    if (!expr) err('invalid syntax', 198);
    if (!this.ds.vars.length && !this.ds.N) { /* no data: still evaluate for syntax */ }
    var f = this.compile(expr), msk = this.mask(sp.ifexp, sp.inr), n = this.ds.N, vals = new Array(n), miss = 0;
    if (f.isStr) {
      if (type && !/^str/.test(type)) err('type mismatch', 109);
      var len = 1;
      for (var i = 0; i < n; i++) { vals[i] = msk[i] ? String(f(i)) : ''; len = Math.max(len, utf8len(vals[i])); }
      var maxl = type && /^str\d+$/.test(type) ? +type.slice(3) : len;
      for (i = 0; i < n; i++) vals[i] = vals[i].slice(0, maxl);
      this.ds.vars.push({ name: name, type: 'str' + maxl, fmt: '%' + Math.max(9, maxl) + 's', label: '', v: vals });
    } else {
      if (type && /^str/.test(type)) err('type mismatch', 109);
      type = type || 'float';
      for (var j = 0; j < n; j++) { var x = msk[j] ? f(j) : MISS; if (typeof x === 'string') err('type mismatch', 109); vals[j] = storeVal(type, x); if (isMiss(vals[j])) miss++; }
      this.ds.vars.push({ name: name, type: type, fmt: type === 'double' || type === 'long' ? '%10.0g' : (type === 'int' ? '%8.0g' : (type === 'byte' ? '%8.0g' : '%9.0g')), label: '', v: vals });
      if (miss) this.print('(' + String(miss) + ' missing value' + (miss > 1 ? 's' : '') + ' generated)');
    }
    this.ds.changed = true;
  });
  defcmd('replace', 7, function (rest) {
    var sp = splitSyntax(rest);
    var m = /^([^\s=]+)\s*=\s*(.*)$/.exec(sp.main);
    if (!m) err('invalid syntax', 198);
    if (!m[2].trim()) err('invalid syntax', 198);
    var name = this.resolveVar(m[1]), v = this.getVar(name);
    var f = this.compile(m[2]), msk = this.mask(sp.ifexp, sp.inr), n = this.ds.N, ch = 0, tomiss = 0, nv = v.v.slice();
    if (!!f.isStr !== isStrType(v.type)) err('type mismatch', 109);
    var newType = v.type;
    for (var i = 0; i < n; i++) {
      if (!msk[i]) continue;
      var x = f(i);
      if (!isStrType(v.type)) {
        if (!fitsType(newType, x)) newType = (x === Math.floor(x) && Math.abs(x) < 2147483620) ? 'long' : (newType === 'double' ? 'double' : 'float');
      }
      nv[i] = x;
    }
    if (newType !== v.type) { this.print('(note: ' + name + ' was ' + v.type + ', now ' + newType + ')'); v.type = newType; }
    for (i = 0; i < n; i++) {
      if (!msk[i]) continue;
      var y = isStrType(v.type) ? nv[i] : storeVal(v.type, nv[i]);
      var old = v.v[i];
      var same = isStrType(v.type) ? old === y : ((isMiss(old) && isMiss(y)) || old === y);
      if (!same) { ch++; if (!isStrType(v.type) && isMiss(y)) tomiss++; }
      v.v[i] = y;
    }
    if (isStrType(v.type)) { var len = 1; v.v.forEach(function (s) { len = Math.max(len, utf8len(s)); }); if (len > +v.type.slice(3)) { v.type = 'str' + len; } }
    this.print('(' + String(ch) + ' real change' + (ch === 1 ? '' : 's') + ' made' + (tomiss ? ', ' + tomiss + ' to missing' : '') + ')');
    this.ds.changed = true;
  });
  defcmd('drop', 4, function (rest) {
    var sp = splitSyntax(rest), self = this;
    if (!sp.main && (sp.ifexp || sp.inr)) {
      var m = this.mask(sp.ifexp, sp.inr), keep = [];
      for (var i = 0; i < this.ds.N; i++) if (!m[i]) keep.push(i);
      var dropped = this.ds.N - keep.length;
      this.subsetRows(keep);
      this.print('(' + String(dropped) + ' observation' + (dropped === 1 ? '' : 's') + ' deleted)');
      return;
    }
    if (!sp.main) err('varlist required', 100);
    if (sp.main.trim() === '_all') { this.ds = emptyDS(); return; }
    var terms = this.varlist(sp.main);
    var names = terms.map(function (t) { return t.name; });
    this.ds.vars = this.ds.vars.filter(function (v) { return names.indexOf(v.name) < 0; });
    if (this.ds.ts && names.indexOf(this.ds.ts.tvar) >= 0) this.ds.ts = null;
    this.ds.changed = true;
  });
  defcmd('keep', 4, function (rest) {
    var sp = splitSyntax(rest);
    if (!sp.main && (sp.ifexp || sp.inr)) {
      var m = this.mask(sp.ifexp, sp.inr), keep = [];
      for (var i = 0; i < this.ds.N; i++) if (m[i]) keep.push(i);
      var dropped = this.ds.N - keep.length;
      this.subsetRows(keep);
      this.print('(' + String(dropped) + ' observation' + (dropped === 1 ? '' : 's') + ' deleted)');
      return;
    }
    var names = this.varlist(sp.main, { required: true }).map(function (t) { return t.name; });
    this.ds.vars = this.ds.vars.filter(function (v) { return names.indexOf(v.name) >= 0; });
    this.ds.changed = true;
  });
  Session.prototype.subsetRows = function (keep) {
    this.ds.vars.forEach(function (v) { v.v = keep.map(function (i) { return v.v[i]; }); });
    this.ds.N = keep.length; this.ds.changed = true;
  };
  defcmd('rename', 3, function (rest) {
    var t = rest.trim().split(/\s+/);
    if (t.length !== 2) err('invalid syntax', 198);
    var v = this.getVar(this.resolveVar(t[0]));
    if (!validName(t[1])) err(t[1] + ' invalid name', 198);
    if (this.varIndex(t[1]) >= 0) err(t[1] + ' already defined', 110);
    if (this.ds.ts && this.ds.ts.tvar === v.name) this.ds.ts.tvar = t[1];
    v.name = t[1]; this.ds.changed = true;
  });
  defcmd('label', 2, function (rest) {
    var m = /^(var|vari|varia|variab|variabl|variable)\s+(\S+)\s*(.*)$/.exec(rest.trim());
    if (m) { var v = this.getVar(this.resolveVar(m[2])); v.label = unquote(m[3]); this.ds.changed = true; return; }
    var t = rest.trim(), lm, self = this;
    this.ds.vlabels = this.ds.vlabels || {};
    if ((lm = /^(de|def|defi|defin|define)\s+([A-Za-z_]\w*)\s+(.*?)(?:,\s*(add|modify|replace))?$/.exec(t))) {
      var lname = lm[2], body = lm[3], map = {}, re = /\s*(-?\d+)\s+(?:"([^"]*)"|`"([^"]*)"'|(\S+))/g, mm, pos = 0;
      if (this.ds.vlabels[lname] && !lm[4]) err('label ' + lname + ' already defined', 110);
      if (lm[4] && this.ds.vlabels[lname]) Object.keys(this.ds.vlabels[lname]).forEach(function (k) { map[k] = self.ds.vlabels[lname][k]; });
      while ((mm = re.exec(body))) { if (mm.index !== pos) err('invalid syntax', 198); pos = re.lastIndex; map[mm[1]] = mm[2] !== undefined ? mm[2] : (mm[3] !== undefined ? mm[3] : mm[4]); }
      if (body.slice(pos).trim()) err('invalid syntax', 198);
      this.ds.vlabels[lname] = map;
      return;
    }
    if ((lm = /^(val|valu|value|values)\s+(.*)$/.exec(t))) {
      var words = lm[2].trim().split(/\s+/), lab = null;
      if (words.length > 1) lab = words.pop();
      if (lab === '.') lab = null;
      this.varlist(words.join(' '), { required: true }).forEach(function (tm) {
        var v = self.getVar(tm.name);
        if (isStrType(v.type)) err('may not label strings', 181);
        v.vlab = lab;
        // Stata widens a %#.0g display format to the longest label
        var L = lab && self.ds.vlabels[lab] ? Object.keys(self.ds.vlabels[lab]).reduce(function (a, k) { return Math.max(a, self.ds.vlabels[lab][k].length); }, 0) : 0, fm = /^%(\d+)\.0g$/.exec(v.fmt);
        if (fm && L > +fm[1]) v.fmt = '%' + L + '.0g';
      });
      this.ds.changed = true;
      return;
    }
    if (/^(l|li|lis|list)(\s|$)/.test(t)) {
      var names = t.split(/\s+/).slice(1); if (!names.length) names = Object.keys(this.ds.vlabels);
      names.forEach(function (nm) { var mp = self.ds.vlabels[nm]; if (!mp) err('value label ' + nm + ' not found', 111); self.print(nm + ':'); Object.keys(mp).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { self.print(padL(String(k), 11) + ' ' + mp[k]); }); });
      return;
    }
    if (/^drop\s+/.test(t)) { t.split(/\s+/).slice(1).forEach(function (nm) { delete self.ds.vlabels[nm]; }); return; }
    if (/^(data)\b/.test(t)) { this.print('(the simulator does not store a dataset label)', 'note'); return; }
    err('invalid syntax', 198);
  });
  defcmd('format', 3, function (rest) {
    var t = rest.trim().split(/\s+/), fmt = null;
    if (t.length < 2) err('invalid syntax', 198);
    if (/^%/.test(t[0])) { fmt = t.shift(); } else { fmt = t.pop(); }
    if (!N.validFmt(fmt)) err('invalid %format', 120);
    var self = this;
    this.varlist(t.join(' '), { required: true }).forEach(function (tm) {
      var v = self.getVar(tm.name);
      if (isStrType(v.type) !== /s$/.test(fmt)) err('invalid %format', 120);
      v.fmt = fmt;
    });
  });
  defcmd('order', 3, function (rest) {
    var names = this.varlist(rest, { required: true }).map(function (t) { return t.name; });
    var first = names.map(this.getVar, this), others = this.ds.vars.filter(function (v) { return names.indexOf(v.name) < 0; });
    this.ds.vars = first.concat(others); this.ds.changed = true;
  });
  defcmd('sort', 4, function (rest) {
    var sp = splitSyntax(rest), names = this.varlist(sp.main, { required: true }).map(function (t) { return t.name; });
    this.sortBy(names.map(function (n) { return { name: n, desc: false }; }));
    this.ds.sortedby = names;
  });
  defcmd('gsort', 5, function (rest) {
    var toks = rest.trim().split(/\s+/), self = this, keys = [];
    toks.forEach(function (t) { var desc = /^-/.test(t); keys.push({ name: self.resolveVar(t.replace(/^[+-]/, '')), desc: desc }); });
    this.sortBy(keys);
    this.ds.sortedby = keys.every(function (k) { return !k.desc; }) ? keys.map(function (k) { return k.name; }) : [];
  });
  Session.prototype.sortBy = function (keys) {
    var self = this, idx = [];
    for (var i = 0; i < this.ds.N; i++) idx.push(i);
    var cols = keys.map(function (k) { return { v: self.getVar(k.name).v, d: k.desc }; });
    idx.sort(function (a, b) {
      for (var k = 0; k < cols.length; k++) {
        var x = cols[k].v[a], y = cols[k].v[b];
        if (typeof x === 'number') { x = isMiss(x) ? Infinity : x; y = isMiss(y) ? Infinity : y; }
        if (x < y) return cols[k].d ? 1 : -1;
        if (x > y) return cols[k].d ? -1 : 1;
      }
      return a - b;
    });
    this.subsetRows(idx);
  };
  defcmd('count', 3, function (rest) {
    var sp = splitSyntax(rest);
    var m = this.mask(sp.ifexp, sp.inr), c = 0;
    m.forEach(function (x) { if (x) c++; });
    this.print(padL(N.commas(String(c)), 5));
    this.r = { scalars: { N: c }, macros: {}, matrices: {} };
  });
  defcmd('egen', 4, function (rest) {
    var sp = splitSyntax(rest), m = /^(?:(byte|int|long|float|double)\s+)?(\w+)\s*=\s*(\w+)\((.*)\)\s*$/.exec(sp.main);
    if (!m) err('invalid syntax', 198);
    var name = m[2]; if (this.varIndex(name) >= 0) err(name + ' already defined', 110);
    var f = this.compile(m[4]), msk = this.mask(sp.ifexp, sp.inr), n = this.ds.N, xs = [];
    for (var i = 0; i < n; i++) if (msk[i]) { var x = f(i); if (!isMiss(x)) xs.push(x); }
    var st = moments(xs), val;
    switch (m[3]) {
      case 'mean': val = st.mean; break; case 'sd': val = Math.sqrt(st.Var); break; case 'min': val = st.min; break; case 'max': val = st.max; break;
      case 'total': case 'sum': val = st.sum; break; case 'count': val = st.N; break; case 'median': val = pctile(xs.slice().sort(function (a, b) { return a - b; }), 50); break;
      default: this.print('(the simulator does not have the egen function ' + m[3] + '())', 'note'); return;
    }
    var type = m[1] || 'float', vals = [];
    for (i = 0; i < n; i++) vals.push(msk[i] ? storeVal(type, val) : MISS);
    this.ds.vars.push({ name: name, type: type, fmt: '%9.0g', label: '', v: vals });
    var miss = vals.filter(isMiss).length;
    if (miss) this.print('(' + miss + ' missing value' + (miss > 1 ? 's' : '') + ' generated)');
  });

  /* ================================================================== */
  /* tsset                                                                */
  /* ================================================================== */
  var TS_UNITS = { daily: ['d', 'day', '%td'], weekly: ['w', 'week', '%tw'], monthly: ['m', 'month', '%tm'], quarterly: ['q', 'quarter', '%tq'], halfyearly: ['h', 'halfyear', '%th'], yearly: ['y', 'year', '%ty'], generic: ['g', 'unit', ''] };
  defcmd('tsset', 5, function (rest) {
    var sp = splitSyntax(rest), opts = parseOptions(sp.opts), unit = null, self = this;
    opts.forEach(function (o) {
      var w = o.name.toLowerCase();
      for (var k in TS_UNITS) if (k.indexOf(w) === 0 && w.length >= 1) unit = k;
      if (w === 'clear') { self.ds.ts = null; unit = 'clear'; }
      if (w === 'delta') {}
      if (!unit && w !== 'delta' && w !== 'noquery' && w !== 'clear') err('option ' + o.name + ' not allowed', 198);
    });
    if (unit === 'clear') return;
    if (!sp.main) {
      if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111);
      this.tsReport();
      return;
    }
    var terms = sp.main.trim().split(/\s+/);
    if (terms.length > 1) { this.print('(the simulator does not support panel data)', 'note'); return; }
    if (this.varIndex(terms[0]) < 0 && !this.ds.vars.some(function (v) { return v.name.indexOf(terms[0]) === 0; })) err('variable ' + terms[0] + ' not found', 111);
    var tv = this.getVar(this.resolveVar(terms[0]));
    // sort and check duplicates
    this.sortBy([{ name: tv.name, desc: false }]);
    this.ds.sortedby = [tv.name];
    var seen = {};
    for (var i = 0; i < tv.v.length; i++) { var x = tv.v[i]; if (isMiss(x)) continue; if (seen[x]) err('repeated time values in sample', 451); seen[x] = 1; }
    if (unit && unit !== 'generic') { var u = TS_UNITS[unit]; if (!/^%t/.test(tv.fmt) || tv.fmt.charAt(2) !== u[0]) tv.fmt = u[2]; }
    var unitName = unit ? TS_UNITS[unit][1] : (/^%t[dwmqhy]/.test(tv.fmt) ? { d: 'day', w: 'week', m: 'month', q: 'quarter', h: 'halfyear', y: 'year' }[tv.fmt.charAt(2)] : 'unit');
    if (!unit && /^%t[dwmqhy]/.test(tv.fmt)) unit = 'x';
    this.ds.ts = { tvar: tv.name, delta: 1, unit: unitName };
    this.tsReport();
  });
  Session.prototype.tsReport = function () {
    var ts = this.ds.ts, tv = this.getVar(ts.tvar), lo = Infinity, hi = -Infinity;
    tv.v.forEach(function (x) { if (!isMiss(x)) { if (x < lo) lo = x; if (x > hi) hi = x; } });
    var f = function (x) { return /^%t/.test(tv.fmt) ? N.fmtNum(x, tv.fmt).trim() : String(x); };
    var gaps = this.tsGaps();
    this.print('        time variable:  ' + ts.tvar + ', ' + f(lo) + ' to ' + f(hi) + (gaps ? ', but with ' + (gaps === 1 ? 'a gap' : 'gaps') : ''));
    this.print('                delta:  1 ' + ts.unit);
  };
  Session.prototype.tsGaps = function () {
    var tv = this.getVar(this.ds.ts.tvar).v.filter(function (x) { return !isMiss(x); }).sort(function (a, b) { return a - b; }), g = 0;
    for (var i = 1; i < tv.length; i++) if (tv[i] - tv[i - 1] > 1) g++;
    return g;
  };
  defcmd('tsreport', 5, function (rest) {
    if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111);
    var tv = this.getVar(this.ds.ts.tvar), xs = tv.v.filter(function (x) { return !isMiss(x); });
    var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
    var f = function (x) { return /^%t/.test(tv.fmt) ? N.fmtNum(x, tv.fmt).trim() : String(x); };
    this.print('');
    this.print('Time variable:    ' + tv.name);
    this.print('-------------------------');
    this.print('Starting period = ' + padL(f(lo), 7));
    this.print('Ending period   = ' + padL(f(hi), 7));
    this.print('Observations    = ' + padL(String(xs.length), 7));
    this.print('Number of gaps  = ' + padL(String(this.tsGaps()), 7));
  });

  /* ================================================================== */
  /* display, return list, ereturn list                                   */
  /* ================================================================== */
  defcmd('display', 2, function (rest) {
    var s = rest, i = 0, out = '', fmt = null, self = this, lines = [];
    function skipWs() { while (i < s.length && /\s/.test(s.charAt(i))) i++; }
    while (true) {
      skipWs();
      if (i >= s.length) break;
      var c = s.charAt(i), m;
      if (c === '"') { var j = s.indexOf('"', i + 1); if (j < 0) j = s.length; out += s.slice(i + 1, j); i = j + 1; continue; }
      if (c === '`' && s.charAt(i + 1) === '"') { var k = s.indexOf('"\'', i + 2); if (k < 0) k = s.length; out += s.slice(i + 2, k); i = k + 2; continue; }
      if (c === '%') { m = /^%-?\d*\.?\d*[a-zA-Z]+(?:[A-Za-z./ _]*)?/.exec(s.slice(i)); var fm = /^%-?\d+\.\d+[gfe]c?|^%-?\d*t[dwmqhyc][A-Za-z./_]*|^%-?\d+s/.exec(s.slice(i)); if (!fm) err('invalid syntax', 198); fmt = fm[0]; i += fmt.length; continue; }
      if ((m = /^_(n|newline)(\((\d+)\))?/.exec(s.slice(i))) && !/^_n[A-Za-z0-9_]/.test(s.slice(i)) || (m = /^_newline(\((\d+)\))?/.exec(s.slice(i)))) {
        var cnt = m[3] ? +m[3] : (m[2] && /^\(\d+\)$/.test(m[2]) ? +m[2].slice(1, -1) : 1);
        lines.push(out); for (var q = 1; q < cnt; q++) lines.push(''); out = ''; i += m[0].length; continue;
      }
      if ((m = /^_(col|column)\((\d+)\)/.exec(s.slice(i)))) { while (out.length < +m[2] - 1) out += ' '; i += m[0].length; continue; }
      if ((m = /^_(skip)\((\d+)\)/.exec(s.slice(i)))) { out += rep(' ', +m[2]); i += m[0].length; continue; }
      if ((m = /^_(dup)\((\d+)\)\s*"([^"]*)"/.exec(s.slice(i)))) { out += rep(m[3], +m[2]); i += m[0].length; continue; }
      if ((m = /^(as\s+(text|txt|result|res|error|err|input|inp)|in\s+(red|green|yellow|white|blue|smcl|gr|ye|wh|bl)|_c(ontinue)?)\b/.exec(s.slice(i)))) { i += m[0].length; continue; }
      // expression: read until a top-level string literal or format starts
      var j2 = i, depth = 0, q2 = false;
      for (; j2 < s.length; j2++) {
        var ch = s.charAt(j2);
        if (ch === '(' || ch === '[') depth++;
        if (ch === ')' || ch === ']') depth--;
        if (depth <= 0 && (ch === '"' || ch === '%') && j2 > i) break;
        if (depth <= 0 && /\s/.test(ch)) {
          // a new token begins after whitespace if previous token looks complete and next isn't an operator
          var prev = s.slice(i, j2).trim(), nxt = s.slice(j2).trim();
          if (prev && !/[-+*\/^<>=&|!~,(]$/.test(prev) && nxt && !/^[-+*\/^<>=&|!~,)\]]/.test(nxt)) break;
        }
      }
      var ex = s.slice(i, j2).trim(); i = j2;
      if (depth > 0) err("too few ')' or ']'", 132);
      var v = self.evalScalar(ex);
      if (typeof v === 'string') out += v;
      else out += fmt ? N.fmtNum(v, fmt) : N.fmtDisplay(v);
      fmt = null;
    }
    lines.push(out);
    lines.forEach(function (l) { self.print(l); });
  });
  function retLines(self, obj, kind) {
    var sc = obj.scalars || {}, ma = obj.macros || {}, mx = obj.matrices || {};
    var keys = Object.keys(sc), mk = Object.keys(ma), xk = Object.keys(mx);
    var pre = kind;
    if (keys.length) {
      self.print(''); self.print('scalars:');
      keys.forEach(function (k) { self.print(padL(pre + '(' + k + ')', 22) + ' =  ' + fmtRet(sc[k])); });
    }
    if (mk.length) {
      self.print(''); self.print('macros:');
      mk.forEach(function (k) { self.print(padL(pre + '(' + k + ')', 22) + ' : "' + ma[k] + '"'); });
    }
    if (xk.length) {
      self.print(''); self.print('matrices:');
      xk.forEach(function (k) { var M = mx[k]; self.print(padL(pre + '(' + k + ')', 22) + ' :  ' + M.length + ' x ' + M[0].length); });
    }
    if (kind === 'e' && obj.sample) { self.print(''); self.print('functions:'); self.print(padL('e(sample)', 22) + '   '); }
  }
  function fmtRet(x) {
    if (typeof x === 'string') return x;
    if (isMiss(x)) return '.';
    return N.gCore(x, 18).trim();
  }
  defcmd('return', 3, function (rest) {
    if (!/^li(s(t)?)?\b/.test(rest.trim())) err('invalid syntax', 198);
    retLines(this, this.r, 'r');
  });
  defcmd('ereturn', 4, function (rest) {
    if (!/^li(s(t)?)?\b/.test(rest.trim())) err('invalid syntax', 198);
    if (!this.e) return;
    var e = this.e, obj = { scalars: e.scalars, macros: e.macros, matrices: {}, sample: true };
    if (e.b) { obj.matrices.b = [e.b.v]; obj.matrices.V = e.V; }
    if (e.extraMatrices) for (var k in e.extraMatrices) obj.matrices[k] = e.extraMatrices[k];
    retLines(this, obj, 'e');
  });
  defcmd('matrix', 3, function (rest) {
    var m = /^(list|li|lis)\s+e\((b|V)\)\s*(,\s*format\((%[^)]+)\))?\s*$/.exec(rest.trim());
    if (!m) { this.print('(of matrices the simulator only has matrix list e(b) and e(V))', 'note'); return; }
    if (!this.e || !this.e.b) err('matrix e(' + m[2] + ') not found', 111);
    var e = this.e, names = e.b.names, fmt = m[4] || '%10.0g', w = N.fmtWidth(fmt), self = this;
    var cw = Math.max(w, 10) + 2;
    this.print('');
    if (m[2] === 'b') {
      this.print('e(b)[1,' + names.length + ']');
      this.print('    ' + names.map(function (n) { return padL(n, cw); }).join(''));
      this.print('y1  ' + e.b.v.map(function (x) { return padL(N.fmtNum(x, fmt).trim(), cw); }).join(''));
    } else {
      this.print('symmetric e(V)[' + names.length + ',' + names.length + ']');
      var nw = Math.max.apply(null, names.map(function (n) { return n.length; }));
      this.print(rep(' ', nw) + names.map(function (n) { return padL(n, cw); }).join(''));
      names.forEach(function (n, i) {
        var row = padL(n, nw);
        for (var j = 0; j <= i; j++) row += padL(N.fmtNum(e.V[i][j], fmt).trim(), cw);
        self.print(row);
      });
    }
  });

  /* ================================================================== */
  /* Shared statistics helpers                                            */
  /* ================================================================== */
  function moments(xs, w) {
    var n = xs.length, s = 0, i;
    for (i = 0; i < n; i++) s += xs[i];
    var mean = s / n, m2 = 0, m3 = 0, m4 = 0, mn = Infinity, mx = -Infinity;
    for (i = 0; i < n; i++) { var d = xs[i] - mean; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; if (xs[i] < mn) mn = xs[i]; if (xs[i] > mx) mx = xs[i]; }
    var Var = n > 1 ? m2 / (n - 1) : (n === 1 ? 0 : MISS);
    var mm2 = m2 / n;
    return { N: n, sum: s, mean: n ? mean : MISS, Var: n ? Var : MISS, sd: n > 1 ? Math.sqrt(Var) : (n === 1 ? 0 : MISS), min: n ? mn : MISS, max: n ? mx : MISS,
      skew: mm2 > 0 ? (m3 / n) / Math.pow(mm2, 1.5) : MISS, kurt: mm2 > 0 ? (m4 / n) / (mm2 * mm2) : MISS };
  }
  /* Stata summarize percentile (sorted xs) */
  function pctile(xs, p) {
    var n = xs.length; if (!n) return MISS;
    var P = n * p / 100, i = Math.floor(P);
    if (Math.abs(P - Math.round(P)) < 1e-9 && Math.round(P) >= 1) { i = Math.round(P); return i >= n ? xs[n - 1] : (xs[i - 1] + xs[i]) / 2; }
    return xs[Math.min(n - 1, Math.ceil(P) - 1)];
  }

  /* registry so that other modules can add commands */
  function exportAPI() {
    return {
      VERSION: VERSION, Session: Session, StataError: StataError, err: err, defcmd: defcmd, CMDS: CMDS, FUN: FUN,
      splitSyntax: splitSyntax, parseOptions: parseOptions, matchOptions: matchOptions, unquote: unquote, abbrev: abbrev, rep: rep, Line: Line,
      moments: moments, pctile: pctile, isStrType: isStrType, storeVal: storeVal, echoLines: echoLines, emptyDS: emptyDS, opLabel: opLabel, cellText: cellText,
      num: N, findCmd: findCmd, KNOWN: KNOWN
    };
  }
  return exportAPI();
});
}).call(NS, undefined, NS);
/* ---- src/stats.js ---- */
(function (module, self) {
/* STSIM statistics commands: summarize, tabulate, tabstat, mean, ttest, correlate, pwcorr,
   regress and its postestimation (predict, estat, test, lincom), mvtest normality, sktest,
   newey, prais, and the graph commands (which return a graph description for stsim-graph.js).
   Output layouts follow Stata 13 (ado sources and logs of real runs). No DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./stsim-engine.js'));
  else factory(root.STSIM);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';
  var N = S.num, MISS = NaN, isMiss = N.isMiss, padL = N.padL, padR = N.padR, fmtG = N.fmtG, fmtF = N.fmtF;
  var err = S.err, defcmd = S.defcmd, splitSyntax = S.splitSyntax, parseOptions = S.parseOptions, matchOptions = S.matchOptions,
    unquote = S.unquote, abbrev = S.abbrev, rep = S.rep, Line = S.Line, moments = S.moments, pctile = S.pctile, isStrType = S.isStrType;
  var P = S.Session.prototype;
  function g(x, w) { return fmtG(x, w); }
  function G11(x) { return ' ' + fmtG(x, 11); }
  function numArr(n, v) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = v; return a; }

  /* values of terms over a mask: rows with all values non-missing */
  P.sampleRows = function (cols, msk) {
    var rows = [];
    for (var i = 0; i < this.ds.N; i++) {
      if (!msk[i]) continue;
      var ok = true;
      for (var k = 0; k < cols.length; k++) { var x = cols[k][i]; if (typeof x === 'string' ? false : isMiss(x)) { ok = false; break; } }
      if (ok) rows.push(i);
    }
    return rows;
  };
  function setR(self, scalars, macros, matrices) { self.r = { scalars: scalars || {}, macros: macros || {}, matrices: matrices || {} }; }

  /* ================================================================== */
  /* summarize                                                            */
  /* ================================================================== */
  defcmd('summarize', 2, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Detail MEANonly Format SEParator(integer)');
    var self = this, terms = this.varlist(sp.main, { defaultAll: true, ts: true });
    if (!this.ds.vars.length) return;
    var msk = this.mask(sp.ifexp, sp.inr);
    var sep = o.separator !== undefined ? +o.separator : 5;
    var last = null;
    if (!o.detail && !o.meanonly) {
      this.print('');
      this.print('    Variable |       Obs        Mean    Std. Dev.       Min        Max');
      this.print('-------------+--------------------------------------------------------');
    }
    terms.forEach(function (t, k) {
      var v = self.getVar(t.name), str = isStrType(v.type);
      var vals = str ? [] : self.termValues(t), xs = [];
      if (!str) for (var i = 0; i < self.ds.N; i++) if (msk[i] && !isMiss(vals[i])) xs.push(vals[i]);
      var st = moments(xs);
      if (o.meanonly) { last = st; return; }
      var name = abbrev(t.key, 12);
      if (!o.detail) {
        if (k > 0 && sep && k % sep === 0) self.print('-------------+--------------------------------------------------------');
        if (str || xs.length === 0) self.print(padL(name, 12) + ' |' + padL('0', 10));
        else self.print(padL(name, 12) + ' |' + padL(String(st.N), 10) + '   ' + g(st.mean, 9) + '   ' + g(st.sd, 9) + '  ' + g(st.min, 9) + '  ' + g(st.max, 9));
        last = st; last.str = str;
        return;
      }
      // detail
      var lab = v.label || t.key;
      self.print('');
      self.print(rep(' ', Math.floor((61 - lab.length) / 2)) + lab);
      self.print(rep('-', 61));
      if (str || !xs.length) { self.print('no observations'); last = st; return; }
      xs.sort(function (a, b) { return a - b; });
      var pc = [1, 5, 10, 25, 50, 75, 90, 95, 99].map(function (p) { return pctile(xs, p); });
      var n = xs.length, sm = [xs[0], xs[1], xs[2], xs[3]], lg = [xs[n - 4], xs[n - 3], xs[n - 2], xs[n - 1]];
      function L(lbl, val, side) { return padL(lbl, 3) + '  ' + padL(g(val, 9), 11) + (side === undefined ? '' : '      ' + g(side, 9)); }
      function R(lbl, val) { return '       ' + padR(lbl, 12) + '  ' + g(val, 9); }
      self.print('      Percentiles      Smallest');
      self.print(L(' 1%', pc[0], sm[0]));
      self.print(L(' 5%', pc[1], sm[1]));
      self.print(L('10%', pc[2], sm[2]) + R('Obs', st.N));
      self.print(L('25%', pc[3], sm[3]) + R('Sum of Wgt.', st.N));
      self.print('');
      self.print(padR(L('50%', pc[4]), 31) + R('Mean', st.mean));
      self.print(rep(' ', 24) + 'Largest' + R('Std. Dev.', st.sd));
      self.print(L('75%', pc[5], lg[0]));
      self.print(L('90%', pc[6], lg[1]) + R('Variance', st.Var));
      self.print(L('95%', pc[7], lg[2]) + R('Skewness', st.skew));
      self.print(L('99%', pc[8], lg[3]) + R('Kurtosis', st.kurt));
      last = st; last.detail = true; last.pc = pc;
    });
    if (last) {
      var r = { N: last.N, sum_w: last.N, mean: last.mean, Var: last.Var, sd: last.sd };
      if (last.str) r = { N: 0, sum_w: 0 };
      if (last.detail) { r.skewness = last.skew; r.kurtosis = last.kurt; r.sum = last.sum; r.min = last.min; r.max = last.max; ['p1', 'p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95', 'p99'].forEach(function (k, i) { r[k] = last.pc[i]; }); }
      else if (!last.str) { r.min = last.min; r.max = last.max; r.sum = last.sum; }
      if (o.meanonly) r = { N: last.N, sum_w: last.N, mean: last.mean, min: last.min, max: last.max, sum: last.sum };
      setR(this, r);
    }
  });

  /* ================================================================== */
  /* tabulate / tab1                                                      */
  /* ================================================================== */
  function tabValue(v, x) {
    if (isStrType(v.type)) return x;
    if (/^%t/.test(v.fmt)) return N.fmtNum(x, v.fmt).trim();
    return isMiss(x) ? '.' : g(x, 9).trim();
  }
  function levels(vals, rows, str) {
    var seen = {}, lv = [];
    rows.forEach(function (i) { var x = vals[i]; var k = str ? 's' + x : (isMiss(x) ? 'm' : 'n' + x); if (!seen[k]) { seen[k] = 1; lv.push(x); } });
    lv.sort(function (a, b) { if (str) return a < b ? -1 : a > b ? 1 : 0; var x = isMiss(a) ? Infinity : a, y = isMiss(b) ? Infinity : b; return x - y; });
    return lv;
  }
  function same(a, b) { return a === b || (typeof a === 'number' && isMiss(a) && isMiss(b)); }
  /* text of a value: its value label when the variable has one (1.6.0) */
  P.valText = function (v, x, nolabel) {
    var L = !nolabel && v.vlab && this.ds.vlabels && this.ds.vlabels[v.vlab];
    if (L && typeof x === 'number' && !isMiss(x) && L[String(x)] !== undefined) return L[String(x)];
    return tabValue(v, x);
  };
  P.tab1 = function (t, msk, o) {
    var v = this.getVar(t.name), vals = this.termValues(t), str = isStrType(v.type), self = this;
    var rows = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && (o.missing || (str ? vals[i] !== '' : !isMiss(vals[i])))) rows.push(i);
    if (!rows.length) { this.print('no observations'); return; }
    var lv = levels(vals, rows, str), n = rows.length, cum = 0;
    var texts = lv.map(function (x) { return self.valText(v, x, o.nolabel); });
    var w = Math.max(11, texts.reduce(function (a, x) { return Math.max(a, x.length); }, 0));
    var name = abbrev(t.key, w === 11 ? 10 : w);
    this.print('');
    this.print(padL(name, w) + ' |      Freq.     Percent        Cum.');
    this.print(rep('-', w + 1) + '+-----------------------------------');
    lv.forEach(function (x, q) {
      var c = rows.filter(function (i) { return same(vals[i], x); }).length;
      cum += c;
      self.print(padL(texts[q], w) + ' |' + padL(N.commas(String(c)), 11) + padL((100 * c / n).toFixed(2), 12) + padL((100 * cum / n).toFixed(2), 12));
    });
    this.print(rep('-', w + 1) + '+-----------------------------------');
    this.print(padL('Total', w) + ' |' + padL(N.commas(String(n)), 11) + padL('100.00', 12));
    if (o.generate !== undefined) {
      // tabulate x, generate(stub): stub1 ... stubk, byte 0/1, label "x== 1.0000" (Stata 13)
      var stub = String(o.generate).trim();
      if (!/^[A-Za-z_]\w*$/.test(stub)) err(stub + ' invalid name', 198);
      lv.forEach(function (x, q) { if (self.ds.vars.some(function (vv) { return vv.name === stub + (q + 1); })) err(stub + (q + 1) + ' already defined', 110); });
      lv.forEach(function (x, q) {
        var col = new Array(self.ds.N);
        for (var r = 0; r < self.ds.N; r++) col[r] = (str ? vals[r] === '' : isMiss(vals[r])) ? MISS : (same(vals[r], x) ? 1 : 0);
        var lab = t.name + '==' + (str ? x : (Math.abs(x) < 1e6 && x === Math.round(x * 1e4) / 1e4 ? padL(x.toFixed(4), 7) : String(x)));
        if (v.vlab && self.ds.vlabels && self.ds.vlabels[v.vlab] && self.ds.vlabels[v.vlab][String(x)] !== undefined) lab = t.name + '==' + self.ds.vlabels[v.vlab][String(x)];
        self.ds.vars.push({ name: stub + (q + 1), type: 'byte', fmt: '%8.0g', label: lab, v: col });
      });
      this.ds.changed = true;
    }
    setR(this, { N: n, r: lv.length });
  };
  defcmd('tabulate', 2, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Missing ROw COlumn CEll CHi2 NOFreq Generate(string) Sort NOLabel Key NOKey');
    var terms = this.varlist(sp.main, { required: true });
    if (terms.length > 2) err('too many variables specified', 103);
    var msk = this.mask(sp.ifexp, sp.inr);
    if (terms.length === 1) return this.tab1(terms[0], msk, o);
    if (o.generate !== undefined) err('option generate() not allowed', 198);
    // two-way: cells = frequency, row %, column %, cell % (in this order, as Stata 13)
    var self = this, v1 = this.getVar(terms[0].name), v2 = this.getVar(terms[1].name), a = v1.v, b = v2.v;
    var s1 = isStrType(v1.type), s2 = isStrType(v2.type), rows = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && (s1 ? a[i] !== '' : !isMiss(a[i])) && (s2 ? b[i] !== '' : !isMiss(b[i]))) rows.push(i);
    if (!rows.length) { this.print('no observations'); return; }
    var r1 = levels(a, rows, s1), c1 = levels(b, rows, s2), n = rows.length;
    var items = [];
    if (!o.nofreq) items.push('frequency');
    if (o.row) items.push('row percentage');
    if (o.column) items.push('column percentage');
    if (o.cell) items.push('cell percentage');
    if (!items.length) err('nothing to display', 198);
    if ((items.length > 1 || o.key) && !o.nokey) {
      var kw = items.reduce(function (m, x) { return Math.max(m, x.length); }, 3) + 2;
      this.print('');
      this.print('+' + rep('-', kw) + '+');
      this.print('| ' + padR('Key', kw - 1) + '|');
      this.print('|' + rep('-', kw) + '|');
      items.forEach(function (x) { var l = Math.floor((kw - x.length) / 2); self.print('|' + rep(' ', l) + x + rep(' ', kw - l - x.length) + '|'); });
      this.print('+' + rep('-', kw) + '+');
    }
    var rt = r1.map(function (x) { return self.valText(v1, x, o.nolabel); }), ct = c1.map(function (x) { return abbrev(self.valText(v2, x, o.nolabel), 10); });
    var w = Math.max(10, rt.reduce(function (m, x) { return Math.max(m, x.length); }, 0));
    var W = c1.length * 11;
    var cnt = r1.map(function (rv) { return c1.map(function (cv) { return rows.filter(function (i) { return same(a[i], rv) && same(b[i], cv); }).length; }); });
    var rowTot = cnt.map(function (r) { return r.reduce(function (x, y) { return x + y; }, 0); });
    var colTot = c1.map(function (cv, j) { return cnt.reduce(function (x, r) { return x + r[j]; }, 0); });
    this.print('');
    var head = abbrev(terms[1].key, W);
    this.print(rep(' ', w + 1) + '|' + rep(' ', Math.ceil((W - head.length) / 2)) + head);
    this.print(padL(abbrev(terms[0].key, w), w) + ' |' + ct.map(function (c) { return padL(c, 10) + ' '; }).join('') + '|     Total');
    var sep = rep('-', w + 1) + '+' + rep('-', W) + '+' + rep('-', 10);
    this.print(sep);
    function block(label, cells, tot, rTot) {
      items.forEach(function (it, q) {
        var cellsS = cells.map(function (c, j) {
          if (it === 'frequency') return padL(N.commas(String(c)), 10);
          if (it === 'row percentage') return padL((rTot ? 100 * c / rTot : 0).toFixed(2), 10);
          if (it === 'column percentage') return padL((colTot[j] ? 100 * c / colTot[j] : 0).toFixed(2), 10);
          return padL((100 * c / n).toFixed(2), 10);
        });
        var totS = it === 'frequency' ? padL(N.commas(String(tot)), 10) : it === 'row percentage' ? padL('100.00', 10) : it === 'column percentage' ? padL((100 * tot / n).toFixed(2), 10) : padL((100 * tot / n).toFixed(2), 10);
        self.print((q === 0 ? padL(label, w) : rep(' ', w)) + ' |' + cellsS.map(function (x) { return x + ' '; }).join('') + '|' + totS + ' ');
      });
    }
    r1.forEach(function (rv, k) {
      block(rt[k], cnt[k], rowTot[k], rowTot[k]);
      if (items.length > 1) self.print(sep);
    });
    if (items.length === 1) this.print(sep);
    block('Total', colTot, n, n);
    this.print('');
    setR(this, { N: n, r: r1.length, c: c1.length });
  });
  defcmd('tab1', 4, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Missing NOLabel Sort');
    var self = this, terms = this.varlist(sp.main, { required: true }), msk = this.mask(sp.ifexp, sp.inr);
    terms.forEach(function (t) { self.print(''); self.print('-> tabulation of ' + t.key + '  '); self.tab1(t, msk, o); });
  });

  /* ================================================================== */
  /* tabstat                                                              */
  /* ================================================================== */
  var STATNAMES = { mean: 'mean', count: 'N', n: 'N', sum: 'sum', max: 'max', min: 'min', range: 'range', sd: 'sd', variance: 'variance', var: 'variance', cv: 'cv',
    semean: 'se(mean)', skewness: 'skewness', kurtosis: 'kurtosis', p1: 'p1', p5: 'p5', p10: 'p10', p25: 'p25', median: 'p50', p50: 'p50', p75: 'p75', p90: 'p90', p95: 'p95', p99: 'p99', iqr: 'iqr', q: 'q' };
  function statVal(name, xs) {
    var st = moments(xs), s = xs.slice().sort(function (a, b) { return a - b; });
    switch (name) {
      case 'mean': return st.mean; case 'count': case 'n': return st.N; case 'sum': return st.sum; case 'max': return st.max; case 'min': return st.min;
      case 'range': return st.max - st.min; case 'sd': return st.sd; case 'variance': case 'var': return st.Var; case 'cv': return st.sd / st.mean;
      case 'semean': return st.sd / Math.sqrt(st.N); case 'skewness': return st.skew; case 'kurtosis': return st.kurt; case 'iqr': return pctile(s, 75) - pctile(s, 25);
      case 'median': return pctile(s, 50);
    }
    var m = /^p(\d+)$/.exec(name); if (m) return pctile(s, +m[1]);
    return MISS;
  }
  defcmd('tabstat', 7, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'BY(string) Statistics(string) STATs(string) COLumns(string) Format(string) NOTotal Missing LOngstub');
    var self = this, terms = this.varlist(sp.main, { required: true, numeric: true }), msk = this.mask(sp.ifexp, sp.inr);
    var stats = (o.statistics || o.stats) ? (o.statistics || o.stats).trim().split(/\s+/) : ['mean'];
    stats.forEach(function (s) { if (!(s in STATNAMES) && !/^p\d+$/.test(s)) err(s + ' invalid statistic', 198); });
    var cols = terms.map(function (t) { return self.termValues(t); });
    function vals(k, extra) { var xs = []; for (var i = 0; i < self.ds.N; i++) if (msk[i] && (!extra || extra(i)) && !isMiss(cols[k][i])) xs.push(cols[k][i]); return xs; }
    var lab = function (s) { return STATNAMES[s] || s; };
    this.print('');
    if (o.by) {
      var bt = this.varlist(o.by)[0], bv = this.getVar(bt.name), bstr = isStrType(bv.type);
      var rowsAll = []; for (var i = 0; i < this.ds.N; i++) if (msk[i] && (bstr ? true : !isMiss(bv.v[i]))) rowsAll.push(i);
      var lv = levels(bv.v, rowsAll, bstr);
      this.print('Summary for variables: ' + terms.map(function (t) { return t.key; }).join(' '));
      this.print('     by categories of: ' + bt.name + ' (' + (bv.label || bt.name) + ')');
      this.print('');
      if (terms.length === 1) {
        var wN = Math.max(8, bt.name.length);
        this.print(padL(bt.name, wN) + ' |' + stats.map(function (s) { return padL(lab(s), 10); }).join(''));
        this.print(rep('-', wN + 1) + '+' + rep('-', 10 * stats.length));
        lv.forEach(function (x) {
          var xs = vals(0, function (i) { return same(bv.v[i], x); });
          self.print(padL(tabValue(bv, x), wN) + ' |' + stats.map(function (s) { return ' ' + g(statVal(s, xs), 9); }).join(''));
        });
        this.print(rep('-', wN + 1) + '+' + rep('-', 10 * stats.length));
        if (!o.nototal) { var xa = vals(0); this.print(padL('Total', wN) + ' |' + stats.map(function (s) { return ' ' + g(statVal(s, xa), 9); }).join('')); }
        this.print(rep('-', wN + 2 + 10 * stats.length));
      } else {
        this.print('(tabstat with several variables and by() is shown one variable at a time)', 'note');
      }
      return;
    }
    if (terms.length === 1 && stats.length >= 1 && !o.columns) {
      this.print('    variable |' + stats.map(function (s) { return padL(lab(s), 10); }).join(''));
      this.print('-------------+' + rep('-', 10 * stats.length));
      var xs1 = vals(0);
      this.print(padL(abbrev(terms[0].key, 12), 12) + ' |' + stats.map(function (s) { return ' ' + g(statVal(s, xs1), 9); }).join(''));
      this.print(rep('-', 14 + 10 * stats.length));
      return;
    }
    this.print('   stats |' + terms.map(function (t) { return padL(abbrev(t.key, 8), 10); }).join(''));
    this.print('---------+' + rep('-', 10 * terms.length));
    stats.forEach(function (s) {
      self.print(padL(lab(s), 8) + ' |' + terms.map(function (t, k) { return ' ' + g(statVal(s, vals(k)), 9); }).join(''));
    });
    this.print(rep('-', 10 + 10 * terms.length));
  });

  /* ================================================================== */
  /* mean                                                                 */
  /* ================================================================== */
  defcmd('mean', 4, function (rest) {
    var sp = splitSyntax(rest);
    if (!sp.main && !sp.ifexp && !sp.inr) { if (!this.e || this.e.cmd !== 'mean') err('last estimates not found', 301); return this.meanDisplay(this.e); }
    var o = matchOptions(parseOptions(sp.opts), 'OVer(string) Level(real) NOLegend');
    var self = this, terms = this.varlist(sp.main, { required: true, numeric: true }), msk = this.mask(sp.ifexp, sp.inr);
    var cols = terms.map(function (t) { return self.termValues(t); });
    var ov = o.over ? this.varlist(o.over)[0] : null, ovv = ov ? this.getVar(ov.name) : null;
    if (ov) cols.push(ovv.v);
    var rows = this.sampleRows(cols, msk);
    if (ov) cols.pop();
    if (!rows.length) err('no observations', 2000);
    var lv = ov ? levels(ovv.v, rows, isStrType(ovv.type)) : [null];
    var est = [];
    terms.forEach(function (t, k) {
      lv.forEach(function (x) {
        var xs = rows.filter(function (i) { return x === null || same(ovv.v[i], x); }).map(function (i) { return cols[k][i]; });
        var st = moments(xs);
        est.push({ v: t.key, lvl: x, mean: st.mean, se: st.sd / Math.sqrt(st.N), n: st.N });
      });
    });
    var level = o.level ? +o.level : 95;
    this.e = { cmd: 'mean', est: est, N: rows.length, over: ov ? ov.name : null, levels: lv, ovv: ovv, vars: terms.map(function (t) { return t.key; }), level: level,
      scalars: { df_r: rows.length - 1, N_over: ov ? lv.length : 1, N: rows.length, k_eq: ov ? terms.length : 1, rank: est.length },
      macros: { cmdline: 'mean ' + rest.trim(), cmd: 'mean', vce: 'analytic', title: 'Mean estimation', estat_cmd: 'estat_vce_only', varlist: terms.map(function (t) { return t.key; }).join(' '), marginsnotok: '_ALL' },
      b: { names: est.map(function (e) { return e.lvl === null ? e.v : e.v + ':' + e.lvl; }), v: est.map(function (e) { return e.mean; }) },
      V: est.map(function (e, i) { return est.map(function (f, j) { return i === j ? e.se * e.se : 0; }); }) };
    if (ov) { this.e.macros.over = ov.name; this.e.macros.over_namelist = lv.join(' '); this.e.macros.over_labels = lv.join(' '); }
    this.e.macros.properties = 'b V'; this.e.macros.depvar = 'Mean';
    this.e.extraMatrices = { _N: [est.map(function (e) { return e.n; })], error: [est.map(function () { return 0; })] };
    this.meanDisplay(this.e);
  });
  P.meanDisplay = function (e) {
    var self = this, q = N.invttail(e.scalars.df_r, (1 - e.level / 100) / 2);
    this.print('');
    this.print(padR('Mean estimation', 36) + 'Number of obs    =' + padL(N.commas(String(e.N)), 8));
    this.print('');
    if (e.over) {
      e.levels.forEach(function (x) { var t = tabValue(e.ovv, x); self.print(padL(t, 13) + ': ' + e.over + ' = ' + t); });
      this.print('');
    }
    this.print('--------------------------------------------------------------');
    this.print((e.over ? '        Over' : '            ') + ' |       Mean   Std. Err.     [' + e.level + '% Conf. Interval]');
    this.print('-------------+------------------------------------------------');
    var cur = null, first = true;
    e.est.forEach(function (r) {
      if (e.over && r.v !== cur) {
        if (!first) self.print('-------------+------------------------------------------------');
        self.print(padR(abbrev(r.v, 12), 12) + ' |'); cur = r.v; first = false;
      }
      var lbl = e.over ? tabValue(e.ovv, r.lvl) : abbrev(r.v, 12);
      self.print(padL(lbl, 12) + ' |  ' + g(r.mean, 9) + '  ' + g(r.se, 9) + '     ' + g(r.mean - q * r.se, 9) + '   ' + g(r.mean + q * r.se, 9));
    });
    this.print('--------------------------------------------------------------');
  };

  /* ================================================================== */
  /* ttest                                                                */
  /* ================================================================== */
  function center2(strs) {
    var cols = [11, 40, 70], out = '', last = 0;
    strs.forEach(function (s, k) {
      var plain = s.replace(/@/g, ''), len = plain.length, c = cols[k];
      if (k === 2 && len > 20) c = 79 - Math.floor(len / 2);
      var skip = Math.max(last !== 0 ? 1 : 0, c - Math.floor(len / 2) - 1 - last);
      out += rep(' ', skip) + plain; last = last + skip + len;
    });
    return out;
  }
  P.ttestTable = function (rows, header, level) {
    var self = this, cil = String(level).length;
    var hl = new Line().t(header).col(10).t('|').col(16).t('Obs').col(27).t('Mean').col(35).t('Std. Err.').col(47).t('Std. Dev.').col(61 - cil + (cil === 5 ? 1 : 0)).t('[' + level + '% ' + (cil === 5 ? 'Conf.Interval' : 'Conf. Interval') + ']');
    this.print(rep('-', 78));
    this.print(hl.s);
    this.print(rep('-', 9) + '+' + rep('-', 68));
    rows.forEach(function (r) {
      if (r.div) { self.print(rep('-', 9) + '+' + rep('-', 68)); return; }
      var l = new Line().t(padL(abbrev(r.name, 8), 8) + ' |');
      if (r.n !== undefined) l.col(12).t(fmtF(r.n, 7, 0));
      l.col(22).t(g(r.mean, 9)).col(34).t(g(r.se, 9));
      if (r.sd !== undefined) l.col(46).t(g(r.sd, 9));
      l.col(58).t(g(r.lo, 9)).col(70).t(g(r.hi, 9));
      self.print(l.s);
    });
    this.print(rep('-', 78));
  };
  defcmd('ttest', 5, function (rest) {
    var sp = splitSyntax(rest), main = sp.main;
    var m = /^(\S+)\s*(==|=)\s*(.*)$/.exec(main.replace(/==/, ' == ').replace(/\s+/g, ' ').trim().replace(/ == /, '==').replace(/^(\S+)==/, '$1 == '));
    var o = matchOptions(parseOptions(sp.opts), 'BY(string) UNPaired UNEqual Welch Level(real)');
    var level = o.level ? +o.level : 95, self = this, msk = this.mask(sp.ifexp, sp.inr);
    var q = function (df) { return N.invttail(df, (1 - level / 100) / 2); };
    if (/\sby\(/.test(' ' + main)) err('factor variables and time-series operators not allowed', 101);
    if (m) {
      if (o.by) err('may not combine = and option by()', 198);
      var vt = this.varlist(m[1], { single: true, numeric: true, ts: true })[0];
      var rhs = m[3].trim();
      if (!rhs) err('invalid syntax', 198);
      var isNum = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(rhs);
      if (!isNum) {
        if (!/^[A-Za-z_]\w*$/.test(rhs)) err('invalid syntax', 198);
        if (!self.ds.vars.some(function (v) { return v.name.indexOf(rhs) === 0; })) err(rhs + ' not found', 111);
        return this.ttestPaired(vt, this.varlist(rhs, { single: true, numeric: true })[0], msk, level);
      }
      var mu = parseFloat(rhs), vals = this.termValues(vt), xs = [];
      for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(vals[i])) xs.push(vals[i]);
      if (!xs.length) err('no observations', 2000);
      var st = moments(xs), se = st.sd / Math.sqrt(st.N), t = (st.mean - mu) / se, df = st.N - 1;
      this.print('');
      this.print('One-sample t test');
      this.ttestTable([{ name: vt.key, n: st.N, mean: st.mean, se: se, sd: st.sd, lo: st.mean - q(df) * se, hi: st.mean + q(df) * se }], 'Variable', level);
      this.print(new Line().col(5).t('mean = mean(' + vt.key + ')').col(67).t('t = ' + fmtF(t, 8, 4)).s);
      this.print(new Line().t('Ho: mean = ' + rhs).col(50).t('degrees of freedom = ' + fmtF(df, 8, 0)).s);
      this.print('');
      var pl = 1 - N.ttail(df, t), pu = N.ttail(df, t), p2 = 2 * N.ttail(df, Math.abs(t));
      this.print(center2(['Ha: mean < ' + rhs, 'Ha: mean != ' + rhs, 'Ha: mean > ' + rhs]));
      this.print(center2(['Pr(T < t) = ' + fmtF(pl, 6, 4), 'Pr(|T| > |t|) = ' + fmtF(p2, 6, 4), 'Pr(T > t) = ' + fmtF(pu, 6, 4)]));
      setR(this, { level: level, sd_1: st.sd, se: se, p_u: pu, p_l: pl, p: p2, t: t, df_t: df, mu_1: st.mean, N_1: st.N });
      return;
    }
    if (!o.by) err('by() option required', 100);
    var yt = this.varlist(main, { single: true, numeric: true })[0], bt = this.varlist(o.by, { single: true })[0];
    var yv = this.termValues(yt), bv = this.getVar(bt.name), bs = isStrType(bv.type);
    var rows = []; for (var j = 0; j < this.ds.N; j++) if (msk[j] && !isMiss(yv[j]) && (bs ? bv.v[j] !== '' : !isMiss(bv.v[j]))) rows.push(j);
    if (!rows.length) err('no observations', 2000);
    var lv = levels(bv.v, rows, bs);
    if (lv.length < 2) err('1 group found, 2 required', 420);
    if (lv.length > 2) err('more than 2 groups found, only 2 allowed', 420);
    var x1 = rows.filter(function (i) { return same(bv.v[i], lv[0]); }).map(function (i) { return yv[i]; });
    var x2 = rows.filter(function (i) { return same(bv.v[i], lv[1]); }).map(function (i) { return yv[i]; });
    var a = moments(x1), b = moments(x2), c = moments(x1.concat(x2));
    var unequal = !!(o.unequal || o.welch), dfv, sed;
    var v1 = a.Var / a.N, v2 = b.Var / b.N;
    if (unequal) {
      sed = Math.sqrt(v1 + v2);
      dfv = o.welch ? -2 + (v1 + v2) * (v1 + v2) / (v1 * v1 / (a.N + 1) + v2 * v2 / (b.N + 1)) : (v1 + v2) * (v1 + v2) / (v1 * v1 / (a.N - 1) + v2 * v2 / (b.N - 1));
    } else {
      var sp2 = ((a.N - 1) * a.Var + (b.N - 1) * b.Var) / (a.N + b.N - 2);
      sed = Math.sqrt(sp2 * (1 / a.N + 1 / b.N)); dfv = a.N + b.N - 2;
    }
    var diff = a.mean - b.mean, tt = diff / sed;
    var n1 = tabValue(bv, lv[0]), n2 = tabValue(bv, lv[1]);
    this.print('');
    this.print('Two-sample t test with ' + (unequal ? 'unequal' : 'equal') + ' variances');
    var sea = a.sd / Math.sqrt(a.N), seb = b.sd / Math.sqrt(b.N), sec = c.sd / Math.sqrt(c.N);
    this.ttestTable([
      { name: n1, n: a.N, mean: a.mean, se: sea, sd: a.sd, lo: a.mean - q(a.N - 1) * sea, hi: a.mean + q(a.N - 1) * sea },
      { name: n2, n: b.N, mean: b.mean, se: seb, sd: b.sd, lo: b.mean - q(b.N - 1) * seb, hi: b.mean + q(b.N - 1) * seb },
      { div: true },
      { name: 'combined', n: c.N, mean: c.mean, se: sec, sd: c.sd, lo: c.mean - q(c.N - 1) * sec, hi: c.mean + q(c.N - 1) * sec },
      { div: true },
      { name: 'diff', mean: diff, se: sed, lo: diff - q(dfv) * sed, hi: diff + q(dfv) * sed }
    ], '   Group', level);
    this.print(new Line().col(5).t('diff = mean(' + n1 + ') - mean(' + n2 + ')').col(67).t('t = ' + fmtF(tt, 8, 4)).s);
    var dline = new Line().t('Ho: diff = 0');
    if (!unequal) dline.col(50).t('degrees of freedom = ' + fmtF(dfv, 8, 0));
    else if (o.welch) dline.col(42).t("Welch's degrees of freedom = " + g(dfv, 8));
    else dline.col(34).t("Satterthwaite's degrees of freedom = " + g(dfv, 8));
    this.print(dline.s);
    this.print('');
    var pl2 = 1 - N.ttail(dfv, tt), pu2 = N.ttail(dfv, tt), pp = 2 * N.ttail(dfv, Math.abs(tt));
    this.print(center2(['Ha: diff < 0', 'Ha: diff != 0', 'Ha: diff > 0']));
    this.print(center2(['Pr(T < t) = ' + fmtF(pl2, 6, 4), 'Pr(|T| > |t|) = ' + fmtF(pp, 6, 4), 'Pr(T > t) = ' + fmtF(pu2, 6, 4)]));
    setR(this, { level: level, sd: c.sd, sd_2: b.sd, sd_1: a.sd, se: sed, p_u: pu2, p_l: pl2, p: pp, t: tt, df_t: dfv, mu_2: b.mean, N_2: b.N, mu_1: a.mean, N_1: a.N });
  });
  P.ttestPaired = function (t1, t2, msk, level) {
    var v1 = this.termValues(t1), v2 = this.termValues(t2), d = [], a = [], b = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(v1[i]) && !isMiss(v2[i])) { d.push(v1[i] - v2[i]); a.push(v1[i]); b.push(v2[i]); }
    if (!d.length) err('no observations', 2000);
    var sd = moments(d), sa = moments(a), sb = moments(b), n = d.length, df = n - 1, q = N.invttail(df, (1 - level / 100) / 2);
    var se = sd.sd / Math.sqrt(n), t = sd.mean / se, sea = sa.sd / Math.sqrt(n), seb = sb.sd / Math.sqrt(n);
    this.print('');
    this.print('Paired t test');
    this.ttestTable([
      { name: t1.key, n: n, mean: sa.mean, se: sea, sd: sa.sd, lo: sa.mean - q * sea, hi: sa.mean + q * sea },
      { name: t2.key, n: n, mean: sb.mean, se: seb, sd: sb.sd, lo: sb.mean - q * seb, hi: sb.mean + q * seb },
      { div: true },
      { name: 'diff', n: n, mean: sd.mean, se: se, sd: sd.sd, lo: sd.mean - q * se, hi: sd.mean + q * se }
    ], 'Variable', level);
    this.print(new Line().col(6).t('mean(diff) = mean(' + t1.key + ' - ' + t2.key + ')').col(67).t('t = ' + fmtF(t, 8, 4)).s);
    this.print(new Line().t(' Ho: mean(diff) = 0').col(50).t('degrees of freedom = ' + fmtF(df, 8, 0)).s);
    this.print('');
    var pl = 1 - N.ttail(df, t), pu = N.ttail(df, t), p2 = 2 * N.ttail(df, Math.abs(t));
    this.print(center2(['Ha: mean(diff) < 0', 'Ha: mean(diff) != 0', 'Ha: mean(diff) > 0']));
    this.print(center2(['Pr(T < t) = ' + fmtF(pl, 6, 4), 'Pr(|T| > |t|) = ' + fmtF(p2, 6, 4), 'Pr(T > t) = ' + fmtF(pu, 6, 4)]));
    setR(this, { level: level, sd_2: sb.sd, sd_1: sa.sd, se: se, p_u: pu, p_l: pl, p: p2, t: t, df_t: df, mu_2: sb.mean, N_2: n, mu_1: sa.mean, N_1: n });
  };

  /* ================================================================== */
  /* correlate / pwcorr                                                   */
  /* ================================================================== */
  function corrOf(x, y) {
    var n = x.length, mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
    var sxy = 0, sxx = 0, syy = 0; for (i = 0; i < n; i++) { var a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    return { r: sxy / Math.sqrt(sxx * syy), cov: sxy / (n - 1) };
  }
  defcmd('correlate', 3, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Covariance Means NOFormat Wrap _coef');
    var self = this, terms = this.varlist(sp.main, { defaultAll: true, ts: true });
    var msk = this.mask(sp.ifexp, sp.inr), cols = terms.map(function (t) { return isStrType(self.getVar(t.name).type) ? numArr(self.ds.N, MISS) : self.termValues(t); });
    var rows = this.sampleRows(cols, msk);
    if (!rows.length || !terms.length) err('no observations', 2000);
    var X = cols.map(function (c) { return rows.map(function (i) { return c[i]; }); });
    this.print('(obs=' + rows.length + ')');
    this.print('');
    var k = terms.length;
    this.print('             |' + terms.map(function (t) { return padL(abbrev(t.key, 8), 9); }).join(''));
    this.print('-------------+' + rep('-', 9 * k));
    var C = [];
    for (var a = 0; a < k; a++) {
      C.push([]);
      var line = padL(abbrev(terms[a].key, 12), 12) + ' |';
      for (var b = 0; b <= a; b++) {
        var cc = corrOf(X[a], X[b]), val = o.covariance ? cc.cov : (a === b ? 1 : cc.r);
        line += ' ' + (o.covariance ? g(val, 8) : fmtF(val, 8, 4));
      }
      for (b = 0; b < k; b++) { var c2 = corrOf(X[a], X[b]); C[a].push(o.covariance ? c2.cov : (a === b ? 1 : c2.r)); }
      this.print(line);
    }
    this.print('');
    var r = { N: rows.length };
    if (!o.covariance) r.rho = k >= 2 ? C[1][0] : 1;
    else { r.cov_12 = k >= 2 ? C[1][0] : MISS; r.Var_1 = C[0][0]; if (k >= 2) r.Var_2 = C[1][1]; }
    setR(this, r, {}, { C: C });
  });
  /* collin (user-written, UCLA ATS, Ender 2010; the lectures use it for the condition index; install: search collin):
     VIF, SQRT VIF, tolerance and R² of every variable, then the eigenvalues and condition indices of the scaled raw
     SSCP matrix with the intercept, the condition number and det of the correlation matrix. The eigenvalue table
     and its numbers are checked against the lecture's output (Longley data); the layout of the VIF table is not
     checked against a run of collin. */
  defcmd('collin', 6, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'CORR RINV');
    var self = this, terms = this.varlist(sp.main, { ts: true });
    if (terms.length < 2) err('varlist required', 100);
    var msk = this.mask(sp.ifexp, sp.inr), cols = terms.map(function (t) { return self.termValues(t); });
    var rows = this.sampleRows(cols, msk), n = rows.length, k = terms.length;
    if (!n) err('no observations', 2000);
    var X = cols.map(function (c) { return rows.map(function (i) { return c[i]; }); });
    this.print('(obs=' + n + ')');
    this.print('');
    this.print('  Collinearity Diagnostics');
    this.print('');
    this.print('                        SQRT                   R-');
    this.print('  Variable      VIF     VIF    Tolerance    Squared');
    this.print(rep('-', 52));
    var mean = 0, sc = {};
    X.forEach(function (c, j) {
      var A = aux(c, X.filter(function (x, m) { return m !== j; }), true), vif = 1 / (1 - A.r2);
      mean += vif;
      self.print(padL(abbrev(terms[j].key, 10), 10) + fmtF(vif, 10, 2) + fmtF(Math.sqrt(vif), 8, 2) + fmtF(1 / vif, 10, 4) + fmtF(A.r2, 12, 4));
    });
    this.print(rep('-', 52));
    this.print('  Mean VIF' + fmtF(mean / k, 10, 2));
    this.print('');
    /* scaled raw SSCP with the intercept (or the correlation matrix with option corr) */
    var Z = o.corr ? X : X.concat([numArr(n, 1)]), m = Z.length, Sx = [];
    for (var a = 0; a < m; a++) { Sx.push([]); for (var b = 0; b < m; b++) { var t = 0; for (var i = 0; i < n; i++) t += o.corr ? 0 : Z[a][i] * Z[b][i]; Sx[a].push(t); } }
    var Rm = [];
    for (a = 0; a < k; a++) { Rm.push([]); for (b = 0; b < k; b++) Rm[a].push(a === b ? 1 : corrOf(X[a], X[b]).r); }
    if (o.corr) Sx = Rm.map(function (r) { return r.slice(); });
    else { var d = Sx.map(function (r, j) { return 1 / Math.sqrt(r[j]); }); Sx = Sx.map(function (r, x) { return r.map(function (v, y) { return v * d[x] * d[y]; }); }); }
    var ev = N.symEigen(Sx).values.slice().sort(function (p, q) { return q - p; });
    this.print('                          Cond');
    this.print('        Eigenval          Index');
    this.print(rep('-', 33));
    ev.forEach(function (v, j) { self.print(padL(String(j + 1), 5) + fmtF(Math.max(v, 0), 11, 4) + fmtF(Math.sqrt(ev[0] / v), 16, 4)); });
    this.print(rep('-', 33));
    var cn = Math.sqrt(ev[0] / ev[ev.length - 1]);
    this.print(' Condition Number' + fmtF(cn, 15, 4));
    this.print(' Eigenvalues & Cond Index computed from ' + (o.corr ? 'deviation sscp (no intercept)' : 'scaled raw sscp (w/ intercept)'));
    /* determinant of the correlation matrix (Gaussian elimination) */
    var M = Rm.map(function (r) { return r.slice(); }), det = 1;
    for (a = 0; a < k; a++) {
      var piv = a; for (b = a + 1; b < k; b++) if (Math.abs(M[b][a]) > Math.abs(M[piv][a])) piv = b;
      if (!M[piv][a]) { det = 0; break; }
      if (piv !== a) { var tmp = M[a]; M[a] = M[piv]; M[piv] = tmp; det = -det; }
      det *= M[a][a];
      for (b = a + 1; b < k; b++) { var f = M[b][a] / M[a][a]; for (var c = a; c < k; c++) M[b][c] -= f * M[a][c]; }
    }
    this.print(' Det(correlation matrix)' + fmtF(det, 10, 4));
    setR(this, { N: n, cn: cn }, {}, {});
  });
  defcmd('pwcorr', 6, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Obs Sig STar(real) PRint(real) LISTwise CASEwise Bonferroni SIDak');
    var self = this, terms = this.varlist(sp.main, { defaultAll: true, numeric: true, ts: true });
    var msk = this.mask(sp.ifexp, sp.inr), cols = terms.map(function (t) { return self.termValues(t); });
    var k = terms.length;
    this.print('');
    this.print('             |' + terms.map(function (t) { return padL(abbrev(t.key, 8), 9); }).join(''));
    this.print('-------------+' + rep('-', 9 * k));
    var lastN = 0, lastR = 1, C = [];
    for (var a = 0; a < k; a++) {
      C.push(new Array(k).fill(MISS));
      var l1 = padL(abbrev(terms[a].key, 12), 12) + ' |', l2 = '             |', l3 = '             |', prevStar = false;
      for (var b = 0; b <= a; b++) {
        var rows = this.sampleRows([cols[a], cols[b]], msk);
        var x = rows.map(function (i) { return cols[a][i]; }), y = rows.map(function (i) { return cols[b][i]; });
        var r = a === b ? 1 : corrOf(x, y).r, n = rows.length;
        C[a][b] = r; C[b][a] = r;
        var star = (o.star !== undefined && a !== b && N.ttail(n - 2, Math.abs(r) * Math.sqrt((n - 2) / (1 - r * r))) * 2 <= +o.star) ? '*' : ' ';
        l1 += (prevStar ? padL(fmtF(r, 8, 4).trim(), 8) : padL(fmtF(r, 8, 4).trim(), 9)) + (star === '*' ? '*' : '');
        prevStar = star === '*';
        if (a !== b) l2 += padL(fmtF(Math.min(1, 2 * N.ttail(n - 2, Math.abs(r) * Math.sqrt((n - 2) / (1 - r * r)))), 8, 4).trim(), 9);
        l3 += padL(String(n), 9);
        lastN = n; lastR = r;
      }
      this.print(l1 + (prevStar ? '' : ' '));
      if (o.sig) this.print(l2);
      if (o.obs) this.print(l3);
      if (o.sig || o.obs) this.print('             |');
    }
    setR(this, { N: lastN, rho: lastR }, {}, { C: C });
  });

  /* ================================================================== */
  /* regress                                                              */
  /* ================================================================== */
  /* design: expand terms into columns (factor variables -> dummies) */
  P.design = function (terms) {
    var self = this, cols = [], info = [];
    function lvOf(nm) { var v = self.getVar(nm).v; return { v: v, lv: levels(v, v.map(function (x, i) { return i; }).filter(function (i) { return !isMiss(v[i]); }), false) }; }
    terms.forEach(function (t, k) {
      if (t.inter) {
        // interaction (1.6.0): one column per combination of factor levels, times the continuous parts
        var parts = t.inter.map(function (q) { var o = lvOf(q.name); return { q: q, v: o.v, lv: q.kind === 'c' ? [null] : (q.lev !== null ? [q.lev] : o.lv), base: o.lv[0] }; });
        var combos = [[]];
        parts.forEach(function (pt) { var nc = []; combos.forEach(function (c) { pt.lv.forEach(function (x) { nc.push(c.concat([x])); }); }); combos = nc; });
        var group = parts.map(function (pt) { return pt.q.kind === 'c' ? 'c.' + pt.q.name : pt.q.name; }).join('#');
        combos.forEach(function (cmb) {
          var n0 = self.ds.N, col = new Array(n0), isBase = false;
          parts.forEach(function (pt, j) { if (pt.q.kind !== 'c' && pt.q.lev === null && cmb[j] === pt.base) isBase = true; });
          for (var r = 0; r < n0; r++) {
            var val = 1;
            for (var j = 0; j < parts.length; j++) {
              var x = parts[j].v[r];
              if (isMiss(x)) { val = MISS; break; }
              val = parts[j].q.kind === 'c' ? val * x : val * (x === cmb[j] ? 1 : 0);
            }
            col[r] = val;
          }
          var nm = parts.map(function (pt, j) { return pt.q.kind === 'c' ? 'c.' + pt.q.name : cmb[j] + '.' + pt.q.name; }).join('#');
          var lab = cmb.filter(function (x) { return x !== null; }).join(' ');
          info.push({ name: nm, group: group, label: lab, fv: true, inter: true, base: isBase, term: k });
          cols.push(col);
        });
      } else if (t.fv === 'lev') {
        var vl = self.getVar(t.name).v;
        cols.push(vl.map(function (y) { return isMiss(y) ? MISS : (y === t.lev ? 1 : 0); }));
        info.push({ name: t.lev + '.' + t.name, group: null, label: null, fv: true, single: true, base: false, term: k });
      } else if (t.fv) {
        var v = self.getVar(t.name).v, lv = levels(v, v.map(function (x, i) { return i; }).filter(function (i) { return !isMiss(v[i]); }), false);
        var base = /^ib(\d+)/.exec(t.fv) ? +/^ib(\d+)/.exec(t.fv)[1] : lv[0];
        lv.forEach(function (x) {
          var col = v.map(function (y) { return isMiss(y) ? MISS : (y === x ? 1 : 0); });
          // a factor with a single level shown (two levels: base + one) is printed inline as 1.SEX (Stata 13)
          info.push({ name: x + '.' + t.name, group: t.name, label: String(x), fv: true, base: x === base, term: k, src: v, single: lv.length === 2 });
          cols.push(col);
        });
      } else {
        cols.push(self.termValues(t));
        info.push({ name: t.key, group: t.ops.length ? t.name : null, label: t.ops.length ? (t.ops.length === 1 ? t.ops[0].op + t.ops[0].k : t.ops.map(function (q) { return q.op + (q.k > 1 ? q.k : ''); }).join('')) + '.' : (null), ts: t.ops.length > 0, term: k, base: false, opsCount: t.ops.length });
      }
    });
    return { cols: cols, info: info };
  };
  P.fitOLS = function (y, X, rows, cons) {
    var n = rows.length;
    var cols = X.map(function (c) { return rows.map(function (i) { return c[i]; }); });
    if (cons) cols.push(numArr(n, 1));
    var yy = rows.map(function (i) { return y[i]; });
    var fit = N.ols(cols, yy);
    var rss = 0, tss = 0, ym = 0, i;
    for (i = 0; i < n; i++) ym += yy[i]; ym /= n;
    for (i = 0; i < n; i++) { rss += fit.res[i] * fit.res[i]; tss += cons ? (yy[i] - ym) * (yy[i] - ym) : yy[i] * yy[i]; }
    return { fit: fit, rss: rss, tss: tss, n: n, y: yy, cols: cols, ym: ym };
  };
  defcmd('regress', 3, function (rest) {
    var sp = splitSyntax(rest);
    var o = matchOptions(parseOptions(sp.opts), 'Robust vce(string) Level(real) Beta NOConstant noHeader HASCons TSScons Quietly');
    if (!sp.main && !sp.ifexp && !sp.inr) {
      if (!this.e || this.e.cmd !== 'regress') err('last estimates not found', 301);
      return this.regressDisplay(this.e, { beta: !!o.beta, level: o.level ? +o.level : this.e.level });
    }
    if (o.vce !== undefined) { var vv = String(o.vce).trim().toLowerCase(); if (/^r(o(b(u(st?)?)?)?)?$/.test(vv)) o.robust = true; else if (vv === 'ols') {} else { this.print('(vce(' + o.vce + ') is not supported; ordinary standard errors are used)', 'note'); } }
    var terms = this.varlist(sp.main, { required: true, ts: true, fv: true });
    if (!this.ds.vars.length) err('no variables defined', 111);
    var self0 = this;
    if (terms.some(function (t) { return isStrType(self0.getVar(t.name).type); })) { this.e = null; err('no observations', 2000); }
    var self = this, dep = terms[0], xs = terms.slice(1);
    if (dep.fv) err('depvar may not be a factor variable', 198);
    var y = this.termValues(dep), D = this.design(xs), msk = this.mask(sp.ifexp, sp.inr);
    var rows = this.sampleRows([y].concat(D.cols), msk);
    var cons = !o.noconstant;
    if (!rows.length) { this.e = null; err('no observations', 2000); }
    // drop base levels of factor variables
    var keepIdx = []; D.info.forEach(function (inf, k) { if (!inf.base) keepIdx.push(k); });
    var Xc = keepIdx.map(function (k) { return D.cols[k]; }), info = keepIdx.map(function (k) { return D.info[k]; });
    var nk = Xc.length + (cons ? 1 : 0);
    if (rows.length < nk) err('insufficient observations', 2001);
    var F = this.fitOLS(y, Xc, rows, cons);
    if (cons && F.fit.keep.length < Xc.length + 1) {
      /* collinear regressors (1.6.0, (Stata 13 reference run): regress WAGE RACE1 RACE2 RACE3 drops RACE2): Stata 13 keeps the constant and
         sweeps the regressors in order of decreasing centred sum of squares, so the one left over is dropped */
      var nr = rows.length, cc = Xc.map(function (c) { return rows.map(function (i) { return c[i]; }); });
      var ssq = cc.map(function (c) { var m = c.reduce(function (x, z) { return x + z; }, 0) / nr; return c.reduce(function (x, z) { return x + (z - m) * (z - m); }, 0); });
      var ord = cc.map(function (c, k) { return k; }).sort(function (p, q) { return ssq[q] - ssq[p] || p - q; });
      var kp = N.ols([numArr(nr, 1)].concat(ord.map(function (k) { return cc[k]; })), numArr(nr, 0)).keep;
      var keptX = ord.filter(function (k, q) { return kp.indexOf(q + 1) >= 0; }).sort(function (p, q) { return p - q; });
      var F2 = this.fitOLS(y, keptX.map(function (k) { return Xc[k]; }), rows, cons), cols2 = new Array(Xc.length + 1);
      keptX.forEach(function (k, q) { cols2[k] = F2.cols[q]; }); cols2[Xc.length] = F2.cols[keptX.length];
      F2.fit.keep = F2.fit.keep.map(function (j) { return j < keptX.length ? keptX[j] : Xc.length; });
      F2.cols = cols2; F = F2;
    }
    var keep = F.fit.keep, omitted = [];
    info.forEach(function (inf, k) { if (keep.indexOf(k) < 0) omitted.push(inf); });
    omitted.forEach(function (inf) { if (!inf.fv) self.print('note: ' + inf.name + ' omitted because of collinearity'); });
    var kk = keep.length, n = rows.length, dfr = n - kk, dfm = cons ? kk - 1 : kk;
    if (cons && keep.indexOf(Xc.length) < 0) { dfm = kk; }
    var rss = F.rss, tss = F.tss, mss = tss - rss, s2 = rss / dfr;
    var Vols = F.fit.XtXinv.map(function (r) { return r.map(function (x) { return x * s2; }); });
    var V = Vols, vcetype = null;
    if (o.robust) {
      // HC1
      var Xs = keep.map(function (j) { return F.cols[j]; }), A = F.fit.XtXinv, M = [];
      for (var a = 0; a < kk; a++) { M.push(numArr(kk, 0)); }
      for (var i = 0; i < n; i++) { var e2 = F.fit.res[i] * F.fit.res[i]; for (a = 0; a < kk; a++) for (var b = 0; b < kk; b++) M[a][b] += e2 * Xs[a][i] * Xs[b][i]; }
      V = N.matMul(N.matMul(A, M), A).map(function (r) { return r.map(function (x) { return x * n / dfr; }); });
      vcetype = 'Robust';
    }
    // names in e(b)
    var bnames = [], bvals = [], fullV = [];
    keep.forEach(function (j, a) { bnames.push(j < Xc.length ? info[j].name : '_cons'); bvals.push(F.fit.b[a]); });
    var Fstat, dfmF = dfm;
    var slopes = []; bnames.forEach(function (nm, a) { if (nm !== '_cons') slopes.push(a); });
    if (o.robust && slopes.length) {
      var Vs = slopes.map(function (a) { return slopes.map(function (b) { return V[a][b]; }); }), Vi = N.matInv(Vs);
      var bs = slopes.map(function (a) { return bvals[a]; }), w = 0;
      for (var p = 0; p < bs.length; p++) for (var q = 0; q < bs.length; q++) w += bs[p] * Vi[p][q] * bs[q];
      Fstat = w / slopes.length;
    } else Fstat = dfm > 0 ? (mss / dfm) / s2 : 0;
    var r2 = tss > 0 ? mss / tss : 0, r2a = cons ? 1 - (1 - r2) * (n - 1) / dfr : 1 - (1 - r2) * n / dfr;
    var ll = -0.5 * n * (Math.log(2 * Math.PI) + Math.log(rss / n) + 1), ll0 = -0.5 * n * (Math.log(2 * Math.PI) + Math.log(F.tss / n) + 1);
    if (!cons) ll0 = MISS;
    var smpl = numArr(this.ds.N, false); rows.forEach(function (i) { smpl[i] = true; });
    var e = {
      cmd: 'regress', depvar: dep.key, depTerm: dep, xterms: xs, info: info, keep: keep, omitted: omitted, cons: cons, rows: rows, sample: smpl,
      b: { names: bnames, v: bvals }, V: V, Vols: Vols, res: F.fit.res, fit: F.fit.fit, N: n, df_m: dfm, df_r: dfr, F: Fstat, r2: r2, r2_a: r2a, rmse: Math.sqrt(s2), mss: mss, rss: rss, tss: tss,
      ll: ll, ll_0: ll0, vcetype: vcetype, level: o.level ? +o.level : 95, cmdline: 'regress ' + rest.trim(), ysd: moments(F.y).sd,
      xsd: keep.map(function (j) { return j < Xc.length ? moments(F.cols[j]).sd : MISS; })
    };
    e.scalars = { N: n, df_m: dfm, df_r: dfr, F: Fstat, r2: r2, rmse: Math.sqrt(s2), mss: mss, rss: rss, r2_a: r2a, ll: ll, ll_0: ll0, rank: kk };
    if (!cons) delete e.scalars.ll_0;
    e.macros = { cmdline: e.cmdline, title: 'Linear regression', marginsok: 'XB default', vce: o.robust ? 'robust' : 'ols', depvar: dep.key, cmd: 'regress', properties: 'b V', predict: 'regres_p', model: 'ols', estat_cmd: 'regress_estat' };
    if (o.robust) { e.macros.vcetype = 'Robust'; e.extraMatrices = { V_modelbased: Vols }; }
    this.e = e; this.lastMvtest = false;
    this.regressDisplay(e, { beta: !!o.beta, level: e.level });
  });
  /* coefficient table shared by regress, newey, prais, lincom */
  P.coefTable = function (e, opt) {
    var self = this, level = opt.level || 95, df = opt.df, beta = opt.beta;
    var names = e.b.names, W = opt.width || 12, info0 = e.info || [], keep0 = e.keep || [];
    /* width of the names column: plain names count in full; a factor interaction counts by its header when the header
       fits in 13 characters, otherwise the header is wrapped at '#' and its pieces count (1.6.0, (Stata 13 reference run) */
    var maxLen = 0;
    names.forEach(function (nm, k) {
      var j = keep0[k], inf = (j !== undefined && j < info0.length) ? info0[j] : null, lab = nm.length;
      if (inf && inf.fv && inf.single) lab = inf.name.length;
      else if (inf && inf.fv) { var h = inf.group || ''; lab = h.length <= 13 ? h.length : Math.max.apply(null, wrapHead(h).map(function (x) { return x.length; })); lab = Math.max(lab, (inf.label || '').length + 1); }
      if (lab > maxLen) maxLen = lab;
    });
    if (!opt.width) W = Math.min(13, Math.max(12, maxLen));
    var extra = W - 12, dash = rep('-', 78 + extra);
    this.print(dash);
    if (opt.vcetype) this.print(rep(' ', W) + ' |' + rep(' ', opt.vcetype === 'Newey-West' ? 13 : 15) + opt.vcetype);
    var cl = '[' + level + '% Conf. Interval]';
    this.print(padL(abbrev(opt.depvar, W), W) + ' |      Coef.   Std. Err.      t    P>|t|' + (beta ? '                     Beta' : padL(cl, 25)));
    this.print(rep('-', W + 1) + '+' + rep('-', 64));
    var q = N.invttail(df, (1 - level / 100) / 2);
    function row(label, k) {
      var b = e.b.v[k], se = Math.sqrt(e.V[k][k]), t = b / se, p = 2 * N.ttail(df, Math.abs(t));
      var line = padL(label, W) + ' |  ' + g(b, 9) + '  ' + g(se, 9) + ' ' + fmtF(t, 8, 2) + '   ' + fmtF(p, 5, 3);
      if (beta) line += rep(' ', 16) + (names[k] === '_cons' ? padL('.', 9) : g(b * e.xsd[k] / e.ysd, 9));
      else line += '    ' + g(b - q * se, 9) + '   ' + g(b + q * se, 9);
      self.print(line);
    }
    // group rows: ts groups and factor groups
    var info = e.info || [], keep = e.keep || [], prevGroup = null, nrows = names.length;
    var items = names.map(function (nm, k) {
      var j = keep[k], inf = (j !== undefined && j < info.length) ? info[j] : null;
      return { k: k, nm: nm, inf: inf, j: j };
    });
    // omitted (collinear) regressors stay in their place: "RACE2 |          0  (omitted)" (Stata 13)
    if (e.omitted && e.omitted.length) {
      var all = [];
      info.forEach(function (inf, j) {
        var it = items.filter(function (x) { return x.j === j; })[0];
        if (it) all.push(it); else if (e.omitted.indexOf(inf) >= 0 && !inf.fv) all.push({ k: null, nm: inf.name, inf: null, omitted: true });
      });
      items.forEach(function (it) { if (all.indexOf(it) < 0) all.push(it); });
      items = all;
    }
    // which groups contain operated terms
    var groupsWithOps = {};
    items.forEach(function (it) { if (it.inf && it.inf.group) groupsWithOps[it.inf.group] = true; });
    items.forEach(function (it, idx) {
      var inf = it.inf, grp = null;
      if (inf && inf.fv && inf.single) grp = null;
      else if (inf && inf.fv) grp = 'fv:' + inf.group;
      else if (inf && (inf.group || groupsWithOps[it.nm])) grp = 'ts:' + (inf.group || it.nm);
      if (grp !== prevGroup) {
        if (prevGroup !== null) self.print(rep(' ', W) + ' |');
        else if (grp && grp.indexOf('fv:') === 0 && idx > 0) self.print(rep(' ', W) + ' |');
        if (grp) {
          var hd = grp.slice(3);
          if (grp.indexOf('fv:') === 0 && hd.length > W && /#/.test(hd)) { var pcs = wrapHead(hd); pcs.forEach(function (pc, q) { self.print(q < pcs.length - 1 ? padL(pc, W + 1) + '|' : padL(pc, W) + ' |'); }); }
          else self.print(padL(abbrev(hd, W), W) + ' |');
        }
      }
      if (grp === null && prevGroup === null && idx > 0 && items[idx - 1].inf && items[idx - 1].inf.fv) {}
      var label;
      if (grp && grp.indexOf('fv:') === 0) label = inf.label + ' ';
      else if (grp) label = inf && inf.ts ? inf.label : '--.';
      else if (inf && inf.fv && inf.single) label = inf.name;
      else label = abbrev(it.nm, W);
      if (it.omitted) self.print(padL(label, W) + ' |          0  (omitted)');
      else row(label, it.k);
      prevGroup = grp;
      if (grp !== null && idx === items.length - 1) {}
    });
    this.print(dash);
  };
  P.regressDisplay = function (e, opt) {
    var self = this, level = opt.level || 95;
    this.print('');
    if (!e.vcetype) {
      var hdr = [
        ['      Source |       SS       df       MS', 'Number of obs =' + padL(String(e.N), 8)],
        ['-------------+------------------------------', 'F(' + padL(String(e.df_m), 3) + ',' + padL(String(e.df_r), 6) + ') =' + fmtF(e.F, 8, 2)],
        ['       Model |' + G11(e.mss) + padL(String(e.df_m), 6) + G11(e.df_m ? e.mss / e.df_m : MISS), 'Prob > F      =' + fmtF(e.df_m ? N.Ftail(e.df_m, e.df_r, e.F) : MISS, 8, 4)],
        ['    Residual |' + G11(e.rss) + padL(String(e.df_r), 6) + G11(e.rss / e.df_r), 'R-squared     =' + fmtF(e.r2, 8, 4)],
        ['-------------+------------------------------', 'Adj R-squared =' + fmtF(e.r2_a, 8, 4)],
        ['       Total |' + G11(e.tss) + padL(String(e.df_m + e.df_r), 6) + G11(e.tss / (e.df_m + e.df_r)), 'Root MSE      =' + padL(g(e.rmse, 7).trim(), 8)]
      ];
      if (e.df_m === 0) { hdr[1][1] = 'F(' + padL('0', 3) + ',' + padL(String(e.df_r), 6) + ') =' + fmtF(0, 8, 2); hdr[2][0] = '       Model |' + padL('0', 12) + padL('0', 6) + padL('.', 12); hdr[2][1] = 'Prob > F      =' + padL('.', 8); }
      hdr.forEach(function (h) { self.print(padR(h[0], 55) + h[1]); });
    } else {
      this.print(padR('Linear regression', 55) + 'Number of obs =' + padL(String(e.N), 8));
      this.print(rep(' ', 55) + 'F(' + padL(String(e.df_m), 3) + ',' + padL(String(e.df_r), 6) + ') =' + fmtF(e.F, 8, 2));
      this.print(rep(' ', 55) + 'Prob > F      =' + fmtF(N.Ftail(e.df_m, e.df_r, e.F), 8, 4));
      this.print(rep(' ', 55) + 'R-squared     =' + fmtF(e.r2, 8, 4));
      this.print(rep(' ', 55) + 'Root MSE      =' + padL(g(e.rmse, 7).trim(), 8));
    }
    this.print('');
    this.coefTable(e, { level: level, df: e.df_r, beta: opt.beta, depvar: e.depvar, vcetype: e.vcetype });
  };

  /* ================================================================== */
  /* predict                                                              */
  /* ================================================================== */
  /* linear prediction x*b for every observation (missing if any x missing) */
  P.xb = function (e) {
    var self = this, D = this.design(e.xterms), n = this.ds.N, out = numArr(n, 0);
    var keepCols = []; D.info.forEach(function (inf, k) { if (!inf.base) keepCols.push(k); });
    var Xc = keepCols.map(function (k) { return D.cols[k]; });
    for (var i = 0; i < n; i++) {
      var s = 0, miss = false;
      e.keep.forEach(function (j, a) {
        var x = j < Xc.length ? Xc[j][i] : 1;
        if (isMiss(x)) miss = true; else s += x * e.b.v[a];
      });
      out[i] = miss ? MISS : s;
    }
    return { xb: out, X: Xc };
  };
  defcmd('predict', 7, function (rest) {
    if (!this.e) err('last estimates not found', 301);
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'xb Residuals STDP Fitted');
    var m = /^(?:(float|double|byte|int|long)\s+)?(\S+)$/.exec(sp.main.trim());
    if (!m) err('invalid syntax', 198);
    var type = m[1] || 'float', name = m[2], e = this.e;
    if (['regress', 'newey', 'prais'].indexOf(e.cmd) < 0) { this.print('(the simulator has no predict after ' + e.cmd + ')', 'note'); return; }
    if (!/^[A-Za-z_]\w*$/.test(name)) err(name + ' invalid name', 198);
    if (this.varIndex(name) >= 0) err(name + ' already defined', 110);
    var kind = o.residuals ? 'r' : (o.stdp ? 'stdp' : 'xb');
    if (kind === 'xb' && !o.xb && !o.fitted) this.print('(option xb assumed; fitted values)');
    var msk = this.mask(sp.ifexp, sp.inr), pr = this.xb(e), vals = numArr(this.ds.N, MISS);
    var y = kind === 'r' ? this.termValues(e.depTerm) : null;
    for (var i = 0; i < this.ds.N; i++) {
      if (!msk[i]) continue;
      if (kind === 'xb') vals[i] = pr.xb[i];
      else if (kind === 'r') vals[i] = (isMiss(y[i]) || isMiss(pr.xb[i])) ? MISS : y[i] - pr.xb[i];
      else {
        var xrow = e.keep.map(function (j) { return j < pr.X.length ? pr.X[j][i] : 1; });
        if (xrow.some(isMiss)) { vals[i] = MISS; continue; }
        var s = 0; for (var a = 0; a < xrow.length; a++) for (var b = 0; b < xrow.length; b++) s += xrow[a] * e.Vols[a][b] * xrow[b];
        vals[i] = Math.sqrt(s);
      }
    }
    var miss = 0;
    vals = vals.map(function (x) { var v = S.storeVal(type, x); if (isMiss(v)) miss++; return v; });
    this.ds.vars.push({ name: name, type: type, fmt: type === 'double' ? '%10.0g' : '%9.0g', label: kind === 'xb' ? 'Fitted values' : (kind === 'r' ? 'Residuals' : 'S.E. of the prediction'), v: vals });
    if (miss) this.print('(' + String(miss) + ' missing value' + (miss > 1 ? 's' : '') + ' generated)');
    this.ds.changed = true;
  });

  /* ================================================================== */
  /* estat                                                                */
  /* ================================================================== */
  P.needRegress = function () {
    if (!this.e) err('last estimates not found', 301);
    if (this.e.cmd !== 'regress') err('estat ' + '... not valid', 321);
    return this.e;
  };
  /* auxiliary OLS: y (array over rows), list of column arrays over rows */
  /* a factor-interaction header too long for the names column is wrapped after its last '#' that leaves a piece */
  function wrapHead(h) {
    var at = h.lastIndexOf('#');
    return at > 0 ? [h.slice(0, at + 1), h.slice(at + 1)] : [h];
  }
  function aux(y, cols, cons) {
    var n = y.length, X = cols.slice();
    if (cons !== false) X.push(numArr(n, 1));
    var f = N.ols(X, y), rss = 0, tss = 0, ym = 0, i;
    for (i = 0; i < n; i++) ym += y[i]; ym /= n;
    for (i = 0; i < n; i++) { rss += f.res[i] * f.res[i]; tss += (cons === false ? y[i] * y[i] : (y[i] - ym) * (y[i] - ym)); }
    var k = f.keep.length - (cons !== false ? 1 : 0);
    return { r2: tss > 0 ? 1 - rss / tss : 0, rss: rss, mss: tss - rss, df_m: k, n: n, fit: f };
  }
  function wrapP(prefix, text, indent, ls) {
    var words = text.split(' '), lines = [], cur = prefix;
    words.forEach(function (w) {
      if (cur.length + (cur === prefix ? 0 : 1) + w.length > ls && cur !== prefix) { lines.push(cur); cur = rep(' ', indent) + w; }
      else cur += (cur === prefix || /\s$/.test(cur) ? '' : ' ') + w;
    });
    lines.push(cur);
    return lines;
  }
  defcmd('estat', 4, function (rest) {
    var m = /^(\w+)\s*(.*)$/.exec(rest.trim());
    if (!m) err('subcommand required', 198);
    var sub = m[1], arg = m[2];
    /* minimal abbreviations as in regress_estat.ado and estat_default */
    var subs = { hettest: 4, imtest: 3, dwatson: 3, durbinalt: 3, bgodfrey: 3, vif: 3, ovtest: 3, ic: 2, summarize: 2, archlm: 6, szroeter: 3, vce: 3, esize: 3 };
    var full = null;
    for (var k in subs) if (sub.length >= subs[k] && k.indexOf(sub) === 0) full = k;
    if (!this.e) err('last estimates not found', 301);
    if (!full) err('invalid subcommand ' + sub, 321);
    var tsOnly = ['hettest', 'imtest', 'vif', 'ovtest', 'dwatson', 'bgodfrey', 'durbinalt', 'archlm', 'szroeter', 'esize'];
    if (this.e.cmd !== 'regress' && tsOnly.indexOf(full) >= 0) err('estat ' + full + ' not valid', 321);
    var fnm = 'estat_' + full;
    if (!this[fnm]) { this.print('(the simulator does not have estat ' + full + ')', 'note'); return; }
    return this[fnm](arg);
  });
  P.regRows = function (e) {
    var self = this, D = this.design(e.xterms), keepCols = [];
    D.info.forEach(function (inf, k) { if (!inf.base) keepCols.push(k); });
    var Xc = keepCols.map(function (k) { return D.cols[k]; });
    var kept = e.keep.filter(function (j) { return j < Xc.length; }).map(function (j) { return Xc[j]; });
    return { rows: e.rows, X: kept.map(function (c) { return e.rows.map(function (i) { return c[i]; }); }), names: e.keep.filter(function (j) { return j < Xc.length; }).map(function (j) { return e.info[j].name; }) };
  };
  /* p-value adjustments for multiple testing ([R] test) */
  function mtMethod(o) {
    if (o === undefined) return null;
    if (o === true) return 'noadjust';
    var s = String(o).trim().toLowerCase();
    if (s === '') return 'noadjust';
    var all = ['bonferroni', 'holm', 'sidak', 'noadjust'];
    for (var i = 0; i < all.length; i++) if (all[i].indexOf(s) === 0) return all[i];
    err('option mtest() incorrectly specified', 198);
  }
  function mtAdjust(ps, method) {
    var m = ps.length;
    if (method === 'bonferroni') return ps.map(function (p) { return Math.min(1, m * p); });
    if (method === 'sidak') return ps.map(function (p) { return Math.min(1, 1 - Math.pow(1 - p, m)); });
    if (method === 'holm') {
      var idx = ps.map(function (p, i) { return i; }).sort(function (a, b) { return ps[a] - ps[b]; }), out = new Array(m), run = 0;
      idx.forEach(function (i, r) { run = Math.max(run, Math.min(1, (m - r) * ps[i])); out[i] = run; });
      return out;
    }
    return ps.slice();
  }
  var MTFOOT = { noadjust: '# unadjusted p-values', bonferroni: '# Bonferroni-adjusted p-values', holm: '# Holm-adjusted p-values', sidak: '# Sidak-adjusted p-values' };
  /* table of univariate tests shared by hettest, mtest and szroeter */
  P.mtestTable = function (names, chis, dfs, ps, method, simult) {
    var self = this, adj = mtAdjust(ps, method);
    this.print('');
    this.print(rep('-', 39));
    this.print('    Variable |      chi2   df      p ');
    this.print(rep('-', 13) + '+' + rep('-', 25));
    names.forEach(function (nm, i) {
      self.print(padL(abbrev(nm, 12), 12) + ' |' + fmtF(chis[i], 10, 2) + fmtF(dfs[i], 5, 0) + '   ' + fmtF(adj[i], 6, 4) + ' #');
    });
    if (simult) {
      this.print(rep('-', 13) + '+' + rep('-', 25));
      this.print('simultaneous |' + fmtF(simult.chi2, 10, 2) + fmtF(simult.df, 5, 0) + '   ' + fmtF(simult.p, 6, 4));
    }
    this.print(rep('-', 39));
    this.print(padL(MTFOOT[method], 39));
    var M = names.map(function (nm, i) { var r = [chis[i], dfs[i], ps[i]]; if (method !== 'noadjust') r.push(adj[i]); return r; });
    return M;
  };
  /* variables for hettest / szroeter: varlist and/or rhs, depvar check */
  P.hetVars = function (e, sp, o) {
    var self = this, names = [], cols = [];
    var add = function (nm, col) { if (names.indexOf(nm) < 0) { names.push(nm); cols.push(col); } };
    if (sp.main) this.varlist(sp.main, { ts: true, numeric: true }).forEach(function (t) { var v = self.termValues(t); add(t.key, e.rows.map(function (i) { return v[i]; })); });
    if (o.rhs) { var R = this.regRows(e); R.X.forEach(function (c, k) { add(R.names[k], c); }); }
    var d = names.indexOf(e.depvar);
    if (d >= 0 && names.length > 1) err(e.depvar + ' may not be specified', 499);
    return { names: names, cols: cols };
  };
  P.estat_hettest = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'Rhs Mtest(opt) NOrmal IId FStat'), self = this;
    if (e.vcetype === 'Robust') err('hettest not appropriate after robust cluster()', 498);
    if (o.normal && (o.iid || o.fstat)) err('normal cannot be specified with iid or fstat', 498);
    var method = mtMethod(o.mtest);
    if (method && o.iid) err('iid may not be specified with mtest or mtest2()', 498);
    if (method && o.fstat) err('fstat may not be specified with mtest or mtest2()', 498);
    var V = this.hetVars(e, sp, o), n = e.N, sigma2 = e.rss / n;
    var u = e.res.map(function (r) { return r * r / sigma2; });
    var tv;
    if (!V.names.length) { V.cols = [e.fit.slice()]; tv = 'fitted values of ' + e.depvar; } else tv = V.names.join(' ');
    if (V.cols.length === 1) method = null;
    var A = aux(u, V.cols), r = {}, df = A.df_m;
    var c2, dfr2, F2;   // r() is listed in reverse order of definition in hettest.ado
    if (o.fstat) { dfr2 = A.n - A.fit.keep.length; F2 = (A.mss / df) / (A.rss / dfr2); r = { p: N.Ftail(df, dfr2, F2), df_r: dfr2, df_m: df, F: F2 }; }
    else { c2 = o.iid ? A.n * A.r2 : A.mss / 2; r = { p: N.chi2tail(df, c2), df: df, chi2: c2 }; }
    this.print('');
    this.print('Breusch-Pagan / Cook-Weisberg test for heteroskedasticity ');
    this.print('         Ho: Constant variance');
    var mats = {}, macs = {};
    if (method) {
      var chis = [], dfs = [], ps = [];
      V.cols.forEach(function (c) { var B = aux(u, [c]); chis.push(B.mss / 2); dfs.push(B.df_m); ps.push(N.chi2tail(B.df_m, B.mss / 2)); });
      mats.mtest = this.mtestTable(V.names, chis, dfs, ps, method, r);
      macs.mtmethod = method;
    } else {
      wrapP('         Variables: ', tv, 20, this.linesize).forEach(function (l) { self.print(l); });
      this.print('');
      if (o.fstat) {
        this.print(new Line().col(10).t('F(' + r.df_m + ' , ' + r.df_r + ')').col(23).t('=' + fmtF(r.F, 9, 2)).s);
        this.print(new Line().col(10).t('Prob > F').col(23).t('=' + fmtF(r.p, 9, 4)).s);
      } else {
        this.print(new Line().col(10).t('chi2(' + df + ')').col(23).t('=' + fmtF(r.chi2, 9, 2)).s);
        this.print(new Line().col(10).t('Prob > chi2').col(23).t('=' + fmtF(r.p, 9, 4)).s);
      }
    }
    setR(this, r, macs, mats);
  };
  /* Szroeter's rank test: h = rank(x), Q = sqrt(6n/(n^2-1)) (H - (n+1)/2) / ... , chi2 = Q^2 */
  function ranks(x) {
    var idx = x.map(function (v, i) { return i; }).sort(function (a, b) { return x[a] - x[b]; }), r = new Array(x.length), i = 0;
    while (i < idx.length) {
      var j = i; while (j + 1 < idx.length && x[idx[j + 1]] === x[idx[i]]) j++;
      for (var k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  }
  P.estat_szroeter = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'Rhs Mtest(opt)'), self = this;
    var method = mtMethod(o.mtest) || 'noadjust';
    var V = this.hetVars(e, sp, o);
    if (!V.names.length) err('varlist or rhs required', 198);
    var e2 = e.res.map(function (r) { return r * r; }), se2 = e2.reduce(function (a, b) { return a + b; }, 0), n = e.N;
    var chis = [], dfs = [], ps = [];
    V.cols.forEach(function (c) {
      var h = ranks(c), H = 0;
      for (var i = 0; i < n; i++) H += h[i] * e2[i];
      H /= se2;
      var Q = Math.sqrt(6 * n / (n * n - 1)) * (H - (n + 1) / 2);
      chis.push(Q * Q); dfs.push(1); ps.push(N.chi2tail(1, Q * Q));
    });
    this.print('');
    this.print("Szroeter's test for homoskedasticity");
    this.print('');
    this.print('    Ho: variance constant');
    this.print('    Ha: variance monotonic in ' + (V.names.length === 1 ? V.names[0] : 'variable'));
    var mats = {};
    if (V.names.length === 1) {
      this.print('');
      this.print(new Line().col(10).t('chi2(1)').col(23).t('=' + fmtF(chis[0], 9, 2)).s);
      this.print(new Line().col(10).t('Prob > chi2').col(23).t('=' + fmtF(ps[0], 9, 4)).s);
      mats.mtest = [[chis[0], 1, ps[0]].concat(method !== 'noadjust' ? [ps[0]] : [])];
    } else mats.mtest = this.mtestTable(V.names, chis, dfs, ps, method, null);
    setR(this, {}, { mtmethod: method }, mats);
  };
  P.estat_imtest = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'White Double Preserve');
    var R = this.regRows(e), n = e.N, k = R.X.length, self = this;
    if (k === 0) { this.print('(imtest not allowed without covariates)'); return; }
    var f32 = o.double ? function (x) { return x; } : Math.fround;
    var means = R.X.map(function (c) { return c.reduce(function (a, b) { return a + b; }, 0) / n; });
    var Z = [], Zd = [];
    for (var i = 0; i < k; i++) for (var j = 0; j <= i; j++) {
      var col = new Array(n), cold = new Array(n);
      for (var r = 0; r < n; r++) { cold[r] = (R.X[i][r] - means[i]) * (R.X[j][r] - means[j]); col[r] = f32(cold[r]); }
      Z.push(col); Zd.push(cold);
    }
    /* collinear products (e.g. CRISIS^2 = CRISIS, INCOME*INCOME_CRISIS = INCOME_CRISIS^2) are found on the products in
       double precision with a float-sized tolerance: float storage blurs an exact collinearity into a tiny but nonzero difference (1.6.0, (Stata 13 reference run) */
    var zk = N.ols([numArr(n, 1)].concat(R.X).concat(Zd), numArr(n, 0), { tol: 1e-6 }).keep;   // float variables: products equal up to float rounding
    Z = Z.filter(function (c, q) { return zk.indexOf(1 + k + q) >= 0; });
    var s2 = e.rss / n, res = e.res.map(f32);
    var out = {}, A;
    if (o.white) {
      A = aux(res.map(function (x) { return f32(x * x); }), R.X.concat(Z));
      out.chi2 = A.n * A.r2; out.df = A.df_m; out.p = N.chi2tail(out.df, out.chi2);
    }
    function ct(y, cols, cons) {
      var yy = y.map(f32), uss = yy.reduce(function (a, b) { return a + f32(b * b); }, 0);
      var B = aux(yy, cols, cons);
      return { chi2: B.n * (1 - B.rss / uss), df: B.df_m };
    }
    var h = ct(res.map(function (x) { return x * x - s2; }), R.X.concat(Z));
    var sk = ct(res.map(function (x) { return Math.pow(x, 3) - 3 * s2 * x; }), R.X);
    var ku = ct(res.map(function (x) { return Math.pow(x, 4) - 6 * s2 * x * x + 3 * s2 * s2; }), []);
    ku.df = 1;
    if (o.white) {
      this.print('');
      this.print("White's test for Ho: homoskedasticity");
      this.print('         against Ha: unrestricted heteroskedasticity');
      this.print('');
      this.print(new Line().col(10).t('chi2(' + out.df + ')').col(23).t('= ' + fmtF(out.chi2, 9, 2)).s);
      this.print(new Line().col(10).t('Prob > chi2  = ' + fmtF(out.p, 9, 4)).s);
    }
    this.print('');
    this.print("Cameron & Trivedi's decomposition of IM-test");
    this.print('');
    this.print(rep('-', 21) + '-' + rep('-', 29));
    this.print(padL('Source', 20) + ' |       chi2     df      p');
    this.print(rep('-', 21) + '+' + rep('-', 29));
    function L(lbl, x) { self.print(padL(lbl, 20) + ' |' + fmtF(x.chi2, 11, 2) + fmtF(x.df, 7, 0) + fmtF(N.chi2tail(x.df, x.chi2), 10, 4)); }
    L('Heteroskedasticity', h); L('Skewness', sk); L('Kurtosis', ku);
    this.print(rep('-', 21) + '+' + rep('-', 29));
    var tot = { chi2: h.chi2 + sk.chi2 + ku.chi2, df: h.df + sk.df + ku.df };
    L('Total', tot);
    this.print(rep('-', 21) + '-' + rep('-', 29));
    var r = { df_t: tot.df, chi2_t: tot.chi2, df_k: ku.df, chi2_k: ku.chi2, df_s: sk.df, chi2_s: sk.chi2, df_h: h.df, chi2_h: h.chi2 };
    if (o.white) { r.p = out.p; r.df = out.df; r.chi2 = out.chi2; }
    setR(this, r);
  };
  P.tsResid = function (e) {
    if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111);
    var tv = this.getVar(this.ds.ts.tvar).v, rows = e.rows.slice().sort(function (a, b) { return tv[a] - tv[b]; });
    var pos = {}; e.rows.forEach(function (r, k) { pos[r] = k; });
    var res = rows.map(function (r) { return e.res[pos[r]]; }), t = rows.map(function (r) { return tv[r]; });
    var gaps = 0; for (var i = 1; i < t.length; i++) if (t[i] - t[i - 1] > 1) gaps++;
    return { res: res, t: t, rows: rows, gaps: gaps, pos: pos };
  };
  P.estat_dwatson = function (arg) {
    var sp = splitSyntax(arg || ''); matchOptions(parseOptions(sp.opts), '');
    var e = this.e, T = this.tsResid(e), num = 0, den = 0;
    for (var i = 0; i < T.res.length; i++) { den += T.res[i] * T.res[i]; if (i > 0 && T.t[i] - T.t[i - 1] === 1) num += Math.pow(T.res[i] - T.res[i - 1], 2); }
    var d = num / den, k = e.keep.length;
    this.print('');
    this.print('Durbin-Watson d-statistic(' + padL(String(k), 3) + ',' + padL(String(e.N), 6) + ') = ' + g(d, 9));
    setR(this, { dw: d, k: k, N: e.N, N_gaps: T.gaps });
  };
  /* lags(numlist integer>0 sort) */
  function lagList(o) {
    if (!o.lags) return [1];
    var L = String(o.lags).trim().split(/[\s,]+/).filter(Boolean).map(function (x) {
      if (!/^\d+$/.test(x) || +x <= 0) err('invalid numlist', 121);
      return +x;
    });
    if (!L.length) err('invalid numlist', 121);
    return L.sort(function (a, b) { return a - b; });
  }
  /* auxiliary regression of the residuals on p of their lags (and X): rows in time order */
  P.lagDesign = function (T, y, p, miss0) {
    var tmap = {}; T.t.forEach(function (t, k) { tmap[t] = k; });
    var L = [], keep = [];
    for (var l = 1; l <= p; l++) L.push(T.t.map(function (t) { var j = tmap[t - l]; return j === undefined ? MISS : y[j]; }));
    for (var i = 0; i < T.t.length; i++) {
      var ok = true;
      for (l = 0; l < p; l++) if (isMiss(L[l][i])) { if (miss0) L[l][i] = 0; else ok = false; }
      if (ok) keep.push(i);
    }
    return { L: L, keep: keep };
  };
  function sub(a, keep) { return keep.map(function (i) { return a[i]; }); }
  /* Wald F test that the first q coefficients of an auxiliary OLS are zero */
  function waldFirst(A, X, q, robust) {
    var f = A.fit, kk = f.keep.length, n = A.n, dfr = n - kk, V;
    if (robust) {
      var Xs = f.keep.map(function (j) { return X[j]; }), M = [], a, b;
      for (a = 0; a < kk; a++) M.push(numArr(kk, 0));
      for (var i = 0; i < n; i++) { var e2 = f.res[i] * f.res[i]; for (a = 0; a < kk; a++) for (b = 0; b < kk; b++) M[a][b] += e2 * Xs[a][i] * Xs[b][i]; }
      V = N.matMul(N.matMul(f.XtXinv, M), f.XtXinv).map(function (r) { return r.map(function (x) { return x * n / dfr; }); });
    } else {
      var s2 = A.rss / dfr;
      V = f.XtXinv.map(function (r) { return r.map(function (x) { return x * s2; }); });
    }
    var idx = []; f.keep.forEach(function (j, a2) { if (j < q) idx.push(a2); });
    var Vr = N.matInv(idx.map(function (a2) { return idx.map(function (b2) { return V[a2][b2]; }); })), br = idx.map(function (a2) { return f.b[a2]; }), w = 0;
    for (var p = 0; p < br.length; p++) for (var r2 = 0; r2 < br.length; r2++) w += br[p] * Vr[p][r2] * br[r2];
    return { F: w / idx.length, df: idx.length, df_r: dfr };
  }
  P.serialTable = function (title, rowsOut, small, foot, blank) {
    var self = this, tn = small ? 'F' : 'chi2';
    if (blank !== false) this.print('');
    this.print(title);
    this.print(rep('-', 75));
    this.print(new Line().col(5).t('lags(p)').col(14).t('|').col(25).t(tn).col(44).t('df').col(63).t('Prob > ' + tn).s);
    this.print(rep('-', 13) + '+' + rep('-', 61));
    rowsOut.forEach(function (r) {
      if (small) self.print(new Line().col(6).t(fmtF(r.lag, 3, 0)).col(14).t('|').col(18).t(fmtF(r.F, 10, 3)).col(39).t('(' + fmtF(r.df, 3, 0) + ',' + fmtF(r.df_r, 5, 0) + ' )').col(63).t(fmtF(r.p, 8, 4)).s);
      else self.print(new Line().col(6).t(fmtF(r.lag, 3, 0)).col(14).t('|').col(20).t(fmtF(r.chi2, 10, 3)).col(43).t(fmtF(r.df, 3, 0)).col(63).t(fmtF(r.p, 8, 4)).s);
    });
    this.print(rep('-', 75));
    this.print(foot);
  };
  function serialR(self, e, T, lags, rowsOut, small) {
    var m = { p: [rowsOut.map(function (r) { return r.p; })], df: [rowsOut.map(function (r) { return r.df; })] };
    if (small) { m.F = [rowsOut.map(function (r) { return r.F; })]; m.df_r = [rowsOut.map(function (r) { return r.df_r; })]; }
    else m.chi2 = [rowsOut.map(function (r) { return r.chi2; })];
    setR(self, { k: e.N - e.df_r, N: e.N, N_gaps: T.gaps }, { lags: lags.join(' ') }, m);
  }
  function checkLags(lags, n) {
    var bad = lags.filter(function (l) { return l >= n - 2; });
    if (bad.length) err('lags(' + bad.join(' ') + ') is too large for the number of observations in the sample', 198);
  }
  P.estat_bgodfrey = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'Lags(string) Small NOMiss0');
    if (e.vcetype === 'Robust') err('This command does not work after  regress, robust', 198);
    var lags = lagList(o), T = this.tsResid(e), R = this.regRows(e), self = this;
    checkLags(lags, e.N);
    var Xt = R.X.map(function (c) { return T.rows.map(function (r) { return c[T.pos[r]]; }); });
    var out = lags.map(function (p) {
      var D = self.lagDesign(T, T.res, p, !o.nomiss0), cols = D.L.concat(Xt).map(function (c) { return sub(c, D.keep); });
      var A = aux(sub(T.res, D.keep), cols, e.cons), nr2 = A.n * A.r2;
      if (o.small) { var dfr = A.n - A.fit.keep.length, F = nr2 / p; return { lag: p, F: F, df: p, df_r: dfr, p: N.Ftail(p, dfr, F) }; }
      return { lag: p, chi2: nr2, df: p, p: N.chi2tail(p, nr2) };
    });
    this.serialTable('Breusch-Godfrey LM test for autocorrelation', out, !!o.small, new Line().col(25).t('H0: no serial correlation').s);
    serialR(this, e, T, lags, out, !!o.small);
  };
  P.estat_durbinalt = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'Lags(string) Robust Small NOMiss0 force');
    if (e.vcetype === 'Robust' && !o.force) err('you must specify force after regress, robust', 198);
    if (o.robust && o.small) err('-small- cannot be specified with -robust-.', 198);
    var small = !!(o.small || o.robust);
    var lags = lagList(o), T = this.tsResid(e), R = this.regRows(e), self = this;
    checkLags(lags, e.N);
    var Xt = R.X.map(function (c) { return T.rows.map(function (r) { return c[T.pos[r]]; }); });
    var out = lags.map(function (p) {
      var D = self.lagDesign(T, T.res, p, !o.nomiss0), cols = D.L.concat(Xt).map(function (c) { return sub(c, D.keep); });
      if (e.cons) cols.push(numArr(D.keep.length, 1));
      var A = aux(sub(T.res, D.keep), cols, false), W = waldFirst(A, cols, p, !!o.robust);
      if (small) return { lag: p, F: W.F, df: W.df, df_r: W.df_r, p: N.Ftail(W.df, W.df_r, W.F) };
      var c2 = W.F * W.df;
      return { lag: p, chi2: c2, df: W.df, p: N.chi2tail(W.df, c2) };
    });
    this.serialTable("Durbin's alternative test for autocorrelation", out, small, new Line().col(25).t('H0: no serial correlation').s);
    serialR(this, e, T, lags, out, small);
  };
  P.estat_archlm = function (arg) {
    var e = this.e, sp = splitSyntax(arg), o = matchOptions(parseOptions(sp.opts), 'Lags(string) force');
    if (e.vcetype === 'Robust' && !o.force) err('you must specify force after regress, vce(robust)', 198);
    var lags = lagList(o), T = this.tsResid(e), self = this;
    var e2 = T.res.map(function (x) { return x * x; });
    var out = lags.map(function (p) {
      var D = self.lagDesign(T, e2, p, false), A = aux(sub(e2, D.keep), D.L.map(function (c) { return sub(c, D.keep); }));
      var c2 = A.n * A.r2;
      return { lag: p, chi2: c2, df: p, p: N.chi2tail(p, c2) };
    });
    this.serialTable('LM test for autoregressive conditional heteroskedasticity (ARCH)', out, false, '         H0: no ARCH effects      vs.  H1: ARCH(p) disturbance', false);
    setR(this, { N: e.N, k: e.N - e.df_r, N_gaps: T.gaps }, { lags: lags.join(' ') }, { p: [out.map(function (r) { return r.p; })], df: [out.map(function (r) { return r.df; })], arch: [out.map(function (r) { return r.chi2; })] });
  };
  P.estat_vif = function (arg) {
    var sp = splitSyntax(arg || ''), o = matchOptions(parseOptions(sp.opts), 'UNCentered NOSORT');
    var e = this.e, R = this.regRows(e), self = this;
    if (!e.cons && !o.uncentered) err('not appropriate after regress, nocons;\nuse option uncentered to get uncentered VIFs', 301);
    var X = R.X.slice(), names = R.names.slice();
    if (o.uncentered && e.cons) { X.push(numArr(e.N, 1)); names.push('intercept'); }
    var rowsV = X.map(function (c, k) {
      var others = X.filter(function (x, j) { return j !== k; });
      var A = aux(c, others, o.uncentered ? false : true), vif = Math.fround(1 / (1 - A.r2));
      return { name: names[k], vif: vif, k: k };
    });
    if (!o.nosort) rowsV.sort(function (a, b) { return (b.vif - a.vif) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
    this.print('');
    this.print('    Variable |       VIF       1/VIF  ');
    this.print('-------------+----------------------');
    var mean = 0, sc = {}, mc = {};
    rowsV.forEach(function (r, i) { mean += r.vif; sc['vif_' + (i + 1)] = r.vif; mc['name_' + (i + 1)] = r.name; self.print(padL(abbrev(r.name, 12), 12) + ' |' + fmtF(r.vif, 10, 2) + fmtF(1 / r.vif, 12, 6)); });
    this.print('-------------+----------------------');
    this.print('    Mean VIF |' + fmtF(mean / rowsV.length, 10, 2));
    setR(this, sc, mc);
  };
  P.estat_ovtest = function (arg) {
    var sp = splitSyntax(arg || ''), o = matchOptions(parseOptions(sp.opts), 'Rhs');
    var e = this.e, self = this, R = this.regRows(e);
    var y = e.rows.map(function (i, k) { return e.fit[k] + e.res[k]; }), q, full, dfr, sub2;
    if (!o.rhs) {
      var yh = e.fit.slice(), mn = Math.min.apply(null, yh), mx = Math.max.apply(null, yh);
      var z = yh.map(function (x) { return (x - mn) / (mx - mn); });
      var p2 = z.map(function (x) { return Math.fround(x * x); }), p3 = z.map(function (x) { return Math.fround(x * x * x); }), p4 = z.map(function (x) { return Math.fround(x * x * x * x); });
      full = aux(y, R.X.concat([p2, p3, p4]), e.cons);
      sub2 = 'fitted values of ' + e.depvar;
    } else {
      if (e.xterms.some(function (t) { return t.op || /\./.test(t.key || ''); })) err('cannot use rhs option with models that contain time-series operators', 321);
      var zl = [], rh = [];
      R.X.forEach(function (c, k) {
        var mn2 = Math.min.apply(null, c), mx2 = Math.max.apply(null, c);
        if (mn2 === mx2) return;
        if (c.every(function (x) { return x === 0 || x === 1; })) { rh.push(c); return; }
        var v = self.getVar(R.names[k]), dbl = v && v.type === 'double';
        var s = c.map(function (x) { var w = (x - mn2) / (mx2 - mn2); return dbl ? w : Math.fround(w); });
        rh.push(s);
        zl.push(s.map(function (x) { return Math.fround(x * x); }), s.map(function (x) { return Math.fround(x * x * x); }), s.map(function (x) { return Math.fround(x * x * x * x); }));
      });
      if (!zl.length) { this.print('powers of all explanatory variables collinear'); this.print('(typically because all explanatory variables are indicator variables)'); err('test not possible', 499); }
      full = aux(y, zl.concat(rh), e.cons);
      sub2 = 'independent variables';
    }
    // F test of the added powers: compare with the regression without them
    var base = aux(y, R.X, e.cons);
    var kFull = full.fit.keep.length, kBase = base.fit.keep.length;
    q = kFull - kBase; dfr = e.N - kFull;
    var F = ((base.rss - full.rss) / q) / (full.rss / dfr), pv = N.Ftail(q, dfr, F);
    var ttl = 'F(' + q + ', ' + dfr + ')';
    this.print('');
    this.print('Ramsey RESET test using powers of the ' + sub2);
    this.print('       Ho:  model has no omitted variables');
    this.print(rep(' ', Math.max(0, 26 - ttl.length)) + ttl + ' = ' + fmtF(F, 9, 2));
    this.print(new Line().col(19).t('Prob > F =      ' + fmtF(pv, 6, 4)).s);
    setR(this, { p: pv, F: F, df: q, df_r: dfr });
  };
  P.estat_ic = function (arg) {
    var sp = splitSyntax(arg || ''), o = matchOptions(parseOptions(sp.opts), 'n(string)');
    var e = this.e;
    if (e.ll === undefined || isMiss(e.ll)) err('likelihood information not found in last estimation results', 321);
    var Nb = o.n !== undefined ? +o.n : e.N;
    if (o.n !== undefined && !(Nb > 0)) err('option n() incorrectly specified', 198);
    var df = e.scalars && e.scalars.rank !== undefined ? e.scalars.rank : e.keep.length;
    var aic = -2 * e.ll + 2 * df, bic = -2 * e.ll + Math.log(Nb) * df;
    this.print('');
    this.print("Akaike's information criterion and Bayesian information criterion");
    this.print('');
    this.print(rep('-', 77));
    this.print('       Model |    Obs    ll(null)   ll(model)     df          AIC         BIC');
    this.print(rep('-', 13) + '+' + rep('-', 63));
    this.print(padL('.', 12) + ' |' + padL(String(Nb), 7) + padL(isMiss(e.ll_0) ? '.' : g(e.ll_0, 9), 12) + padL(g(e.ll, 9), 12) + padL(String(df), 7) + padL(g(aic, 9), 13) + padL(g(bic, 9), 12));
    this.print(rep('-', 77));
    this.print(o.n !== undefined ? '               Note:  N=' + Nb + ' used in calculating BIC' : '               Note:  N=Obs used in calculating BIC; see [R] BIC note');
    setR(this, {}, {}, { S: [[Nb, e.ll_0, e.ll, df, aic, bic]] });
  };
  P.estat_summarize = function (arg) {
    var sp = splitSyntax(arg || ''), o = matchOptions(parseOptions(sp.opts), 'NOHEADer NOWEIghts');
    var e = this.e, self = this;
    if (!e.sample || this.ds.N === 0) err('e(sample) information not available', 498);
    var names = [e.depvar].concat(e.b.names.filter(function (n) { return n !== '_cons'; }));
    if (sp.main) names = this.varlist(sp.main, { ts: true }).map(function (t) { return t.key; });
    if (!o.noheader) {
      this.print('');
      this.print(new Line().t('  Estimation sample ' + e.cmd).col(42).t('Number of obs =' + fmtF(e.N, 7, 0)).s);
    }
    this.print('');
    this.print('  ' + rep('-', 61));
    this.print('      Variable |        Mean     Std. Dev.       Min        Max');
    this.print('  ' + rep('-', 13) + '+' + rep('-', 47));
    var M = [];
    names.forEach(function (nm) {
      var t = self.varlist(nm, { ts: true })[0], v = self.termValues(t), xs = e.rows.map(function (i) { return v[i]; }).filter(function (x) { return !isMiss(x); });
      var mo = moments(xs), mn = Math.min.apply(null, xs), mx = Math.max.apply(null, xs);
      M.push([mo.mean, mo.sd, mn, mx]);
      self.print(new Line().t('  ' + padL(abbrev(nm, 12), 12) + ' |').col(20).t(g(mo.mean, 9)).col(33).t(g(mo.sd, 9)).col(45).t(g(mn, 8)).col(56).t(g(mx, 8)).s);
    });
    this.print('  ' + rep('-', 61));
    setR(this, {}, {}, { stats: M });
  };

  /* ================================================================== */
  /* test / lincom                                                        */
  /* ================================================================== */
  P.coefIndex = function (nm) {
    var names = this.e.b.names, k = names.indexOf(nm);
    if (k < 0) { var hits = names.filter(function (x) { return x.indexOf(nm) === 0; }); if (hits.length === 1) k = names.indexOf(hits[0]); }
    if (k < 0) {
      if (this.ds.vars.some(function (v) { return v.name === nm; })) err(nm + ' not found', 111);
      err('variable ' + nm + ' not found', 111);
    }
    return k;
  };
  /* parse a linear expression in coefficients: returns {w:[...], c:const} */
  P.linExpr = function (s) {
    var self = this, k = this.e.b.names.length, w = numArr(k, 0), c = 0;
    var t = s.replace(/_b\[([^\]]+)\]/g, '$1').replace(/\s+/g, ''), m, re = /([+-]?)((?:\d+\.?\d*|\.\d+)\*)?([A-Za-z_][\w.]*)(\*(\d+\.?\d*|\.\d+))?|([+-]?(?:\d+\.?\d*|\.\d+))/g;
    var pos = 0;
    while ((m = re.exec(t))) {
      if (m.index !== pos) err('invalid syntax', 198);
      pos = re.lastIndex;
      if (m[6] !== undefined) { c += parseFloat(m[6]); continue; }
      var sign = m[1] === '-' ? -1 : 1, coef = m[2] ? parseFloat(m[2]) : 1, coef2 = m[5] ? parseFloat(m[5]) : 1;
      w[this.coefIndex(m[3])] += sign * coef * coef2;
      if (m[0] === '') break;
    }
    if (pos !== t.length) err('invalid syntax', 198);
    return { w: w, c: c };
  };
  function linLabel(e, w) {
    var parts = [];
    w.forEach(function (x, k) {
      if (!x) return;
      var nm = e.b.names[k], term = (Math.abs(x) === 1 ? '' : String(+Math.abs(x).toPrecision(8)).replace(/^0\./, '.') + '*') + nm;
      parts.push({ s: x < 0 ? '-' : '+', t: term });
    });
    // Stata lists variables before _cons
    parts.sort(function (a, b) { return (a.t.indexOf('_cons') >= 0) - (b.t.indexOf('_cons') >= 0); });
    return parts.map(function (p, i) { return (i === 0 ? (p.s === '-' ? '-' : '') : ' ' + p.s + ' ') + p.t; }).join('');
  }
  defcmd('test', 4, function (rest) {
    if (!this.e || !this.e.b) err('last estimates not found', 301);
    var e = this.e, self = this, s = rest.trim(), cons = [];
    if (!s) err('invalid syntax', 198);
    var parts = s.match(/\([^)]*\)/g) ? s.match(/\(([^)]*)\)/g).map(function (x) { return x.slice(1, -1); }) : [s];
    parts.forEach(function (pt) {
      if (/=/.test(pt)) { var lr = pt.split('='); var L = self.linExpr(lr[0]), R = self.linExpr(lr[1]); cons.push({ w: L.w.map(function (x, k) { return x - R.w[k]; }), c: R.c - L.c }); }
      else pt.trim().split(/\s+/).forEach(function (nm) { var w = numArr(e.b.names.length, 0); w[self.coefIndex(nm)] = 1; cons.push({ w: w, c: 0 }); });
    });
    this.waldTest(cons);
  });
  P.waldTest = function (cons) {
    var e = this.e, self = this;
    var q = cons.length, Rb = cons.map(function (c) { return c.w.reduce(function (a, x, k) { return a + x * e.b.v[k]; }, 0) - c.c; });
    var RVR = cons.map(function (c1) { return cons.map(function (c2) { var s2 = 0; for (var a = 0; a < c1.w.length; a++) for (var b = 0; b < c2.w.length; b++) s2 += c1.w[a] * e.V[a][b] * c2.w[b]; return s2; }); });
    var Inv = N.matInv(RVR), W = 0;
    for (var a = 0; a < q; a++) for (var b = 0; b < q; b++) W += Rb[a] * Inv[a][b] * Rb[b];
    var F = W / q, dfr = e.df_r, p = N.Ftail(q, dfr, F);
    this.print('');
    cons.forEach(function (c, i) {
      self.print(' (' + padL(String(i + 1), 2) + ')  ' + linLabel(e, c.w) + ' = ' + (c.c === 0 ? '0' : N.fmtDisplay(c.c)));
    });
    this.print('');
    this.print('       F(' + padL(String(q), 3) + ',' + padL(String(dfr), 6) + ') =' + fmtF(F, 8, 2));
    this.print('            Prob > F =' + fmtF(p, 10, 4));
    setR(this, { drop: 0, df_r: dfr, F: F, df: q, p: p });
  };
  /* testparm varlist: every coefficient of the listed variables = 0 (1.6.0); wildcards, i./c./1. and # as in Stata */
  defcmd('testparm', 5, function (rest) {
    if (!this.e || !this.e.b) err('last estimates not found', 301);
    var e = this.e, self = this, sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'EQual');
    var src = sp.main.trim();
    if (!src) err('varlist required', 100);
    if (/#/.test(src)) src = src.replace(/(\S+?)(##|#)\(([^)]*)\)/g, function (all, a, op, inner) { var it = inner.trim().split(/\s+/); return (op === '##' ? [a].concat(it) : []).concat(it.map(function (x) { return a + '#' + x; })).join(' '); });
    var names = e.b.names, picked = [];
    function canon(pt) { var m = /^(i|c|\d+)\.(.+)$/i.exec(pt); return m ? { pre: m[1].toLowerCase(), v: m[2] } : { pre: null, v: pt }; }
    src.split(/\s+/).forEach(function (tok) {
      var hits;
      if (/#/.test(tok)) {
        var ps = tok.split('#').map(canon);
        hits = names.filter(function (nm) {
          var ns = nm.split('#'); if (ns.length !== ps.length) return false;
          return ps.every(function (p, j) { var c = canon(ns[j]); if (c.v !== p.v && c.v.indexOf(p.v) !== 0) return false; if (p.pre === 'c') return c.pre === 'c'; if (/^\d+$/.test(p.pre || '')) return c.pre === p.pre; return c.pre !== 'c'; });
        });
      } else if (/[*?~]/.test(tok)) hits = names.filter(function (nm) { return nm !== '_cons' && !/[.#]/.test(nm) && new RegExp('^' + tok.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/[*~]/g, '.*').replace(/\?/g, '.') + '$').test(nm); });
      else {
        var c = canon(tok);
        if (c.pre === 'i') hits = names.filter(function (nm) { return new RegExp('^\\d+\\.' + c.v + '$').test(nm); });
        else if (c.pre && /^\d+$/.test(c.pre)) hits = names.filter(function (nm) { return nm === c.pre + '.' + c.v; });
        else { self.resolveVar(c.v); hits = names.filter(function (nm) { return nm === self.resolveVar(c.v); }); }
      }
      hits.forEach(function (h) { if (picked.indexOf(h) < 0) picked.push(h); });
    });
    if (!picked.length) err('no such variables;' + '\nthe specified varlist does not identify any testable coefficients', 111);
    picked.sort(function (a, b) { return names.indexOf(a) - names.indexOf(b); });
    var cons = picked.map(function (nm) { var w = numArr(names.length, 0); w[names.indexOf(nm)] = 1; return { w: w, c: 0 }; });
    if (o.equal) { var base = cons[0].w; cons = cons.slice(1).map(function (c) { return { w: c.w.map(function (x, k) { return base[k] - x; }), c: 0 }; }); }
    this.waldTest(cons);
  });
  /* ssc install (1.6.0): the simulator has the user-written chowtest; ssc only marks it installed in this session */
  defcmd('ssc', 3, function (rest) {
    var m = /^(inst|insta|instal|install)\s+(\w+)/.exec(rest.trim());
    if (!m) { this.print('(the simulator only knows ssc install chowtest)', 'note'); return; }
    if (m[2].toLowerCase() !== 'chowtest') { this.print('(the simulator does not have the package ' + m[2] + ')', 'note'); return; }
    this.ado.chowtest = true;
    this.print('(simulator: chowtest is installed – real Stata downloads it once from the internet)', 'note');
  });
  /* chowtest y x..., group(g) — user-written (SSC). Output layout as printed in published course material (not checked
     against a Stata run: the package is not installed on the reference PC) */
  defcmd('chowtest', 8, function (rest) {
    if (!this.ado.chowtest) err('unrecognized command:  chowtest', 199);
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Group(string)');
    if (o.group === undefined) err('option group() required', 198);
    var self = this, terms = this.varlist(sp.main, { required: true, numeric: true }), gv = this.getVar(this.resolveVar(String(o.group).trim()));
    var y = this.termValues(terms[0]), X = terms.slice(1).map(function (t) { return self.termValues(t); });
    var msk = this.mask(sp.ifexp, sp.inr), rows = this.sampleRows([y, gv.v].concat(X), msk);
    var lv = levels(gv.v, rows, false);
    if (lv.length !== 2) err('group() must have two groups', 198);
    var k = X.length + 1;
    function rssOf(rr) { return self.fitOLS(y, X, rr, true).rss; }
    var r1 = rows.filter(function (i) { return gv.v[i] === lv[0]; }), r2 = rows.filter(function (i) { return gv.v[i] === lv[1]; });
    var Rp = rssOf(rows), R1 = rssOf(r1), R2 = rssOf(r2), n = rows.length, df2 = n - 2 * k;
    var F = ((Rp - R1 - R2) / k) / ((R1 + R2) / df2), p = N.Ftail(k, df2, F);
    this.print('');
    this.print("Chow's Structural Change Test:");
    this.print('  Ho: no Structural Change');
    this.print('  Chow Test = ' + F.toFixed(2) + '   P-Value > F(' + k + ' , ' + df2 + ') = ' + p.toFixed(4));
    setR(this, { chow: F, chowp: p, df1: k, df2: df2 });
  });
  defcmd('lincom', 3, function (rest) {
    if (!this.e || !this.e.b) err('last estimates not found', 301);
    var e = this.e, sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'Level(real)');
    var L = this.linExpr(sp.main), est = L.w.reduce(function (a, x, k) { return a + x * e.b.v[k]; }, 0) + L.c;
    var v = 0; for (var a = 0; a < L.w.length; a++) for (var b = 0; b < L.w.length; b++) v += L.w[a] * e.V[a][b] * L.w[b];
    this.print('');
    this.print(' ( 1)  ' + linLabel(e, L.w) + ' = 0');
    this.print('');
    var fake = { b: { names: ['(1)'], v: [est] }, V: [[v]], info: [], keep: [] };
    this.coefTable(fake, { level: o.level ? +o.level : 95, df: e.df_r, depvar: e.depvar, width: 12 });
    var se = Math.sqrt(v);
    setR(this, { df: e.df_r, se: se, estimate: est });
  });

  /* ================================================================== */
  /* mvtest normality (Doornik-Hansen), sktest                            */
  /* ================================================================== */
  defcmd('mvtest', 6, function (rest) {
    this.lastMvtest = true;   // mvtest normality clears e() in Stata 13 (Stata 13 reference run): used by the error explanation
    var m = /^(\w+)\s*(.*)$/.exec(rest.trim());
    if (!m || !/^no(r(m(a(l(i(ty?)?)?)?)?)?)?$/.test(m[1]) || m[1].length < 4) { if (m && /^(m|me|mea|mean|means|cov|corr|cor)/.test(m[1])) { this.print('(the simulator does not have mvtest ' + m[1] + ')', 'note'); return; } err('invalid syntax', 198); }
    var sp = splitSyntax(m[2]), o = matchOptions(parseOptions(sp.opts), 'Stats(string) BIvariate UNivariate');
    var self = this, terms = this.varlist(sp.main, { required: true, numeric: true, ts: true });
    var msk = this.mask(sp.ifexp, sp.inr), cols = terms.map(function (t) { return self.termValues(t); });
    var rows = this.sampleRows(cols, msk), n = rows.length;
    if (!n) err('no observations', 2000);
    if (terms.length > 1) { this.print('(mvtest normality for several variables is not supported – give one variable)', 'note'); return; }
    var x = rows.map(function (i) { return cols[0][i]; }), st = moments(x);
    var sd = Math.sqrt(st.Var * (n - 1) / n), z = x.map(function (v) { return (v - st.mean) / sd; });
    var b1 = z.reduce(function (a, v) { return a + v * v * v; }, 0) / n, b2 = z.reduce(function (a, v) { return a + v * v * v * v; }, 0) / n;
    var beta = (3 * (n * n + 27 * n - 70) * (n + 1) * (n + 3)) / ((n - 2) * (n + 5) * (n + 7) * (n + 9));
    var w2 = -1 + Math.sqrt(2 * (beta - 1)), d1 = Math.pow(0.5 * Math.log(w2), -0.5);
    var dd = (n - 3) * (n + 1) * (n * n + 15 * n - 4);
    var a = ((n - 2) * (n + 5) * (n + 7) * (n * n + 27 * n - 70)) / (6 * dd), c = ((n - 7) * (n + 5) * (n + 7) * (n * n + 2 * n - 5)) / (6 * dd);
    var k = ((n + 5) * (n + 7) * (n * n * n + 37 * n * n + 11 * n - 313)) / (12 * dd);
    var y = b1 * Math.sqrt(((w2 - 1) * (n + 1) * (n + 3)) / (12 * (n - 2)));
    var z1 = d1 * Math.log(y + Math.sqrt(1 + y * y));
    var alp = a + b1 * b1 * c, chi = Math.abs(2 * k * (b2 - 1 - b1 * b1));
    var z2 = (Math.pow(chi / (2 * alp), 1 / 3) - 1 + 1 / (9 * alp)) * Math.sqrt(9 * alp);
    var DH = z1 * z1 + z2 * z2, p = N.chi2tail(2, DH);
    var stats = (o.stats || 'dhansen').toLowerCase();
    this.print('');
    this.print('Test for multivariate normality');
    this.print('');
    if (/all|hz|mk|ms|skew|kurt|henze|mardia/.test(stats)) this.print('    (the simulator does not compute the Mardia and Henze-Zirkler tests)', 'note');
    this.print('    ' + padR('Doornik-Hansen', 16) + '   ' + rep(' ', 9) + padL('chi2(2)', 12) + ' =' + fmtF(DH, 9, 3) + '   Prob>chi2 = ' + fmtF(p, 7, 4));
    setR(this, { p_dh: p, df_dh: 2, chi2_dh: DH }, {}, { U_dh: [[b1, b2, z1, z2]] });
    this.e = null;   // like Stata 13: mvtest leaves no estimation results
  });

  defcmd('sktest', 6, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'NOAdjust');
    var self = this, terms = this.varlist(sp.main, { required: true, numeric: true, ts: true }), msk = this.mask(sp.ifexp, sp.inr);
    this.print('');
    this.print(new Line().col(21).t('Skewness/Kurtosis tests for Normality').s);
    this.print(new Line().col(58).t('------- joint ------').s);
    this.print(new Line().col(5).t('Variable |    Obs   Pr(Skewness)   Pr(Kurtosis)' + '  ' + (o.noadjust ? '   ' : 'adj') + ' chi2(2)    Prob>chi2').s);
    this.print(rep('-', 13) + '+' + rep('-', 63));
    var last = null;
    terms.forEach(function (t) {
      var v = self.termValues(t), xs = [];
      for (var i = 0; i < self.ds.N; i++) if (msk[i] && !isMiss(v[i])) xs.push(v[i]);
      var st = moments(xs), n = xs.length, R = sk(st.skew, st.kurt, n, !o.noadjust);
      self.print(new Line().t(padL(abbrev(t.key, 12), 12) + ' |').col(17).t(fmtG(n, 5)).col(28).t(fmtF(R.ps, 5, 4)).col(43).t(fmtF(R.pk, 5, 4)).col(53).t(fmtF(R.chi2, 9, 2)).col(71).t(fmtF(R.p, 6, 4)).s);
      last = R;
    });
    if (last) setR(this, { P_skew: last.ps, P_kurt: last.pk, chi2: last.chi2, P_chi2: last.p });
  });
  function sk(skewness, kurtosis, n, adjust) {
    if (n < 8) return { ps: MISS, pk: MISS, chi2: MISS, p: MISS };
    var Y = skewness * Math.sqrt(((n + 1) * (n + 3)) / (6 * (n - 2)));
    var Beta2 = (3 * (n * n + 27 * n - 70) * (n + 1) * (n + 3)) / ((n - 2) * (n + 5) * (n + 7) * (n + 9));
    var W2 = -1 + Math.sqrt(2 * (Beta2 - 1)), delta = 1 / Math.sqrt(Math.log(Math.sqrt(W2))), alpha = Math.sqrt(2 / (W2 - 1));
    var Z1 = delta * Math.log(Y / alpha + Math.sqrt((Y / alpha) * (Y / alpha) + 1));
    var Eb2 = (3 * (n - 1)) / (n + 1), Vb2 = (24 * n * (n - 2) * (n - 3)) / ((n + 1) * (n + 1) * (n + 3) * (n + 5));
    var X = (kurtosis - Eb2) / Math.sqrt(Vb2);
    var RB = ((6 * (n * n - 5 * n + 2)) / ((n + 7) * (n + 9))) * Math.sqrt((6 * (n + 3) * (n + 5)) / (n * (n - 2) * (n - 3)));
    var A = 6 + (8 / RB) * (2 / RB + Math.sqrt(1 + 4 / (RB * RB)));
    var Z2 = ((1 - 2 / (9 * A)) - Math.cbrt((1 - 2 / A) / (1 + X * Math.sqrt(2 / (A - 4))))) / Math.sqrt(2 / (9 * A));
    var K2 = Z1 * Z1 + Z2 * Z2, P;
    if (adjust) {
      var ZC2 = -N.invnormal(Math.exp(-0.5 * K2)), logn = Math.log(n), cut = 0.55 * Math.pow(n, 0.2) - 0.21;
      var a1 = (-5 + 3.46 * logn) * Math.exp(-1.37 * logn), b1 = 1 + (0.854 - 0.148 * logn) * Math.exp(-0.55 * logn);
      var b2mb1 = 2.13 / (1 - 2.37 * logn), a2 = a1 - b2mb1 * cut, b2 = b2mb1 + b1, Z;
      if (ZC2 < -1) Z = ZC2; else if (ZC2 < cut) Z = a1 + b1 * ZC2; else Z = a2 + b2 * ZC2;
      P = 1 - N.normal(Z); K2 = -2 * Math.log(P);
    } else P = N.chi2tail(2, K2);
    return { ps: 2 - 2 * N.normal(Math.abs(Z1)), pk: 2 - 2 * N.normal(Math.abs(Z2)), chi2: K2, p: P };
  }

  /* ================================================================== */
  /* newey, prais                                                         */
  /* ================================================================== */
  defcmd('newey', 5, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'LAG(integer) NOConstant Level(real) Force');
    if (o.lag === undefined) err('option lag() required', 198);
    if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111);
    var terms = this.varlist(sp.main, { required: true, ts: true, numeric: true }), dep = terms[0], xs = terms.slice(1);
    var y = this.termValues(dep), D = this.design(xs), msk = this.mask(sp.ifexp, sp.inr), cons = !o.noconstant;
    var rows = this.sampleRows([y].concat(D.cols), msk), tv = this.getVar(this.ds.ts.tvar).v;
    rows.sort(function (a, b) { return tv[a] - tv[b]; });
    var F = this.fitOLS(y, D.cols, rows, cons), n = rows.length, kk = F.fit.keep.length, L = +o.lag;
    var Xs = F.fit.keep.map(function (j) { return F.cols[j]; }), u = F.fit.res;
    var Om = []; for (var a = 0; a < kk; a++) Om.push(numArr(kk, 0));
    for (var i = 0; i < n; i++) for (a = 0; a < kk; a++) for (var b = 0; b < kk; b++) Om[a][b] += u[i] * u[i] * Xs[a][i] * Xs[b][i];
    for (var l = 1; l <= L; l++) {
      var wl = 1 - l / (L + 1);
      for (i = l; i < n; i++) {
        if (tv[rows[i]] - tv[rows[i - l]] !== l) continue;
        for (a = 0; a < kk; a++) for (b = 0; b < kk; b++) Om[a][b] += wl * u[i] * u[i - l] * (Xs[a][i] * Xs[b][i - l] + Xs[a][i - l] * Xs[b][i]);
      }
    }
    var V = N.matMul(N.matMul(F.fit.XtXinv, Om), F.fit.XtXinv).map(function (r) { return r.map(function (x) { return x * n / (n - kk); }); });
    var info = D.info, bnames = F.fit.keep.map(function (j) { return j < D.cols.length ? info[j].name : '_cons'; });
    var bv = F.fit.b, slopes = []; bnames.forEach(function (nm, k) { if (nm !== '_cons') slopes.push(k); });
    var Vs = slopes.map(function (p) { return slopes.map(function (q) { return V[p][q]; }); }), Vi = N.matInv(Vs), W = 0;
    for (var p = 0; p < slopes.length; p++) for (var q = 0; q < slopes.length; q++) W += bv[slopes[p]] * Vi[p][q] * bv[slopes[q]];
    var Fst = W / slopes.length, dfr = n - kk, dfm = slopes.length;
    var e = { cmd: 'newey', depvar: dep.key, depTerm: dep, xterms: xs, info: info, keep: F.fit.keep, cons: cons, rows: rows, b: { names: bnames, v: bv }, V: V, Vols: V, N: n, df_r: dfr, df_m: dfm,
      scalars: { N: n, df_m: dfm, df_r: dfr, F: Fst, lag: L }, macros: { cmd: 'newey', depvar: dep.key, vcetype: 'Newey-West', title: 'Regression with Newey-West standard errors' } };
    var smpl = numArr(this.ds.N, false); rows.forEach(function (r) { smpl[r] = true; }); e.sample = smpl;
    this.e = e;
    this.print('');
    this.print(padR('Regression with Newey-West standard errors', 52) + 'Number of obs  =' + padL(String(n), 10));
    this.print(padR('maximum lag: ' + L, 52) + 'F(' + padL(String(dfm), 3) + ',' + padL(String(dfr), 6) + ')  =' + fmtF(Fst, 10, 2));
    this.print(rep(' ', 52) + 'Prob > F       =' + fmtF(N.Ftail(dfm, dfr, Fst), 10, 4));
    this.print('');
    this.coefTable(e, { level: o.level ? +o.level : 95, df: dfr, depvar: dep.key, vcetype: 'Newey-West' });
  });
  defcmd('prais', 5, function (rest) {
    var sp = splitSyntax(rest), o = matchOptions(parseOptions(sp.opts), 'CORc TWOstep Level(real) NOConstant ROBust');
    if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111);
    var self = this, terms = this.varlist(sp.main, { required: true, ts: true, numeric: true }), dep = terms[0], xs = terms.slice(1);
    var y = this.termValues(dep), D = this.design(xs), msk = this.mask(sp.ifexp, sp.inr), cons = !o.noconstant;
    var rows = this.sampleRows([y].concat(D.cols), msk), tv = this.getVar(this.ds.ts.tvar).v;
    rows.sort(function (a, b) { return tv[a] - tv[b]; });
    var n = rows.length, Y = rows.map(function (i) { return y[i]; }), X = D.cols.map(function (c) { return rows.map(function (i) { return c[i]; }); });
    if (cons) X.push(numArr(n, 1));
    var rho = 0, it = 0, lines = [], fit, corc = !!o.corc;
    function est(r) {
      var Yt = [], Xt = X.map(function () { return []; });
      for (var i = 0; i < n; i++) {
        if (i === 0) { if (corc) continue; var s = Math.sqrt(1 - r * r); Yt.push(s * Y[0]); X.forEach(function (c, k) { Xt[k].push(s * c[0]); }); continue; }
        Yt.push(Y[i] - r * Y[i - 1]); X.forEach(function (c, k) { Xt[k].push(c[i] - r * c[i - 1]); });
      }
      return { f: N.ols(Xt, Yt), Yt: Yt, Xt: Xt };
    }
    function rhoFrom(b) {
      var u = Y.map(function (yy, i) { var s = 0; X.forEach(function (c, k) { s += c[i] * b[k]; }); return yy - s; });
      var num = 0, den = 0; for (var i = 1; i < n; i++) { num += u[i] * u[i - 1]; den += u[i - 1] * u[i - 1]; }
      return num / den;
    }
    var bcur = N.ols(X, Y).b, lastrho = 2;
    rho = 0; it = 0;
    var maxit = o.twostep ? 1 : 100;
    while (it < maxit && Math.abs(rho - lastrho) > 1e-6) {
      lastrho = rho;
      rho = rhoFrom(bcur);
      if (it === 0) lines.push('Iteration 0:  rho = ' + fmtF(0, 6, 4).trim());
      fit = est(rho);
      bcur = X.map(function (c, k) { var j = fit.f.keep.indexOf(k); return j >= 0 ? fit.f.b[j] : 0; });
      it++;
      lines.push('Iteration ' + it + ':  rho = ' + fmtF(rho, 6, 4).trim());
    }
    var nn = fit.Yt.length, kk = fit.f.keep.length, rss = 0, tss = 0, ym = 0;
    fit.f.res.forEach(function (r) { rss += r * r; });
    var hasConsCol = cons;
    // Stata: R2 and F use the transformed model with the transformed constant as a regressor (no extra constant)
    var Ytt = fit.Yt; Ytt.forEach(function (v) { ym += v; }); ym /= nn;
    Ytt.forEach(function (v) { tss += (v - ym) * (v - ym); });
    var mss = tss - rss, dfm = kk - (hasConsCol ? 1 : 0), dfr = nn - kk, s2 = rss / dfr;
    var Fst = (mss / dfm) / s2, r2 = mss / tss, r2a = 1 - (1 - r2) * (nn - 1) / dfr;
    var V = fit.f.XtXinv.map(function (r) { return r.map(function (x) { return x * s2; }); });
    var bnames = fit.f.keep.map(function (j) { return j < D.cols.length ? D.info[j].name : '_cons'; });
    // Durbin-Watson original and transformed
    function dw(res) { var a = 0, b = 0; for (var i = 0; i < res.length; i++) { b += res[i] * res[i]; if (i) a += Math.pow(res[i] - res[i - 1], 2); } return a / b; }
    var u0 = N.ols(X, Y).res;
    this.print('');
    lines.forEach(function (l) { self.print(l); });
    this.print('');
    this.print((corc ? 'Cochrane-Orcutt' : 'Prais-Winsten') + ' AR(1) regression -- iterated estimates');
    var e = { cmd: 'prais', depvar: dep.key, depTerm: dep, xterms: xs, info: D.info, keep: fit.f.keep, cons: cons, rows: rows, b: { names: bnames, v: fit.f.b }, V: V, Vols: V,
      N: nn, df_m: dfm, df_r: dfr, F: Fst, r2: r2, r2_a: r2a, rmse: Math.sqrt(s2), mss: mss, rss: rss, tss: tss, scalars: { N: nn, rho: rho, F: Fst, r2: r2 }, macros: { cmd: 'prais', depvar: dep.key } };
    this.e = e;
    this.print('');
    var hdr = [
      ['      Source |       SS       df       MS', 'Number of obs =' + padL(String(nn), 8)],
      ['-------------+------------------------------', 'F(' + padL(String(dfm), 3) + ',' + padL(String(dfr), 6) + ') =' + fmtF(Fst, 8, 2)],
      ['       Model |' + G11(mss) + padL(String(dfm), 6) + G11(mss / dfm), 'Prob > F      =' + fmtF(N.Ftail(dfm, dfr, Fst), 8, 4)],
      ['    Residual |' + G11(rss) + padL(String(dfr), 6) + G11(rss / dfr), 'R-squared     =' + fmtF(r2, 8, 4)],
      ['-------------+------------------------------', 'Adj R-squared =' + fmtF(r2a, 8, 4)],
      ['       Total |' + G11(tss) + padL(String(dfm + dfr), 6) + G11(tss / (dfm + dfr)), 'Root MSE      =' + padL(g(Math.sqrt(s2), 7).trim(), 8)]
    ];
    hdr.forEach(function (h) { self.print(padR(h[0], 55) + h[1]); });
    this.print('');
    // coefficient table + rho row
    this.print(rep('-', 78));
    this.print(padL(abbrev(dep.key, 12), 12) + ' |      Coef.   Std. Err.      t    P>|t|     [95% Conf. Interval]');
    this.print('-------------+----------------------------------------------------------------');
    var q = N.invttail(dfr, 0.025);
    bnames.forEach(function (nm, k) {
      var b = e.b.v[k], se = Math.sqrt(V[k][k]), t = b / se;
      self.print(padL(abbrev(nm, 12), 12) + ' |  ' + g(b, 9) + '  ' + g(se, 9) + ' ' + fmtF(t, 8, 2) + '   ' + fmtF(2 * N.ttail(dfr, Math.abs(t)), 5, 3) + '    ' + g(b - q * se, 9) + '   ' + g(b + q * se, 9));
    });
    this.print('-------------+----------------------------------------------------------------');
    this.print('         rho |  ' + g(rho, 9));
    this.print(rep('-', 78));
    this.print('Durbin-Watson statistic (original)    ' + fmtF(dw(u0), 8, 6).trim());
    var ures = Y.map(function (yy, i) { var s = 0; X.forEach(function (c, k) { s += c[i] * (fit.f.keep.indexOf(k) >= 0 ? fit.f.b[fit.f.keep.indexOf(k)] : 0); }); return yy - s; });
    var etrans = []; for (var i2 = 0; i2 < n; i2++) etrans.push(i2 === 0 ? (corc ? null : Math.sqrt(1 - rho * rho) * ures[0]) : ures[i2] - rho * ures[i2 - 1]);
    this.print('Durbin-Watson statistic (transformed) ' + fmtF(dw(etrans.filter(function (x) { return x !== null; })), 8, 6).trim());
  });

  /* ================================================================== */
  /* Graphs: commands build a description; stsim-graph.js draws it       */
  /* ================================================================== */
  P.graphOut = function (spec) { this._graph = spec; };
  function varLabel(v, t) { return (t && t.ops && t.ops.length) ? t.key : (v.label || v.name); }
  P.histData = function (vals, o) {
    var xs = vals.slice().sort(function (a, b) { return a - b; }), n = xs.length;
    if (!n) err('no observations', 2000);
    var mn = xs[0], mx = xs[n - 1], start = o.start !== undefined ? +o.start : mn, bins, w;
    if (o.width !== undefined) { w = +o.width; bins = Math.max(1, Math.ceil((mx - start) / w - 1e-9)); if (start + bins * w < mx) bins++; }
    else {
      if (o.bin !== undefined) { bins = parseInt(o.bin, 10); if (!(bins > 0)) err('bin() invalid -- invalid number, outside of allowed range', 125); }
      else bins = Math.max(1, Math.floor(Math.min(Math.sqrt(n), 10 * Math.log(n) / Math.LN10)));
      w = (mx - start) / bins;
    }
    var counts = numArr(bins, 0);
    xs.forEach(function (x) { var k = Math.floor((x - start) / w); if (k >= bins) k = bins - 1; if (k < 0) k = 0; counts[k]++; });
    return { start: start, width: w, bins: bins, counts: counts, n: n, mean: moments(xs).mean, sd: moments(xs).sd, min: mn, max: mx };
  };
  defcmd('histogram', 4, function (rest) {
    var sp = splitSyntax(rest);
    var opts = parseOptions(sp.opts);
    var self = this, terms = this.varlist(sp.main, { required: true, single: true, ts: true });
    var v = this.getVar(terms[0].name);
    if (isStrType(v.type)) err('varlist:  ' + v.name + ':  string variable not allowed', 109);
    var gopt = graphOpts(opts);
    var o = matchOptions(gopt.rest, 'BIN(string) Width(string) START(string) Density FRACtion FREQuency Percent DIscrete NORMal KDENsity ADDLabels HORizontal GAP(integer) Fcolor(string) LColor(string) ADDLABOPts(string) NORMOPts(string) KDENOPts(string)');
    var vals = this.termValues(terms[0]), msk = this.mask(sp.ifexp, sp.inr), xs = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(vals[i])) xs.push(vals[i]);
    var H = this.histData(xs, o);
    this.print('(bin=' + H.bins + ', start=' + N.fmtDisplay(H.start) + ', width=' + N.fmtDisplay(H.width) + ')');
    var scale = o.frequency ? 'freq' : (o.fraction ? 'frac' : (o.percent ? 'pct' : 'dens'));
    var badOpt = gopt.bad;
    this.graphOut({ kind: 'hist', H: H, scale: scale, normal: !!o.normal, kdensity: !!o.kdensity, addlabels: !!o.addlabels, xtitle: varLabel(v, terms[0]), xfmt: v.fmt, title: gopt.title, ytitleOpt: gopt.ytitle, xtitleOpt: gopt.xtitle, xs: xs });
    if (badOpt) err('option ' + badOpt + ' not allowed', 198);
  });
  /* split generic graph options (title etc.) from the command's own */
  function graphOpts(list) {
    var out = { rest: [], bad: null };
    list.forEach(function (o) {
      var n = o.name.toLowerCase();
      if (n === 'title' || n === 'ti') out.title = unquote(o.arg || '');
      else if (n === 'subtitle') out.subtitle = unquote(o.arg || '');
      else if (n === 'xtitle' || n === 'xti') out.xtitle = unquote(o.arg || '');
      else if (n === 'ytitle' || n === 'yti') out.ytitle = unquote(o.arg || '');
      else if (n === 'yline') out.yline = (o.arg || '').trim().split(/\s+/).map(Number);
      else if (n === 'xline') out.xline = (o.arg || '').trim().split(/\s+/).map(Number);
      else if (n === 'legend' || n === 'leg') out.legend = o.arg;
      else if (n === 'text' || n === 'te') out.texts = (out.texts || []).concat(textOpt(o.arg || ''));
      else if (n === 'name' || n === 'scheme' || n === 'graphregion' || n === 'plotregion' || n === 'xlabel' || n === 'ylabel' || n === 'xscale' || n === 'yscale' || n === 'note' || n === 'caption' || n === 'nodraw' || n === 'saving') {}
      else if (n === 'bins') { out.bad = 'bins()'; }
      else out.rest.push(o);
    });
    return out;
  }
  /* text(y x "label" [y x "label" ...]) */
  function textOpt(a) {
    var re = /(-?[\d.]+)\s+(-?[\d.]+)\s+"([^"]*)"/g, m, out = [];
    while ((m = re.exec(a))) out.push({ y: +m[1], x: +m[2], s: m[3] });
    return out;
  }
  /* Stata colour names (colorstyle) used in common course material, or "R G B" */
  var COLORS = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', purple: '#800080', navy: '#1a476f',
    maroon: '#90353b', forest_green: '#55752f', orange: '#e37e00', gray: '#808080', grey: '#808080', yellow: '#ffff00', cranberry: '#c10534' };
  function colorOf(a) {
    a = unquote(String(a || '').trim()).toLowerCase();
    var m = /^(\d+)\s+(\d+)\s+(\d+)$/.exec(a);
    if (m) return 'rgb(' + m[1] + ',' + m[2] + ',' + m[3] + ')';
    return COLORS[a] || null;
  }
  P.twowayPlots = function (s, msk0) {
    // split into plots: (..) (..) or a || b
    var self = this, plots = [], t = s.trim();
    if (/^\(/.test(t)) {
      var depth = 0, start = -1, q = false;
      for (var i = 0; i < t.length; i++) {
        var c = t.charAt(i);
        if (c === '"') q = !q; if (q) continue;
        if (c === '(') { if (depth === 0) start = i + 1; depth++; }
        else if (c === ')') { depth--; if (depth === 0) plots.push(t.slice(start, i)); }
        else if (depth === 0 && !/\s/.test(c)) err('invalid syntax', 198);
      }
      if (depth !== 0) err('parentheses do not balance', 198);
    } else plots = t.split('||');
    return plots.map(function (p) { return p.trim(); }).filter(Boolean);
  };
  var PLOTTYPES = { scatter: 2, sc: 2, line: 4, connected: 3, lfit: 4, qfit: 4, function: 4, area: 4, bar: 3, spike: 4, tsline: 3, lfitci: 5, kdensity: 4 };
  function plotType(w) { if (w === 'sc') return 'scatter'; for (var k in PLOTTYPES) if (w.length >= PLOTTYPES[k] && k.indexOf(w) === 0) return k; return null; }
  P.buildPlot = function (p, gl) {
    var self = this, m = /^(\w+)\s*(.*)$/.exec(p);
    if (!m) err('invalid syntax', 198);
    if (m[1] === 'pcarrowi' || m[1] === 'pcarrowi') {
      /* #y1 #x1 #y2 #x2 [(#clockpos)] ["text for label"] …; a label sits at the tail (headlabel: at the head) */
      var sa = splitSyntax(m[2]), acol = null, head = false, toks = [], tre = /\s*(?:\(\s*(\d+)\s*\)|"([^"]*)"|([^\s()"]+))/g, tm;
      parseOptions(sa.opts).forEach(function (x) { if (/^(lc|lcolor|color|mc|mcolor)$/i.test(x.name)) acol = colorOf(x.arg); else if (/^headl(a(b(el?)?)?)?$/i.test(x.name)) head = true; });
      var mainTxt = sa.main.trim();
      while ((tm = tre.exec(mainTxt)) && tm[0].trim()) toks.push(tm[1] !== undefined ? { pos: +tm[1] } : tm[2] !== undefined ? { lab: tm[2] } : { num: Number(tm[3]) });
      var ar = [], nb = [];
      toks.forEach(function (t) {
        if (t.num !== undefined) { if (isNaN(t.num)) err('invalid syntax', 198); nb.push(t.num); if (nb.length === 4) { ar.push({ type: 'pcarrow', y: [nb[0], nb[2]], x: [nb[1], nb[3]], label: '', color: acol, nolegend: true, head: head }); nb = []; } }
        else { if (nb.length || !ar.length) err('invalid syntax', 198); var a0 = ar[ar.length - 1]; if (t.pos !== undefined) a0.mlabpos = t.pos; else a0.mlabel = t.lab; }
      });
      if (!ar.length || nb.length) err('invalid syntax', 198);
      return ar;
    }
    var type = plotType(m[1]);
    if (!type) err('plottype ' + m[1] + ' not found', 198);
    var body = m[2];
    if (type === 'function') {
      var spf = splitSyntax(body), o = parseOptions(spf.opts), range = [0, 1], npts = 300;
      o.forEach(function (x) { var n = x.name.toLowerCase(); if (/^r(a(n(ge?)?)?)?$/.test(n)) { var r = x.arg.trim().split(/[\s,]+/); range = [self.evalScalar(r[0]), self.evalScalar(r[1])]; } else if (n === 'n') npts = +x.arg; });
      var fm = /^(?:(\w+)\s*=\s*)?(.+)$/.exec(spf.main), expr = fm[2], yname = fm[1] || 'y';
      var tmp = new S.Session({ data: {} }), xsF = [];
      for (var k = 0; k < npts; k++) xsF.push(range[0] + (range[1] - range[0]) * k / (npts - 1));
      tmp.ds = { vars: [{ name: 'x', type: 'double', fmt: '%10.0g', label: '', v: xsF }], N: npts, sortedby: [], ts: null };
      tmp.e = self.e; tmp.r = self.r;
      var f = tmp.compile(expr), ysF = xsF.map(function (x, i) { var v = f(i); return isMiss(v) ? null : v; });
      return { type: 'line', x: xsF, y: ysF, label: yname, ytitle: yname, xtitle: 'x', fn: true };
    }
    var sp = splitSyntax(body), terms = this.varlist(sp.main, { required: true, ts: true, numeric: true });
    var msk = this.mask(sp.ifexp, sp.inr), po = parseOptions(sp.opts), pcol = null;
    po.forEach(function (x) { if (/^(lc|lco|lcol|lcolor|mc|mco|mcol|mcolor|col|colo|color)$/i.test(x.name)) pcol = colorOf(x.arg); });
    if (type === 'tsline') { if (!this.ds.ts) err('time variable not set, use -tsset varname ...-', 111); terms.push({ name: this.ds.ts.tvar, ops: [], key: this.ds.ts.tvar }); type = 'line'; }
    if (terms.length < 2) err('too few variables specified', 102);
    var xt = terms[terms.length - 1], yts = terms.slice(0, -1);
    var xv = this.termValues(xt), xvar = this.getVar(xt.name);
    var res = [];
    yts.forEach(function (yt) {
      var yv = self.termValues(yt), yvar = self.getVar(yt.name), pts = [];
      for (var i = 0; i < self.ds.N; i++) if (msk[i] && !isMiss(xv[i]) && !isMiss(yv[i])) pts.push([xv[i], yv[i]]);
      if (type === 'lfit' || type === 'qfit') {
        var xx = pts.map(function (q) { return q[0]; }), yy = pts.map(function (q) { return q[1]; });
        var cols = [xx.slice()]; if (type === 'qfit') cols.push(xx.map(function (x) { return x * x; }));
        cols.push(numArr(xx.length, 1));
        var fit = N.ols(cols, yy), lo = Math.min.apply(null, xx), hi = Math.max.apply(null, xx), X2 = [], Y2 = [];
        var np = type === 'lfit' ? 2 : 100;
        for (var k = 0; k < np; k++) { var x = lo + (hi - lo) * k / (np - 1); X2.push(x); Y2.push(fit.b[0] * x + (type === 'qfit' ? fit.b[1] * x * x + fit.b[2] : fit.b[1])); }
        res.push({ type: 'line', x: X2, y: Y2, label: 'Fitted values', ytitle: 'Fitted values', xtitle: varLabel(xvar, xt), xfmt: xvar.fmt, fit: true, color: pcol });
        return;
      }
      if (type === 'line' || type === 'connected') pts.sort(function (a, b) { return a[0] - b[0]; });
      res.push({ type: type === 'scatter' ? 'scatter' : (type === 'connected' ? 'connected' : 'line'), x: pts.map(function (q) { return q[0]; }), y: pts.map(function (q) { return q[1]; }),
        label: varLabel(yvar, yt), ytitle: varLabel(yvar, yt), xtitle: varLabel(xvar, xt), xfmt: xvar.fmt, yfmt: yvar.fmt, color: pcol });
    });
    return res;
  };
  P.twoway = function (body, opts) {
    var self = this, sp = { main: body, opts: '' };
    // global options after the last top-level comma outside parentheses
    var depth = 0, q = false, cut = -1;
    for (var i = 0; i < body.length; i++) { var c = body.charAt(i); if (c === '"') q = !q; if (q) continue; if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && depth === 0) cut = i; }
    var main = body, gopts = '';
    if (cut >= 0 && /^\s*\(/.test(body)) { main = body.slice(0, cut); gopts = body.slice(cut + 1); }
    if (!/^\s*\(/.test(body) && body.indexOf('||') < 0) { main = body; gopts = ''; }
    if (balanced(main) !== 0) err('parentheses do not balance', 198);
    var plots = this.twowayPlots(main), all = [];
    plots.forEach(function (p) { all = all.concat(self.buildPlot(p)); });
    var go = graphOpts(parseOptions(gopts));
    var spec = { kind: 'twoway', plots: all, title: go.title, xtitleOpt: go.xtitle, ytitleOpt: go.ytitle, yline: go.yline, xline: go.xline, legend: go.legend, texts: go.texts };
    this.graphOut(spec);
  };
  function balanced(s) { var d = 0, q = false; for (var i = 0; i < s.length; i++) { var c = s.charAt(i); if (c === '"') q = !q; if (q) continue; if (c === '(') d++; else if (c === ')') d--; } return d; }
  defcmd('twoway', 2, function (rest) { this.twoway(rest.trim()); });
  defcmd('scatter', 2, function (rest) { this.simplePlot('scatter', rest); });
  defcmd('line', 4, function (rest) { this.simplePlot('line', rest); });
  defcmd('connected', 4, function (rest) { this.simplePlot('connected', rest); });
  defcmd('tsline', 6, function (rest) { this.simplePlot('tsline', rest); });
  P.simplePlot = function (type, rest) {
    var sp = splitSyntax(rest), go = graphOpts(parseOptions(sp.opts));
    var body = type + ' ' + sp.main + (sp.ifexp ? ' if ' + sp.ifexp : '') + (sp.inr ? ' in ' + sp.inr : '');
    var plots = this.buildPlot(body);
    if (go.rest.length) { var pc = null; go.rest.forEach(function (x) { if (/^(lc|lco|lcol|lcolor|mc|mco|mcol|mcolor|col|colo|color)$/i.test(x.name)) pc = colorOf(x.arg); }); if (pc) plots.forEach(function (p) { p.color = pc; }); }
    this.graphOut({ kind: 'twoway', plots: plots, title: go.title, xtitleOpt: go.xtitle, ytitleOpt: go.ytitle, yline: go.yline, xline: go.xline, texts: go.texts });
  };
  defcmd('graph', 2, function (rest) {
    var m = /^(\w+)\s*(.*)$/.exec(rest.trim());
    if (!m) err('invalid syntax', 198);
    var sub = m[1], body = m[2];
    if (sub === 'twoway' || sub === 'tw') return this.twoway(body);
    if (sub === 'box' || sub === 'hbox') return this.graphBox(body, sub === 'hbox');
    if (/^exp(o(rt?)?)?$/.test(sub) || sub === 'export') return this.graphExport(body);
    if (sub === 'display' || sub === 'drop' || sub === 'close' || sub === 'save' || sub === 'use' || sub === 'combine' || sub === 'bar' || sub === 'pie' || sub === 'matrix') { this.print('(the simulator does not have graph ' + sub + ')', 'note'); return; }
    if (sub === 'query' || sub === 'set') return;
    err(sub + ' is not a twoway plot type', 198);
  });
  P.graphExport = function (body) {
    var sp = splitSyntax(body), f = unquote(sp.main), o = parseOptions(sp.opts), rep2 = o.some(function (x) { return /^replace$/i.test(x.name); });
    if (!this.graph) err('no graphs in memory', 198);
    if (this.files[f] && !rep2) err('file ' + f + ' already exists', 602);
    if (!this.files[f]) this.print('(note: file ' + f + ' not found)');
    this.files[f] = true;
    var ext = (/\.(\w+)$/.exec(f) || [0, 'gph'])[1].toUpperCase();
    this.print('(file ' + f + ' written in ' + (ext === 'PNG' ? 'PNG' : ext) + ' format)');
  };
  P.graphBox = function (body, horizontal) {
    var sp = splitSyntax(body);
    if (!sp.main) err('graph specification required', 198);
    var self = this, terms = this.varlist(sp.main, { required: true });
    terms.forEach(function (t) { var v = self.getVar(t.name); if (isStrType(v.type)) err('varlist:  ' + v.name + ':  string variable not allowed', 109); });
    var go = graphOpts(parseOptions(sp.opts)), over = null;
    go.rest.forEach(function (o) { if (/^over$/i.test(o.name)) over = o.arg; });
    var msk = this.mask(sp.ifexp, sp.inr), boxes = [];
    var ov = over ? this.getVar(this.resolveVar(over.trim().split(/[\s,]/)[0])) : null;
    var groups = [null];
    if (ov) { var rr = []; for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(ov.v[i])) rr.push(i); groups = levels(ov.v, rr, isStrType(ov.type)); }
    groups.forEach(function (gv) {
      terms.forEach(function (t, k) {
        var vals = self.termValues(t), xs = [];
        for (var i = 0; i < self.ds.N; i++) if (msk[i] && !isMiss(vals[i]) && (gv === null || same(ov.v[i], gv))) xs.push(vals[i]);
        if (!xs.length) return;
        xs.sort(function (a, b) { return a - b; });
        var q1 = pctile(xs, 25), med = pctile(xs, 50), q3 = pctile(xs, 75), iqr = q3 - q1;
        var lo = xs.filter(function (x) { return x >= q1 - 1.5 * iqr; })[0], hi = xs.filter(function (x) { return x <= q3 + 1.5 * iqr; }).pop();
        boxes.push({ var: t.key, label: self.getVar(t.name).label || t.key, k: k, group: gv === null ? null : tabValue(ov, gv), q1: q1, med: med, q3: q3, lo: lo, hi: hi, out: xs.filter(function (x) { return x < lo || x > hi; }) });
      });
    });
    this.graphOut({ kind: 'box', boxes: boxes, nvars: terms.length, horizontal: horizontal, title: go.title, ytitle: terms.length === 1 ? (this.getVar(terms[0].name).label || terms[0].key) : null, over: ov ? ov.name : null });
  };
  defcmd('rvfplot', 4, function (rest) {
    if (!this.e || this.e.cmd !== 'regress') err('last estimates not found', 301);
    var sp = splitSyntax(rest), go = graphOpts(parseOptions(sp.opts)), e = this.e;
    this.graphOut({ kind: 'twoway', plots: [{ type: 'scatter', x: e.fit.slice(), y: e.res.slice(), label: 'Residuals', ytitle: 'Residuals', xtitle: 'Fitted values' }], yline: go.yline, xline: go.xline, title: go.title });
  });
  defcmd('kdensity', 5, function (rest) {
    var sp = splitSyntax(rest), go = graphOpts(parseOptions(sp.opts)), o = matchOptions(go.rest, 'NORMal BWidth(real) Kernel(string) N(integer) GENerate(string) NOGraph');
    var t = this.varlist(sp.main, { required: true, single: true, ts: true, numeric: true })[0], v = this.termValues(t), msk = this.mask(sp.ifexp, sp.inr), xs = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(v[i])) xs.push(v[i]);
    var K = kdens(xs, o.bwidth ? +o.bwidth : null, o.n ? +o.n : 50);
    var plots = [{ type: 'line', x: K.x, y: K.y, label: 'Kernel density estimate', ytitle: 'Density', xtitle: this.getVar(t.name).label || t.key }];
    if (o.normal) { var st = moments(xs); plots.push({ type: 'line', x: K.x, y: K.x.map(function (x) { return N.normalden(x, st.mean, st.sd); }), label: 'Normal density', ytitle: 'Density' }); }
    this.graphOut({ kind: 'twoway', plots: plots, title: go.title || 'Kernel density estimate', note: 'kernel = epanechnikov, bandwidth = ' + N.fmtF(K.bw, 6, 4).trim(), ytitleOpt: 'Density' });
  });
  function kdens(xs, bw, n) {
    var st = moments(xs), s = xs.slice().sort(function (a, b) { return a - b; }), iqr = pctile(s, 75) - pctile(s, 25);
    var m = Math.min(st.sd, iqr / 1.349); if (!(m > 0)) m = st.sd;
    var h = bw || 0.9 * m * Math.pow(xs.length, -0.2), lo = st.min, hi = st.max, X = [], Y = [];
    for (var i = 0; i < n; i++) {
      var x = lo + (hi - lo) * i / (n - 1), s2 = 0;
      xs.forEach(function (xi) { var u = (x - xi) / h; if (Math.abs(u) < Math.sqrt(5)) s2 += 0.75 * (1 - u * u / 5) / Math.sqrt(5); });
      X.push(x); Y.push(s2 / (xs.length * h));
    }
    return { x: X, y: Y, bw: h };
  }
  defcmd('qnorm', 5, function (rest) {
    var sp = splitSyntax(rest), go = graphOpts(parseOptions(sp.opts));
    var t = this.varlist(sp.main, { required: true, single: true, numeric: true })[0], v = this.termValues(t), msk = this.mask(sp.ifexp, sp.inr), xs = [];
    for (var i = 0; i < this.ds.N; i++) if (msk[i] && !isMiss(v[i])) xs.push(v[i]);
    xs.sort(function (a, b) { return a - b; });
    var st = moments(xs), n = xs.length, inv = xs.map(function (x, k) { return st.mean + st.sd * N.invnormal((k + 1) / (n + 1)); });
    this.graphOut({ kind: 'twoway', plots: [{ type: 'scatter', x: inv, y: xs, label: this.getVar(t.name).label || t.key, ytitle: this.getVar(t.name).label || t.key, xtitle: 'Inverse Normal' },
      { type: 'line', x: [inv[0], inv[n - 1]], y: [inv[0], inv[n - 1]], label: '', diag: true }], title: go.title, legendOff: true });
  });

  return {};
});
}).call(NS, undefined, NS);
/* ---- src/graph.js ---- */
(function (module, self) {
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
}).call(NS, undefined, NS);
/* ---- src/exercise.js ---- */
(function (module, self) {
/* STSIM exercises: one assignment (zadanie) = one session, its tasks are steps
   sharing the state (data, new variables, the last estimation), like one do-file.

   Exercise JSON (script.st-data in a book):
   {
     "id": "B3-st2",                          exercise id (= the st-ex element's id)
     "title": "Zadanie 2 · Spotreba paliva automobilov",
     "files": ["apartments_demo.xlsx"],             workbooks the session offers (must be embedded in stsim-data.js)
     "start": [],                             commands run silently before step 1 (normally none: a session starts empty)
     "steps": [{
       "id": "2a",                            unique within the exercise; shown as "Task 2a"
       "anchor": "B3-u8",                     optional: the book's task id this step answers (id of the static step; a link #B3-u8 opens the step)
       "task": "…",                           the assignment word for word (HTML: <b>, <i>, <code>, <sub>, <sup>)
       "cmds": ["regress consumption weight"],  model commands (may be empty: a step that only asks to read an output)
       "menu": [ { "path": ["Statistics", "Linear models and related", "Linear regression"],
                   "fields": [["Dependent variable", "consumption"], ["Independent variables", "weight"]],
                   "tab": "Model", "note": "…" } | null ],    one per model command; null = no menu way
       "explain": ["what the command does (HTML)"],            one per model command
       "hints": ["…", "…", "…"],              optional; default: menu → structure → the whole command
       "check": [ {"type": "data"|"vars"|"e"|"tsset"|"display"|"graph"|"output", …} ],  optional; default derived from cmds
       "out": [". regress …", "", "      Source | …"],          the expected Results text (echo and output) of the model commands,
                                                               from real Stata 13 (outFrom "stata") or STSIM (outFrom "stsim")
       "outFrom": "stata",
       "questions": [ {"q": "…", "type": "choice", "opts": ["…", "…"], "correct": 1, "why": "…"}
                    | {"q": "…", "type": "num", "value": 3.39, "tol": 0.01, "unit": "l/100 km", "why": "…"} ],
       "interp": "<p>model interpretation …</p>",
       "wrong": ["typical wrong interpretation – and why it is wrong"]
     }]
   }
   API (no DOM): validateExercise(ex) → [errors]; verifyModel(ex) → [errors]; modelSession(ex, k) → Session after the model
   solution of steps 0..k-1; checkStep(ex, k, session, log) → {ok, msgs}; stepChecks(step); hintsFor(step);
   stateFor(ex, k, session) → {ready, at} (is the session in the state before step k, else after which step); explainError(result, session, ex)
   → Slovak HTML explaining a Stata error (or null). */
(function (root) {
  'use strict';
  var S = root.STSIM, N = S.num;

  function cmdWord(line) {
    var t = String(line).trim().replace(/^(qui|quietly|noi|noisily|cap|capture)\s+/, '');
    var w = /^[A-Za-z_][A-Za-z0-9_]*/.exec(t);
    if (!w) return '';
    var c = S.findCmd(w[0]);
    return c ? c.name : w[0];
  }
  var GRAPH = ['twoway', 'scatter', 'line', 'connected', 'histogram', 'graph', 'tsline', 'rvfplot', 'kdensity', 'qnorm'];
  function checkFor(cmd) {
    var w = cmdWord(cmd), m;
    if (w === 'import' || w === 'use' || w === 'sysuse' || w === 'webuse') return { type: 'data', cmd: cmd };
    if (w === 'generate' || w === 'replace' || w === 'egen' || w === 'predict') {
      m = /^\s*\S+\s+(?:(?:byte|int|long|float|double|str\d+)\s+)?([A-Za-z_][A-Za-z0-9_]*)/.exec(cmd.replace(/^\s*(gen|ge|g|generate|egen|replace|predict)\b/, '$1'));
      return { type: 'vars', vars: m ? [m[1]] : [], cmd: cmd };
    }
    if (w === 'drop' || w === 'keep' || w === 'sort' || w === 'gsort' || w === 'rename' || w === 'order' || w === 'format' || w === 'label') return { type: 'data', cmd: cmd };
    if (w === 'tsset') return { type: 'tsset', cmd: cmd };
    if (w === 'regress' || w === 'newey' || w === 'prais' || w === 'mean') return { type: 'e', cmd: cmd };
    if (w === 'display') return { type: 'display', cmd: cmd };
    if (GRAPH.indexOf(w) >= 0 && !/^\s*graph\s+export/.test(cmd)) return { type: 'graph', cmd: cmd };
    return { type: 'output', cmd: cmd };
  }
  function stepChecks(step) {
    if (step.check) return step.check;
    return (step.cmds || []).map(checkFor);
  }

  function newSession(ex) {
    var s = new S.Session();
    s.exFiles = (ex.files || []).slice();
    return s;
  }
  /* the model session after steps 0..k-1 (k = 0: the start state) */
  function modelSession(ex, k) {
    var s = newSession(ex);
    (ex.start || []).forEach(function (c) { s.run(c); });
    for (var i = 0; i < k && i < ex.steps.length; i++) (ex.steps[i].cmds || []).forEach(function (c) { s.run(c); });
    s.out = [];
    return s;
  }
  function resultLines(r) { return r.echo.concat(r.out.map(function (o) { return o.s; })); }

  /* ------------------------------------------------------------------ comparisons */
  function same(a, b) {
    if (typeof a === 'string' || typeof b === 'string') return a === b;
    var am = a === null || a === undefined || isNaN(a), bm = b === null || b === undefined || isNaN(b);
    if (am || bm) return am && bm;
    return Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  }
  function sameArr(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (!same(a[i], b[i])) return false;
    return true;
  }
  function varOf(s, name) { return s.ds.vars.filter(function (v) { return v.name === name; })[0] || null; }
  function sheetOf(cmd) { var m = /sheet\(\s*"([^"]*)"\s*\)/.exec(cmd || ''); return m ? m[1] : null; }
  function fileOf(cmd) { var m = /"([^"]*\.xlsx?)"/.exec(cmd || '') || /using\s+"?([^",]+)/.exec(cmd || ''); return m ? m[1].split(/[\\\/]/).pop() : null; }

  function cmpData(c, M, U) {
    if (!M.ds.vars.length) return null;
    if (!U.ds.vars.length) {
      var f = fileOf(c.cmd), sh = sheetOf(c.cmd);
      return 'There are no data in memory yet' + (f ? ' – load ' + (sh ? 'the sheet “' + sh + '” of the file ' : 'the file ') + f : '') + '.';
    }
    var miss = M.ds.vars.filter(function (v) { return !varOf(U, v.name); }).map(function (v) { return v.name; });
    if (U.ds.N !== M.ds.N || miss.length > M.ds.vars.length / 2) {
      var sh2 = sheetOf(c.cmd);
      return 'Other data are in memory (' + U.ds.N + ' observations' + (U.ds.N !== M.ds.N ? ', the task works with ' + M.ds.N : '') + ')' +
        (sh2 ? ' – check the file and the sheet “' + sh2 + '”' : '') + (/firstrow/.test(c.cmd || '') ? ' and the option firstrow (the first row holds the variable names)' : '') + '.';
    }
    if (miss.length) return 'Missing variable ' + miss.join(', ') + (/firstrow/.test(c.cmd || '') && miss.length ? ' – did you load the first row as variable names (firstrow)?' : '.');
    for (var i = 0; i < M.ds.vars.length; i++) {
      var mv = M.ds.vars[i], uv = varOf(U, mv.name);
      if (!sameArr(mv.v, uv.v)) return 'The variable ' + mv.name + ' has other values than it should have after this task.';
      if (/format/.test(cmdWord(c.cmd || '')) && mv.fmt !== uv.fmt) return 'The variable ' + mv.name + ' has the format ' + uv.fmt + ', the task wants ' + mv.fmt + '.';
    }
    return null;
  }
  function cmpVars(c, M, U) {
    for (var i = 0; i < c.vars.length; i++) {
      var n = c.vars[i], mv = varOf(M, n), uv = varOf(U, n);
      if (!mv) continue;
      if (!uv) return 'The variable ' + n + ' does not exist yet' + (cmdWord(c.cmd) === 'predict' ? ' – create it with predict after estimating the model.' : '.');
      if (!sameArr(mv.v, uv.v)) {
        if (cmdWord(c.cmd) === 'predict') {
          var wantRes = /,\s*(re|res|resi|resid|residu|residua|residual|residuals)\b/.test(c.cmd);
          return 'The variable ' + n + ' exists, but its values do not match: ' + (wantRes ? 'it should hold the residuals (option resid)' : 'it should hold the fitted values (option xb)') +
            ' and predict always uses the most recently estimated model – if needed, estimate it again, drop the variable (drop ' + n + ') and create it once more.';
        }
        return 'The variable ' + n + ' exists, but its values do not match – check the expression' + (/\bif\b|\bin\b/.test(c.cmd) ? ' and the if/in condition' : '') + '.';
      }
    }
    return null;
  }
  function eVce(e) { return e ? (e.macros.vcetype || e.macros.vce || '') : ''; }
  function cmpE(c, M, U) {
    var me = M.e, ue = U.e;
    if (!me) return null;
    var what = me.macros.cmd === 'regress' ? 'regress' : me.macros.cmd;
    if (!ue) return 'No model has been estimated yet – use ' + what + '.';
    if (ue.macros.cmd !== me.macros.cmd) return 'The last estimate is ' + ue.macros.cmd + ', the task wants ' + what + '.';
    if (ue.macros.depvar !== me.macros.depvar) return 'The dependent variable should be ' + me.macros.depvar + ' (your model has ' + ue.macros.depvar + ') – in ' + what + ' the dependent variable comes first.';
    var mn = me.b.names, un = ue.b.names;
    var miss = mn.filter(function (x) { return un.indexOf(x) < 0; }), extra = un.filter(function (x) { return mn.indexOf(x) < 0; });
    if (miss.indexOf('_cons') >= 0) return 'The model should keep its constant (no option noconstant).';
    if (extra.indexOf('_cons') >= 0) return 'The task wants a model without a constant (option noconstant).';
    if (miss.length) return 'The model is missing ' + (miss.length > 1 ? 'the variables ' : 'the variable ') + miss.join(', ') + '.';
    if (extra.length) return (extra.length > 1 ? 'The variables ' + extra.join(', ') + ' do not belong in this model.' : 'The variable ' + extra[0] + ' does not belong in this model.');
    if (ue.scalars.N !== me.scalars.N) return 'The model uses ' + ue.scalars.N + ' observations, the task wants ' + me.scalars.N + ' – check the if/in condition.';
    if (eVce(ue) !== eVce(me)) return eVce(me) === 'Robust' || eVce(me) === 'robust' ? 'The task wants robust standard errors – option vce(robust).' : 'The task wants ordinary standard errors (without vce(robust)).';
    for (var i = 0; i < mn.length; i++) if (!same(me.b.v[i], ue.b.v[un.indexOf(mn[i])])) return 'The estimated coefficients do not match – check the data and the variables of the model.';
    return null;
  }
  function cmpTs(c, M, U) {
    var mt = M.ds.ts, ut = U.ds.ts;
    if (!mt) return null;
    if (!ut) return 'The data are not declared as a time series yet – command tsset.';
    if (ut.tvar !== mt.tvar) return 'The time variable should be ' + mt.tvar + ' (now it is ' + ut.tvar + ').';
    if (ut.unit !== mt.unit) return 'The frequency of the time series should be ' + mt.unit + ' (now it is ' + ut.unit + ').';
    return null;
  }
  function numsIn(line) { return (String(line).match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || []).map(function (t) { return { v: parseFloat(t), dec: (t.split('.')[1] || '').replace(/e.*$/i, '').length }; }); }
  function cmpDisplay(c, M, U, log, mres) {
    var want = [];
    mres.forEach(function (r) { r.out.forEach(function (o) { if (o.s.trim()) want.push(o.s.trim()); }); });
    if (!want.length) return null;
    var got = [];
    log.forEach(function (r) { if (r.rc === 0) r.out.forEach(function (o) { if (o.s.trim()) got.push(o.s.trim()); }); });
    for (var i = 0; i < want.length; i++) {
      if (got.indexOf(want[i]) >= 0) continue;
      var wn = numsIn(want[i]);
      var ok = wn.length && got.some(function (g) {
        return numsIn(g).some(function (x) { return wn.some(function (w) { return Math.abs(x.v - w.v) <= Math.max(0.5 * Math.pow(10, -x.dec), 1e-7 * Math.abs(w.v)) && x.dec >= 2; }); });
      });
      if (!ok) return 'The result of the task has not appeared in the Results window yet' + (/inv(t|F|chi2)tail|_b\[|e\(/.test(c.cmd) ? ' – compute it with display.' : '.');
    }
    return null;
  }
  function graphSig(g) {
    if (!g) return null;
    if (g.kind === 'twoway') return g.plots.filter(function (p) { return !p.diag; }).map(function (p) { return { type: p.type, x: p.x, y: p.y, label: p.label, color: p.color, name: p.fit ? 'lfit' : p.fn ? 'function' : p.type }; });
    if (g.kind === 'hist') return [{ type: 'hist', x: [g.H.start, g.H.width, g.H.bins], y: g.H.counts, scale: g.scale, normal: g.normal }];
    if (g.kind === 'box') return [{ type: 'box', x: g.boxes.map(function (b) { return b.group === null ? 0 : b.k; }), y: [].concat.apply([], g.boxes.map(function (b) { return [b.q1, b.med, b.q3, b.lo, b.hi]; })) }];
    return [];
  }
  function cmpGraph(c, M, U, log, mres) {
    var mg = null; mres.forEach(function (r) { if (r.graph) mg = r.graph; });
    if (!mg) return null;
    var ugs = log.filter(function (r) { return r.graph; }).map(function (r) { return r.graph; });
    if (!ugs.length) return 'No graph has been drawn yet.';
    var ms = graphSig(mg);
    /* an arrow (pcarrowi) is drawn by hand: its head has to point at the model's head within 3 % (x) and 5 % (y) of the axes' span */
    var span = function (k) { var lo = Infinity, hi = -Infinity; ms.forEach(function (p) { (p[k] || []).forEach(function (v) { if (typeof v === 'number' && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }); }); return hi > lo ? hi - lo : Math.abs(hi) || 1; };
    var sx = span('x'), sy = span('y');
    var samePlot = function (p, q) {
      if (q.type !== p.type) return false;
      if (p.type === 'pcarrow') return Math.abs(q.x[q.x.length - 1] - p.x[p.x.length - 1]) <= 0.03 * sx && Math.abs(q.y[q.y.length - 1] - p.y[p.y.length - 1]) <= 0.05 * sy;
      return sameArr(p.x, q.x) && sameArr(p.y, q.y);
    };
    var looks = function (ug) {   /* what the model asks for explicitly: colour of a line, titles, text labels */
      var us = graphSig(ug);
      for (var i = 0; i < ms.length; i++) if (ms[i].color && (ms[i].type === 'line' || ms[i].type === 'scatter')) {
        var q = us.filter(function (x) { return x.type === ms[i].type && sameArr(ms[i].x, x.x) && sameArr(ms[i].y, x.y); })[0];
        if (q && q.color !== ms[i].color) return 'The line should have another colour – set it with lcolor() inside the plot parentheses.';
      }
      var tx = function (x) { return String(x || '').trim().toLowerCase(); };
      if (mg.title && tx(ug.title) !== tx(mg.title)) return 'The graph title should be “' + mg.title + '” – option title().';
      if (mg.xtitleOpt && tx(ug.xtitleOpt) !== tx(mg.xtitleOpt)) return 'The x-axis title should be “' + mg.xtitleOpt + '” – option xtitle().';
      /* a text label: option text(), or the label of an arrow (Immediate plots › Add... › Label in the dialog) */
      var albl = function (g) { return (g.plots || []).filter(function (p) { return p.type === 'pcarrow' && p.mlabel; }).map(function (p) { return { s: p.mlabel }; }); };
      var mt = (mg.texts || []).concat(albl(mg)), ut = (ug.texts || []).concat(albl(ug));
      for (var j = 0; j < mt.length; j++) if (!ut.some(function (t) { return tx(t.s) === tx(mt[j].s); })) return 'The graph is missing the label “' + mt[j].s + '” – option text(y x "' + mt[j].s + '") or the arrow label (field Label in the arrow dialog).';
      return null;
    };
    var match = ugs.some(function (ug) {
      if (ug.kind !== mg.kind) return false;
      var us = graphSig(ug);
      if (ms.length !== us.length) return false;
      if (mg.kind === 'hist' && (ms[0].scale !== us[0].scale || !!ms[0].normal !== !!us[0].normal)) return false;
      return ms.every(function (p) { return us.some(function (q) { return samePlot(p, q); }); }) && !looks(ug);
    });
    if (match) return null;
    var last = ugs[ugs.length - 1], ls = graphSig(last);
    if (last.kind === mg.kind && ls.length === ms.length && ms.every(function (p) { return ls.some(function (q) { return samePlot(p, q); }); })) return looks(last);
    if (last.kind === mg.kind && ls.length === ms.length && ms.some(function (p) { return p.type === 'pcarrow' && !ls.some(function (q) { return samePlot(p, q); }); }))
      return 'The arrow does not point where the task wants – the arrow head is the last pair of numbers in pcarrowi (y x).';
    if (last.kind !== mg.kind) return 'The task wants another kind of graph (' + ({ twoway: 'twoway', hist: 'histogram', box: 'box plot' })[mg.kind] + ').';
    if (ls.length !== ms.length) return 'The graph should have ' + ms.length + (ms.length === 1 ? ' plot' : ' plots') + ' (now ' + ls.length + ') – ' + ms.map(function (p) { return p.name || p.type; }).join(' + ') + '.';
    if (ms[0] && ms[0].type === 'line' && mg.plots && mg.plots[0].fn) return 'The curve does not match – check the function, its degrees of freedom and range().';
    return 'The graph does not show what the task wants – check the variables (what is on the y axis and on the x axis) and the type of graph.';
  }
  function cmpOutput(c, M, U, log, mres) {
    var want = [];
    mres.forEach(function (r) { r.out.forEach(function (o) { want.push(o.s); }); });
    while (want.length && !want[0].trim()) want.shift();
    while (want.length && !want[want.length - 1].trim()) want.pop();
    if (!want.length) return null;
    var ok = log.some(function (r) {
      var g = r.out.map(function (o) { return o.s; });
      for (var i = 0; i + want.length <= g.length; i++) {
        var all = true;
        for (var j = 0; j < want.length; j++) if (g[i + j] !== want[j]) { all = false; break; }
        if (all) return true;
      }
      return false;
    });
    return ok ? null : 'The output the task wants has not appeared in the Results window yet' + (cmdWord(c.cmd) ? ' – use ' + cmdWord(c.cmd) + '.' : '.');
  }

  /* check step k: session = the student's session, log = results of the commands run since the step was opened */
  function checkStep(ex, k, session, log) {
    var step = ex.steps[k], M = modelSession(ex, k), msgs = [];
    var checks = stepChecks(step);
    var mres = [];
    (step.cmds || []).forEach(function (c) { mres.push({ cmd: c, res: M.run(c) }); });
    checks.forEach(function (c, i) {
      var own = mres.filter(function (m) { return m.cmd === c.cmd; }).map(function (m) { return m.res; });
      if (!own.length && mres[i]) own = [mres[i].res];
      var f = { data: cmpData, vars: cmpVars, e: cmpE, tsset: cmpTs, display: cmpDisplay, graph: cmpGraph, output: cmpOutput }[c.type];
      var m = f ? f(c, M, session, log || [], own) : null;
      if (m && msgs.indexOf(m) < 0) msgs.push(m);
    });
    return { ok: !msgs.length, msgs: msgs, empty: !checks.length };
  }

  /* hints: menu → structure → the whole command */
  function structure(cmd) {
    var w = cmdWord(cmd);
    var map = {
      import: 'import excel "file.xlsx", sheet("sheet") firstrow clear',
      regress: 'regress depvar indepvars',
      predict: 'predict newvar, xb   (or , resid)',
      display: 'display expression',
      generate: 'generate newvar = expression',
      replace: 'replace var = expression [if condition]',
      tsset: 'tsset timevar, frequency',
      summarize: 'summarize vars [, detail]',
      correlate: 'correlate var1 var2',
      ttest: 'ttest var == value   |   ttest var, by(group)',
      histogram: 'histogram var [, bin(#) normal]',
      format: 'format var %fmt'
    };
    if (w === 'twoway') {
      if (/function/.test(cmd)) return 'twoway function y = f(x), range(od do)';
      return 'twoway (typ_grafu y x) (typ_grafu y x)';
    }
    return map[w] || null;
  }
  function hintsFor(step) {
    if (step.hints && step.hints.length) return step.hints;
    var cmds = step.cmds || [];
    if (!cmds.length) return [];
    var h = [];
    var m = (step.menu || []).filter(function (x) { return x; });
    if (m.length) h.push('By menu: ' + m.map(function (x) { return x.db ? 'dialog db ' + x.db + ' (button db ' + x.db + ' on the toolbar)' : x.path.join(' › '); }).join(';  then ') + '.');
    var st = cmds.map(structure).filter(function (x) { return x; });
    if (st.length) h.push('Command structure: ' + st.join(';  '));
    h.push('Whole command: ' + cmds.join(';  '));
    return h;
  }

  /* ------------------------------------------------------------------ validation */
  function validateExercise(ex) {
    var e = [];
    if (!ex || typeof ex !== 'object') return ['exercise is not an object'];
    if (!ex.id || typeof ex.id !== 'string') e.push('id is missing');
    if (!ex.title) e.push('title is missing');
    if (!Array.isArray(ex.steps) || !ex.steps.length) { e.push('steps are missing'); return e; }
    var D = S.dataFiles ? S.dataFiles() : null;
    (ex.files || []).forEach(function (f) { if (D && D.indexOf(f.toLowerCase()) < 0) e.push('file ' + f + ' is not embedded in stsim-data.js'); });
    var ids = {};
    ex.steps.forEach(function (s, i) {
      var at = 'step ' + (s.id || i + 1);
      if (!s.id) e.push('step ' + (i + 1) + ' has no id');
      else if (ids[s.id]) e.push(at + ': duplicate id'); else ids[s.id] = 1;
      if (!s.task) e.push(at + ': task text is missing');
      if (!Array.isArray(s.cmds)) e.push(at + ': cmds must be an array');
      if (s.menu && s.cmds && s.menu.length !== s.cmds.length) e.push(at + ': menu needs one entry per command');
      (s.menu || []).forEach(function (m) { if (m && (!Array.isArray(m.path) || !m.path.length)) e.push(at + ': a menu entry has no path'); });
      if (s.explain && s.cmds && s.explain.length !== s.cmds.length) e.push(at + ': explain needs one entry per command');
      if (!s.interp || !String(s.interp).replace(/<[^>]*>/g, '').trim()) e.push(at + ': no interpretation (interp)');
      (s.questions || []).forEach(function (q, j) {
        var qa = at + ', question ' + (j + 1);
        if (!q.q) e.push(qa + ': no text');
        if (q.type === 'choice') { if (!Array.isArray(q.opts) || q.opts.length < 2) e.push(qa + ': fewer than 2 options'); else if (!(q.correct >= 0 && q.correct < q.opts.length)) e.push(qa + ': no correct answer'); }
        else if (q.type === 'num') { if (typeof q.value !== 'number' || !isFinite(q.value)) e.push(qa + ': no numeric answer'); }
        else e.push(qa + ': unknown type ' + q.type);
      });
      if (s.cmds && s.cmds.length && !s.out) e.push(at + ': expected output (out) is missing');
    });
    return e;
  }
  /* the model commands reproduce the expected output, every check passes on the model itself */
  function verifyModel(ex) {
    var e = validateExercise(ex);
    if (e.length) return e;
    var s = newSession(ex);
    (ex.start || []).forEach(function (c) { var r = s.run(c); if (r.rc) e.push('start command "' + c + '" fails: r(' + r.rc + ')'); });
    ex.steps.forEach(function (st, k) {
      var lines = [], log = [];
      st.cmds.forEach(function (c) {
        var r = s.run(c);
        log.push(r);
        if (r.rc) e.push('step ' + st.id + ': model command "' + c + '" fails with r(' + r.rc + ')' + (r.out[0] ? ': ' + r.out[0].s : ''));
        lines = lines.concat(resultLines(r));
      });
      if (st.out) {
        var exp = st.out, n = Math.max(exp.length, lines.length);
        for (var i = 0; i < n; i++) if (exp[i] !== lines[i]) {
          e.push('step ' + st.id + ': output differs from the expected one at line ' + (i + 1) + ': expected ' + JSON.stringify(exp[i]) + ', STSIM gives ' + JSON.stringify(lines[i]));
          break;
        }
      }
      var c = checkStep(ex, k, s, log);
      if (!c.ok) e.push('step ' + st.id + ': the model solution does not pass its own check: ' + c.msgs.join(' / '));
    });
    return e;
  }

  /* ------------------------------------------------------------------ state of the session vs. the steps */
  /* does session U hold the state the model solution has before step k (data, new variables, tsset, last model)? */
  function sameState(M, U) {
    if (M.ds.N !== U.ds.N || M.ds.vars.length !== U.ds.vars.length) return false;
    for (var i = 0; i < M.ds.vars.length; i++) { var mv = M.ds.vars[i], uv = varOf(U, mv.name); if (!uv || !sameArr(mv.v, uv.v)) return false; }
    var mt = M.ds.ts, ut = U.ds.ts;
    if (!!mt !== !!ut || (mt && (mt.tvar !== ut.tvar || mt.unit !== ut.unit))) return false;
    if (M.e) { if (!U.e) return false; if (cmpE({}, M, U)) return false; }
    return true;
  }
  /* where is the student's session: {k: true if it is ready for step k, at: the last step j whose state it matches (or -1)} */
  function stateFor(ex, k, U) {
    if (sameState(modelSession(ex, k), U)) return { ready: true, at: k };
    var at = -1;
    for (var j = ex.steps.length; j >= 0; j--) { if (j === k) continue; if (sameState(modelSession(ex, j), U)) { at = j; break; } }
    return { ready: false, at: at };
  }

  /* ------------------------------------------------------------------ why did Stata say that? (Slovak, for the exercise panel) */
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function code(t) { return '<code>' + esc(t) + '</code>'; }
  function lev(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d.push([i]); }
    for (j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  /* sheets of the exercise's workbooks that have a column named nm (first row as names) */
  function sheetsWith(U, ex, nm) {
    var out = [];
    (ex && ex.files || U.exFiles || []).forEach(function (f) {
      var wb = U.findWorkbook(f); if (!wb) return;
      wb.sheets.forEach(function (sh) {
        var cols = U.sheetCols(wb, sh);
        if (cols.some(function (c) { return c.v[0] !== null && String(c.v[0]).trim() === nm; })) out.push({ file: f, sheet: sh.name });
      });
    });
    return out;
  }
  function varNames(U, max) {
    var n = U.ds.vars.map(function (v) { return v.name; });
    return n.slice(0, max || 12).join(', ') + (n.length > (max || 12) ? ', …' : '');
  }
  var COMMON = ['import', 'describe', 'browse', 'generate', 'replace', 'format', 'tsset', 'summarize', 'histogram', 'graph', 'twoway', 'scatter', 'line', 'ttest', 'correlate', 'pwcorr', 'regress', 'predict', 'display', 'estat', 'test', 'drop', 'keep', 'list', 'tabulate', 'sort', 'newey', 'prais', 'mvtest', 'sktest', 'swilk', 'tsline', 'clear', 'return', 'ereturn'];
  function explainError(r, U, ex) {
    if (!r || !r.rc || r.rc === 9999) return null;
    var msg = (r.out.filter(function (o) { return o.c === 'err'; }).map(function (o) { return o.s; }).join(' ') || '').trim();
    var cmd = String(r.cmd || '').trim(), w = cmdWord(cmd), m, out = [];
    var head = 'This is a genuine Stata error (real Stata would answer the same): ';
    if (r.rc === 111 && /^no variables defined$/.test(msg)) {
      out.push(head + 'there are no data in memory, so Stata knows no variables.');
      out.push('Load the data first – <b>File › Import › Excel spreadsheet</b> or the command ' + code('import excel "file.xlsx", sheet("sheet") firstrow') + '. Only then can you work with variables.');
    } else if (r.rc === 111 && (m = /^variable (\S+) not found$/.exec(msg))) {
      var nm = m[1];
      if (!U.ds.vars.length) {
        out.push(head + 'the variable ' + code(nm) + ' does not exist, because there are no data in memory.');
        out.push('Load the data first (File › Import › Excel spreadsheet).');
      } else {
        var lo = U.ds.vars.filter(function (v) { return v.name.toLowerCase() === nm.toLowerCase(); })[0];
        var where = sheetsWith(U, ex, nm), L = U.loaded;
        out.push(head + 'the variable ' + code(nm) + ' is not in the data now in memory' + (L ? ' (sheet “' + esc(L.sheet) + '” of the file ' + esc(L.file) + ')' : '') + '. The variables in memory are: ' + esc(varNames(U)) + '.');
        if (lo) out.push('Stata is case-sensitive – the variable is called ' + code(lo.name) + ', not ' + code(nm) + '.');
        else if (where.length) {
          var wh = where[0];
          out.push('The variable ' + code(nm) + ' is in the sheet <b>“' + esc(wh.sheet) + '”</b>' + (where.length > 1 ? ' (and others)' : '') + '. Load that sheet – the option ' + code('clear') + ' replaces the data in memory:');
          out.push(code('import excel "' + wh.file + '", sheet("' + wh.sheet + '") firstrow clear'));
        } else {
          var near = U.ds.vars.map(function (v) { return { n: v.name, d: lev(v.name.toLowerCase(), nm.toLowerCase()) }; }).sort(function (a, b) { return a.d - b.d; })[0];
          if (near && near.d <= 2) out.push('Did you mean the variable ' + code(near.n) + '? (a typo in the name)');
          else out.push('Check the variable name in the Variables window (a double-click inserts it into the command without typos).');
        }
      }
    } else if (r.rc === 301 && /last estimates not found/.test(msg) && U.lastMvtest) {
      out.push(head + code(w === 'estat' ? cmd.split(/[\s,]+/).slice(0, 2).join(' ') : (w || cmd)) + ' works with the <b>most recent estimates</b> – but ' + code('mvtest normality') + ' clears the last estimation results in Stata 13.');
      out.push('Estimate the model again (' + code('regress …') + ', ' + code('quietly') + ' in front is enough) and run the test right after it. Order in a do-file: regress → estat … → predict → mvtest.');
    } else if (r.rc === 301 && /last estimates not found/.test(msg)) {
      out.push(head + code(w === 'estat' ? cmd.split(/[\s,]+/).slice(0, 2).join(' ') : (w || cmd)) + ' works with the <b>most recent estimates</b>, and there are none yet.');
      out.push('Estimate a model first (e.g. ' + code('regress y x') + ' – Statistics › Linear models and related › Linear regression) and only then run ' + code(cmd) + '. ' + code('estat …') + ', ' + code('predict') + ' and ' + code('test') + ' always refer to the most recently estimated model.');
    } else if (r.rc === 199 && /chowtest/.test(msg)) {
      out.push(head + code('chowtest') + ' is not part of Stata – it is a user-written add-on from the SSC archive.');
      out.push('Install it once with ' + code('ssc install chowtest') + ' (real Stata needs the internet for that; then it stays installed). The same test works without the add-on: interactions with a dummy variable and ' + code('testparm') + '.');
    } else if (r.rc === 199) {
      var word = (/^unrecognized command:\s+(\S+)/.exec(msg) || [])[1] || cmd.split(/\s/)[0];
      var best = COMMON.map(function (c) { return { c: c, d: lev(word.toLowerCase(), c) }; }).sort(function (a, b) { return a.d - b.d; })[0];
      out.push(head + 'Stata does not know the command ' + code(word) + '.');
      if (best && best.d <= 2) out.push('Did you mean ' + code(best.c) + '? Commands are written in lower case and the name must be exact (abbreviations such as ' + code('reg') + ', ' + code('su') + ', ' + code('gen') + ' are known).');
      else out.push('Check the first word – it is the command name (regress, summarize, generate …), then the variables and, after a comma, the options.');
    } else if (r.rc === 198 && (m = /^option (\S+) not allowed$/.exec(msg))) {
      out.push(head + 'the command ' + code(w) + ' has no option ' + code(m[1]) + '. Options follow a comma and every command has its own – the command dialog (menu) shows which ones.');
    } else if (r.rc === 198 && /^invalid syntax$/.test(msg)) {
      out.push(head + 'the command has the wrong form. Check the comma before the options, matching parentheses and quotes (file and sheet names go in quotes: ' + code('sheet("data 2")') + ').');
    } else if (r.rc === 198 && /force after regress/.test(msg)) {
      out.push(head + 'the model was estimated with robust standard errors (' + code('vce(robust)') + '). The test assumes an ordinary estimate – Stata runs it only with the option ' + code('force') + '.');
    } else if (r.rc === 198 && /does not work after\s+regress, robust/.test(msg)) {
      out.push(head + 'the Breusch-Godfrey test (' + code('estat bgodfrey') + ') cannot run after ' + code('regress …, vce(robust)') + '. Estimate the model again without ' + code('vce(robust)') + ' or use Durbin\'s alternative test ' + code('estat durbinalt, force') + '.');
    } else if (r.rc === 498 && /hettest not appropriate after robust/.test(msg)) {
      out.push(head + 'Stata does not run the Breusch-Pagan test (' + code('estat hettest') + ') after a robust estimate. Estimate the model without ' + code('vce(robust)') + ' and repeat the test.');
    } else if (r.rc === 498 && /may not be specified with mtest/.test(msg)) {
      out.push(head + 'the option ' + code('mtest') + ' (multiple testing) works only with the default Breusch-Pagan test, not with ' + code('iid') + ' or ' + code('fstat') + '.');
    } else if (r.rc === 4) {
      out.push(head + 'there are data in memory already and a new import would replace them. Add the option ' + code('clear') + ' (' + code('import excel …, sheet("…") firstrow clear') + ') – in the menu Stata asks at OK and adds the option itself.');
    } else if (r.rc === 601) {
      out.push(head + 'the file or sheet was not found. Check the file name (the end of the path) and the sheet' + ((ex && ex.files || []).length ? ' – in this exercise: ' + ex.files.map(esc).join(', ') : '') + '. The safest way is File › Import › Excel spreadsheet › Browse...');
    } else if (r.rc === 110 && (m = /^(\S+) already defined$/.exec(msg))) {
      out.push(head + 'the variable ' + code(m[1]) + ' already exists. ' + code('generate') + ' and ' + code('predict') + ' only create new variables: choose another name, or drop the old one (' + code('drop ' + m[1]) + ') and create it again; an existing variable is changed with ' + code('replace') + '.');
    } else if (r.rc === 2000) {
      out.push(head + 'no observations are left for the computation. Check the ' + code('if') + ' condition (e.g. a date, or ' + code('==') + ' in a comparison) and whether the variables have values (are they text?).');
    } else if (r.rc === 109) {
      out.push(head + 'type mismatch – text and numbers are mixed. A text value goes in quotes, and a text variable cannot be used in a calculation.');
    } else if (r.rc === 321 && /not valid/.test(msg)) {
      out.push(head + 'this ' + code('estat') + ' test is not available after the last estimate – Postestimation tests are run after ' + code('regress') + '.');
    } else if (r.rc === 111 && /time variable not set/.test(msg)) {
      out.push(head + 'the test needs a time series, but the data are not declared as one. First ' + code('tsset timevar') + ' (Statistics › Time series › Setup and utilities › Declare dataset to be time-series data).');
    }
    return out.length ? out.join('<br>') : null;
  }
  S.stateFor = stateFor;
  S.explainError = explainError;
  S.validateExercise = validateExercise;
  S.verifyModel = verifyModel;
  S.modelSession = modelSession;
  S.checkStep = checkStep;
  S.stepChecks = stepChecks;
  S.hintsFor = hintsFor;
  S.cmdWord = cmdWord;
  S.resultLines = resultLines;
  S.dataFiles = function () {
    var out = [], D = S.data || {};
    Object.keys(D).forEach(function (k) { (D[k].aliases || [k]).forEach(function (a) { out.push(a.toLowerCase()); }); });
    return out;
  };
})(typeof self !== 'undefined' ? self : this);
}).call(NS, undefined, NS);
  var api = NS.STSIM;
  if (isNode) module.exports = api;
  else { G.STSIM = G.STSIM || {}; for (var k in api) G.STSIM[k] = api[k]; }
})(typeof self !== 'undefined' ? self : this, typeof module === 'object' && !!module.exports);
