'use strict';
/* Shared helpers for writing STSIM exercises (see demo/ex_apartments.js).
   - menu builders: Stata 13 menu paths and dialog fields (as documented in the Stata 13 manuals and read in Stata 13)
   - withOutputs(ex, S, logText, startRe): fills every step's expected output (out) from a Stata 13 log, if you have one
     where the log has the command with identical output, otherwise from STSIM (outFrom 'stsim')
   - show(ex): prints every step with its output (for writing the interpretations) */
const ui = s => '<span class="st-ui">' + s + '</span>';
const b = s => '<b>' + s + '</b>';
const M = {
  IMPORT: ['File', 'Import', 'Excel spreadsheet (*.xls;*.xlsx)'],
  GEN: ['Data', 'Create or change data', 'Create new variable'],
  VARMAN: ['Data', 'Variables Manager'],
  TSSET: ['Statistics', 'Time series', 'Setup and utilities', 'Declare dataset to be time-series data'],
  TW: ['Graphics', 'Twoway graph (scatter, line, etc.)'],
  HIST: ['Graphics', 'Histogram'],
  BOX: ['Graphics', 'Box plot'],
  SUM: ['Statistics', 'Summaries, tables, and tests', 'Summary and descriptive statistics', 'Summary statistics'],
  MEAN: ['Statistics', 'Summaries, tables, and tests', 'Summary and descriptive statistics', 'Means'],
  CORR: ['Statistics', 'Summaries, tables, and tests', 'Summary and descriptive statistics', 'Correlations and covariances'],
  PWCORR: ['Statistics', 'Summaries, tables, and tests', 'Summary and descriptive statistics', 'Pairwise correlations'],
  TAB1: ['Statistics', 'Summaries, tables, and tests', 'Frequency tables', 'One-way table'],
  TABSTAT: ['Statistics', 'Summaries, tables, and tests', 'Other tables', 'Compact table of summary statistics'],
  TTEST: ['Statistics', 'Summaries, tables, and tests', 'Classical tests of hypotheses', 't test (mean-comparison test)'],
  REG: ['Statistics', 'Linear models and related', 'Linear regression'],
  PRED: ['Statistics', 'Postestimation', 'Predictions, residuals, etc.'],
  ESTAT: ['Statistics', 'Postestimation', 'Reports and statistics'],
  TSTESTS: ['Statistics', 'Time series', 'Tests', 'Time-series specification tests after regress'],
  MVTEST: ['Statistics', 'Multivariate analysis', 'MANOVA, multivariate regression, and related', 'Multivariate test of means, covariances, and normality'],
  RVF: ['Statistics', 'Linear models and related', 'Regression diagnostics', 'Residual-versus-fitted plot'],
  DROPVARS: ['Data', 'Variables Manager'],
  DOFILE: ['Window', 'Do-file Editor'],
  TESTLIN: ['Statistics', 'Postestimation', 'Tests', 'Test linear hypotheses'],
  TESTPARM: ['Statistics', 'Postestimation', 'Tests', 'Test parameters'],
  TAB2: ['Statistics', 'Summaries, tables, and tests', 'Frequency tables', 'Two-way table with measures of association'],
  DROPOBS: ['Data', 'Create or change data', 'Drop or keep observations'],
  DESC: ['Data', 'Describe data', 'Describe data in memory or in a file']
};
const menu = {
  importExcel: (file, sheet) => ({ path: M.IMPORT, fields: [['Excel file', 'the workbook (via Browse...)'], ['Worksheet', sheet], ['Import first row as variable names', true]],
    note: 'if other data are in memory, you are asked whether to discard them (' + ui('Yes') + ') and the option <code>clear</code> is added' }),
  gen: (name, exp, note) => ({ path: M.GEN, tab: 'Main', fields: [['Variable name', name], ['Contents of variable', exp]], note }),
  format: (v, f) => ({ path: M.VARMAN, fields: [], note: 'click the variable ' + b(v) + ' in the list, type ' + b(f) + ' into ' + ui('Format') + ' under ' + ui('Variable Properties') + ' and click ' + ui('Apply') + ' (the ' + ui('Properties') + ' window does the same after unlocking)', noOK: true }),
  /* display has no menu item in Stata 13: its dialog opens with "db display" (in the simulator also the toolbar button) */
  disp: expr => ({ db: 'display', path: ['db display'], fields: [['Expression', expr]], note: dispNote(expr) }),
  tsset: (v, unit) => ({ path: M.TSSET, tab: 'Main', fields: [['Time variable', v], ['Time unit and display format for the time variable', unit]] }),
  reg: (y, xs, extra) => ({ path: M.REG, tab: 'Model', fields: [['Dependent variable', y], ['Independent variables', xs]], note: extra }),
  regRobust: (y, xs) => ({ path: M.REG, tab: 'Model', fields: [['Dependent variable', y], ['Independent variables', xs]], note: 'on the tab ' + ui('SE/Robust') + ' choose ' + b('Robust') }),
  pred: (name, what) => ({ path: M.PRED, tab: 'Main', fields: [['New variable name', name], ['Produce', what]] }),
  testlin: () => ({ path: M.TESTLIN, fields: [], note: 'the simulator does not have this dialog – type the command in the Command window', noOK: true }),
  /* test (1.6.0): every specification with Create — "Coefficients are 0" (Test these coefficients) or
     "Linear expressions are equal" (Linear expression) */
  test: specs => ({ path: M.TESTLIN, tab: 'Main', fields: [], note: specs.map((sp, i) => ui('Create') + ' → ' + ui('Specification ' + (i + 1)) + ': ' + (/=/.test(sp) ? ui('Test type') + ' ' + b('Linear expressions are equal') + ', ' + ui('Linear expression') + ' ' + b(sp) : ui('Test these coefficients') + ' ' + b(sp)) + ', ' + ui('OK')).join('; ') }),
  testparm: (vars, equal) => ({ path: M.TESTPARM, tab: 'Main', fields: [['Test coefficients of these variables', vars]].concat(equal ? [['Equal to each other', true]] : []) }),
  tab2: (r, c, o, ifc) => ({ path: M.TAB2, tab: 'Main', fields: [['Row variable', r], ['Column variable', c]].concat((o || []).map(x => [{ column: 'Within-column relative frequencies', row: 'Within-row relative frequencies', cell: 'Relative frequencies', nofreq: 'Suppress frequencies' }[x], true])), note: ifc ? 'on the tab ' + ui('by/if/in') + ' type ' + b(ifc) + ' into ' + ui('If: (expression)') : undefined }),
  tabgen: (v, stub) => ({ path: M.TAB1, tab: 'Main', fields: [['Categorical variable', v]], note: 'on the tab ' + ui('Advanced') + ' type the stub ' + b(stub) + ' for the indicator variables' }),
  keepif: cond => ({ path: M.DROPOBS, tab: 'Main', fields: [['Keep observations', true], ['If: (expression)', cond]] }),
  regIf: (y, xs, cond) => ({ path: M.REG, tab: 'Model', fields: [['Dependent variable', y], ['Independent variables', xs]], note: 'on the tab ' + ui('by/if/in') + ' type ' + b(cond) + ' into ' + ui('If: (expression)') }),
  estat: (sub, note) => ({ path: M.ESTAT, fields: [['Reports and statistics', sub]], note }),
  sum: (vars, detail, ifc) => ({ path: M.SUM, tab: 'Main', fields: [['Variables', vars]].concat(detail ? [['Display additional statistics', true]] : []), note: ifc ? 'on the tab ' + ui('by/if/in') + ' type ' + b(ifc) + ' into ' + ui('If: (expression)') : undefined }),
  describe: () => ({ path: M.DESC, tab: 'Main', fields: [], note: 'leave ' + ui('Variables') + ' empty (all variables)' }),
  tab1: v => ({ path: M.TAB1, tab: 'Main', fields: [['Categorical variable', v]] }),
  hist: (v, note) => ({ path: M.HIST, tab: 'Main', fields: [['Variable', v]], note }),
  box: (vars, ifc) => ({ path: M.BOX, tab: 'Main', fields: [['Variables', vars]], note: ifc ? 'on the tab ' + ui('if/in') + ' type the condition ' + b(ifc) : undefined }),
  ttest1: (v, val, ifc) => ({ path: M.TTEST, tab: 'Main', fields: [['One-sample', true], ['Variable name', v], ['Hypothesized mean', val]], note: ifc ? 'on the tab ' + ui('by/if/in') + ' type ' + b(ifc) + ' into ' + ui('If: (expression)') : undefined }),
  ttest2: (v, by) => ({ path: M.TTEST, tab: 'Main', fields: [['Two-sample using groups', true], ['Variable name', v], ['Group variable name', by], ['Unequal variances', true]] }),
  pwcorr: (vars, sig) => ({ path: M.PWCORR, tab: 'Main', fields: [['Variables', vars]].concat(sig ? [['Print significance level for each entry', true]] : []) }),
  corr: vars => ({ path: M.CORR, tab: 'Main', fields: [['Variables', vars]] }),
  mean: (vars, over) => ({ path: M.MEAN, tab: 'Model', fields: [['Variables', vars]], note: over ? 'on the tab ' + ui('if/in/over') + ' type ' + b(over) + ' as the group' : undefined }),
  mvnorm: v => ({ path: M.MVTEST, tab: 'Model', fields: [['Test', 'Normality'], ['Variables', v]] }),
  fn: (f, r) => ({ path: M.TW, tab: 'Plots', fields: [], note: 'click ' + ui('Create...') + ', choose ' + ui('Advanced plots') + ' › ' + ui('Function') + ', type ' + b(f) + ' into ' + ui('Function') + ', ' + b(r) + ' into ' + ui('Range') + ' and click ' + ui('Accept') }),
  scatter: (y, x, ifc) => ({ path: M.TW, tab: 'Plots', fields: [], note: ui('Create...') + ' › ' + ui('Basic plots') + ' › ' + ui('Scatter') + ', ' + ui('Y variable') + ' ' + b(y) + ', ' + ui('X variable') + ' ' + b(x) + (ifc ? ', on the tab ' + ui('if/in') + ' the condition ' + b(ifc) : '') + ', ' + ui('Accept') }),
  line: (y, x, more) => ({ path: M.TW, tab: 'Plots', fields: [], note: ui('Create...') + ' › ' + ui('Basic plots') + ' › ' + ui('Line') + ', ' + ui('Y variable') + ' ' + b(y) + ', ' + ui('X variable') + ' ' + b(x) + (more ? '; ' + more : '') + ', ' + ui('Accept') }),
  fitplot: (y, x) => ({ path: M.TW, tab: 'Plots', fields: [], note: ui('Create...') + ' › ' + ui('Basic plots') + ' › ' + ui('Scatter') + ', ' + ui('Y variable') + ' ' + b(y) + ', ' + ui('X variable') + ' ' + b(x) + ', ' + ui('Accept') + '; then again ' + ui('Create...') + ' › ' + ui('Fit plots') + ' › ' + ui('Linear prediction') + ', ' + ui('Y variable') + ' ' + b(y) + ', ' + ui('X variable') + ' ' + b(x) + ', ' + ui('Accept') }),
  rvf: () => ({ path: M.RVF, tab: 'Main', fields: [] })
};
const E_DISP = 'evaluates an expression and prints the result; it has no menu item – its dialog opens with <code>db display</code>';
/* where the parts of an expression are in the Expression builder (Create... in the display dialog) */
function dispNote(expr) {
  const parts = [], seen = {};
  const add = (k, t) => { if (!seen[k]) { seen[k] = 1; parts.push(t); } };
  (expr.match(/\b(invttail|invFtail|invchi2tail|ttail|Ftail|chi2tail|tden|Fden|normal|invnormal)\(/g) || []).forEach(f => add(f, ui('Functions') + ' › ' + ui('Probability and density') + ' › ' + ui(f + ')')));
  (expr.match(/\b(sqrt|ln|exp|abs)\(/g) || []).forEach(f => add(f, ui('Functions') + ' › ' + ui('Mathematical') + ' › ' + ui(f + ')')));
  (expr.match(/_b\[[^\]]+\]/g) || []).forEach(x => add(x, ui('Coefficients') + ' › ' + ui(x)));
  (expr.match(/\be\(\w+\)/g) || []).forEach(x => add(x, ui('Estimation results') + ' › ' + ui(x)));
  return parts.length ? 'you can also build the expression by clicking: ' + ui('Create...') + ' › ' + parts.join(', ') + ' (a double-click inserts; type the numbers)' : undefined;
}
/* every display command without a menu entry gets its dialog route */
function autoRoutes(ex) {
  ex.steps.forEach(s => {
    if (!s.cmds || !s.cmds.length) return;
    s.menu = s.cmds.map((c, i) => (s.menu && s.menu[i]) || (/^(di|display)\s/.test(c) ? menu.disp(c.replace(/^(di|display)\s+/, '')) : null));
  });
  return ex;
}

/* the Stata log as blocks {cmd, out}; commands compared with paths and spaces normalised */
function logBlocks(logText) {
  const L = logText.replace(/\r/g, '').split('\n');
  const blocks = [];
  for (let i = 0; i < L.length; i++) {
    if (!/^\. /.test(L[i])) continue;
    let cmd = L[i].slice(2), j = i + 1;
    while (j < L.length && /^> /.test(L[j])) { cmd += L[j].slice(2); j++; }
    const out = [];
    while (j < L.length && !/^\. /.test(L[j]) && L[j] !== 'end of do-file' && !(/^\.\s*$/.test(L[j]))) { out.push(L[j]); j++; }
    if (out.length && out[out.length - 1] === '') out.pop();
    blocks.push({ cmd, out });
  }
  return blocks;
}
const norm = c => c.replace(/"[^"]*?([^"\/\\]+\.xlsx?)"/g, '"$1"').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
function withOutputs(ex, S, logText, startRe) {
  const blocks = logText ? logBlocks(logText) : [];
  let at = startRe ? blocks.findIndex(bk => startRe.test(bk.cmd)) : 0;
  if (at < 0) at = 0;
  const s = new S.Session();
  s.exFiles = (ex.files || []).slice();
  (ex.start || []).forEach(c => s.run(c));
  ex.steps.forEach(st => {
    let lines = [], from = 'stata';
    st.cmds.forEach(c => {
      const r = s.run(c);
      let k = -1;
      for (let q = at; q >= 0 && q < blocks.length; q++) if (norm(blocks[q].cmd) === norm(c)) { k = q; break; }
      const mine = r.out.map(o => o.s);
      if (k >= 0 && mine.length === blocks[k].out.length && mine.every((x, q) => x === blocks[k].out[q])) { lines = lines.concat(r.echo, blocks[k].out); at = k + 1; }
      else { from = 'stsim'; lines = lines.concat(S.resultLines(r)); }
    });
    if (st.cmds.length) { st.out = lines; st.outFrom = from; }
  });
  return ex;
}
function show(ex) {
  ex.steps.forEach(st => {
    console.log('\n######## ' + st.id + ' [' + (st.outFrom || '-') + ']  ' + st.task.replace(/<[^>]+>/g, '').slice(0, 100));
    if (st.out) console.log(st.out.join('\n'));
  });
}
module.exports = { M, menu, ui, b, E_DISP, withOutputs, logBlocks, show, autoRoutes };
