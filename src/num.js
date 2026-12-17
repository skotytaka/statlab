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
