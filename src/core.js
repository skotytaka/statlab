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
