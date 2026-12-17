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
