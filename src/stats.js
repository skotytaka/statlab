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
