/* STSIM 1.6.0 — the Stata 13 window and the exercise panel (DOM). Built by build/make_ui.js from src/ui-menu.js, src/ui-dialogs.js, src/ui.js, src/ui-dock.js, src/ui-data.js, src/ui-tasks.js, src/ui-mount.js; edit the sources. */
(function () {
'use strict';
/* ---- src/ui-menu.js ---- */
/* The menu bar: only the paths that lead to something the simulator can do (a dialog, a window, a setting).
   Menu labels and paths follow the program the exercises prepare for, because students must find the same commands there. */
var MENU = [["File",[["Do..."],["Import",[["Excel spreadsheet (*.xls;*.xlsx)"]]]]],["Edit",[["Clear Results"],["Preferences",[["General Preferences..."],["Load Preference Set",[["Widescreen Layout (default)"],["Combined Layout"],["Compact Layout"],["Presentation (1024x768)"],["Presentation (1024x768) Large Font"],["Presentation (800x600)"]]]]]]],["Data",[["Describe data",[["Describe data in memory or in a file"],["List data"],["Summary statistics"]]],["Data Editor",[["Data Editor (Edit)"],["Data Editor (Browse)"]]],["Create or change data",[["Create new variable"],["Change contents of variable"],["Drop or keep observations"]]],["Variables Manager"],["Data utilities",[["Count observations satisfying condition"]]],["Sort"]]],["Graphics",[["Twoway graph (scatter, line, etc.)"],["Histogram"],["Box plot"],["Distributional graphs",[["Histogram"],["Box plot"]]],["Smoothing and densities",[["Kernel density estimation"]]],["Regression diagnostic plots",[["Residual-versus-fitted"]]],["Time-series graphs",[["Line plots"]]]]],["Statistics",[["Summaries, tables, and tests",[["Summary and descriptive statistics",[["Summary statistics"],["Means"],["Correlations and covariances"],["Pairwise correlations"]]],["Frequency tables",[["One-way table"],["Two-way table with measures of association"]]],["Other tables",[["Compact table of summary statistics"]]],["Classical tests of hypotheses",[["t test (mean-comparison test)"]]],["Distributional plots and tests",[["Skewness and kurtosis normality test"]]]]],["Linear models and related",[["Linear regression"],["Regression diagnostics",[["Specification tests, etc."],["Residual-versus-fitted plot"]]]]],["Nonparametric analysis",[["Kernel density estimation"]]],["Time series",[["Setup and utilities",[["Declare dataset to be time-series data"]]],["Prais-Winsten regression"],["Regression with Newey-West std. errors"],["Tests",[["Time-series specification tests after regress"]]],["Graphs",[["Line plots"]]]]],["Multivariate analysis",[["MANOVA, multivariate regression, and related",[["Multivariate test of means, covariances, and normality"]]]]],["Postestimation",[["Predictions, residuals, etc."],["Tests",[["Test linear hypotheses"],["Test parameters"]]],["Reports and statistics"]]]]],["User",[]],["Window",[["Command"],["Results"],["Review"],["Variables"],["Properties"],["Graph"],["Data Editor"],["Do-file Editor"],["Variables Manager"]]],["Help",[["About StatLab"]]]];
/* ---- src/ui-dialogs.js ---- */
/* StatLab dialogs: dialog boxes for the supported commands, laid out like Stata 13's so that students recognise them.
   Field labels name the command's options (functional names needed to find the same option in Stata); titles and notes
   are written for StatLab. No Stata dialog files or code are included. Fields the simulator cannot use are shown disabled. Each control: [type, key, label, extra] —
     var (one variable) · vars (varlist) · text · exp (expression + Create...) · check · radio (opts [[value,label]…])
     select (opts) · num (spinner) · group (label, items) · note · file · sheet · preview · plots (twoway plot list)
   cmd(v, need) builds the command; need(key, label) stops with "fill in" when the field is empty. */
var IFIN = ['if/in', [
  ['group', null, 'Restrict observations', [
    ['exp', 'if', 'If: (expression)'],
    ['check', 'inr', 'Use a range of observations'],
    ['num', 'from', 'From:', { def: 1, min: 1, inl: true, show: function (v) { return v.inr; } }],
    ['num', 'to', 'to:', { def: 'N', min: 1, inl: true, show: function (v) { return v.inr; } }]
  ]]
]];
var BYIFIN = ['by/if/in', [
  ['check', 'by', 'Repeat command by groups', { off: true }],
  IFIN[1][0]
]];
var WEIGHTS = ['Weights', [['note', null, 'The simulator does not support weights.']]];
function ifin(v) {
  var s = '';
  if (v['if'] && String(v['if']).trim()) s += ' if ' + String(v['if']).trim();
  if (v.inr) s += ' in ' + (v.from || 1) + '/' + (v.to === 'N' || !v.to ? 'l' : v.to);
  return s;
}
function opts(list) { list = list.filter(function (x) { return x; }); return list.length ? ', ' + list.join(' ') : ''; }
function nonEmpty(x) { return x !== undefined && x !== null && String(x).trim() !== ''; }

/* named colours of Stata 13 ([G-4] colorstyle) as the dialogs' Color lists show them */
var COLORS = [['', 'Default']].concat(['black', 'blue', 'bluishgray', 'brown', 'cranberry', 'cyan', 'dimgray', 'dkgreen', 'dknavy', 'dkorange', 'eggshell',
  'emerald', 'forest_green', 'gold', 'gray', 'green', 'khaki', 'lavender', 'lime', 'ltblue', 'ltbluishgray', 'ltkhaki', 'magenta', 'maroon', 'midblue', 'midgreen',
  'mint', 'navy', 'olive', 'olive_teal', 'orange', 'orange_red', 'pink', 'purple', 'red', 'sand', 'sandb', 'sienna', 'stone', 'teal', 'white', 'yellow', 'none']
  .map(function (c) { var t = c.replace(/_/g, ' '); return [c, t.charAt(0).toUpperCase() + t.slice(1)]; }));
/* X axis tab of the graph dialogs (dialog): Title and the buttons; "Reference lines" opens gr_xaxis_reflines */
var XAXIS = ['X axis', [
  ['text', 'xtitle', 'Title:'],
  ['btns', null, null, { list: [['Major tick/label properties'], ['Minor tick/label properties'], ['Axis line properties'], ['Axis scale properties'], ['Reference lines', 'xref', 'xreflines'], ['Advanced']] }]
]];
function childCmd(v, k) { return v[k] && v[k].cmd ? v[k].cmd : ''; }
var DLG = {
  importexcel: {
    title: 'Import Excel', builtin: true, noSubmit: true,
    tabs: [[null, [
      ['file', 'file', 'Excel file:'],
      ['sheet', 'sheet', 'Worksheet:', { half: true }],
      ['range', 'range', 'Cell range:', { half: true }],
      ['check', 'firstrow', 'Import first row as variable names', { half: true }],
      ['select', 'case', 'Variable case:', { opts: [['preserve', 'preserve'], ['lower', 'lower'], ['upper', 'upper']], def: 'preserve', half: true, dis: function (v) { return !v.firstrow; } }],
      ['check', 'allstring', 'Import all data as strings'],
      ['preview', null, 'Preview:']
    ]]],
    cmd: function (v, need, win) {
      need('file', 'Excel file');
      var full = v.sheet ? win.sheetRange(v.file, v.sheet) : '';
      return 'import excel "' + v.file + '"' + opts([nonEmpty(v.sheet) ? 'sheet("' + v.sheet + '")' : '', nonEmpty(v.range) && v.range !== full ? 'cellrange(' + v.range + ')' : '',
        v.firstrow ? 'firstrow' : '', v.firstrow && v['case'] && v['case'] !== 'preserve' ? 'case(' + v['case'] + ')' : '', v.allstring ? 'allstring' : '', win.s.ds.vars.length ? 'clear' : '']);
    }
  },
  describe: {
    title: 'describe - Describe data',
    tabs: [['Main', [
      ['group', null, 'Describe data', [['radio', 'where', null, { opts: [['mem', 'In memory'], ['file', 'File on disk']], def: 'mem', offOpts: ['file'] }]]],
      ['vars', 'vars', 'Variables: (leave empty for all variables)'],
      ['group', null, 'Options', [
        ['check', 'simple', 'Display only variable names'], ['check', 'short', 'Display only general information'],
        ['check', 'fullnames', 'Do not abbreviate variable names', { off: true }], ['check', 'numbers', 'Display variable number along with name', { off: true }]
      ]]
    ]]],
    cmd: function (v) { return 'describe' + (nonEmpty(v.vars) ? ' ' + v.vars : '') + opts([v.simple ? 'simple' : '', v.short ? 'short' : '']); }
  },
  list: {
    title: 'list - list values',
    tabs: [['Main', [
      ['vars', 'vars', 'Variables: (leave empty for all variables)'],
      ['check', 'noobs', 'Do not list observation numbers']
    ]], ['by/if/in', BYIFIN[1]], ['Options', [['check', 'clean', 'Display without lines (clean)', { off: true }]]]],
    cmd: function (v) { return 'list' + (nonEmpty(v.vars) ? ' ' + v.vars : '') + ifin(v) + opts([v.noobs ? 'noobs' : '']); }
  },
  summarize: {
    title: 'summarize - summary statistics',
    tabs: [['Main', [
      ['vars', 'vars', 'Variables: (leave empty for all variables)'],
      ['group', null, 'Options', [['radio', 'disp', null, { opts: [['std', 'Standard display'], ['detail', 'Display additional statistics'], ['meanonly', 'No display; just calculate mean']], def: 'std', offOpts: ['meanonly'] }]]]
    ]], BYIFIN, WEIGHTS],
    cmd: function (v) { return 'summarize' + (nonEmpty(v.vars) ? ' ' + v.vars : '') + ifin(v) + opts([v.disp === 'detail' ? 'detail' : '']); }
  },
  generate: {
    title: 'generate - new variable',
    tabs: [['Main', [
      ['select', 'type', 'Variable type:', { opts: [['float', 'float'], ['double', 'double'], ['byte', 'byte'], ['int', 'int'], ['long', 'long'], ['str', 'str']], def: 'float' }],
      ['text', 'name', 'Variable name:'],
      ['group', null, 'Contents of variable', [['radio', 'cont', null, { opts: [['exp', 'Specify a value or an expression'], ['miss', 'Fill with missing data']], def: 'exp' }], ['exp', 'exp', '', { aria: 'Contents of variable' }]]]
    ]], IFIN],
    cmd: function (v, need) {
      need('name', 'Variable name');
      var e = v.cont === 'miss' ? (v.type === 'str' ? '""' : '.') : (need('exp', 'Contents of variable'), v.exp);
      return 'generate ' + (v.type && v.type !== 'float' && v.type !== 'str' ? v.type + ' ' : '') + v.name + ' = ' + e + ifin(v);
    }
  },
  replace: {
    title: 'replace - change a variable',
    tabs: [['Main', [['var', 'var', 'Variable:'], ['exp', 'exp', 'New contents: (value or expression)'], ['check', 'nopromote', 'Preserve type ', { off: true }]]], IFIN],
    cmd: function (v, need) { need('var', 'Variable'); need('exp', 'New contents'); return 'replace ' + v['var'] + ' = ' + v.exp + ifin(v); }
  },
  dropvars: {
    title: 'drop - Keep or drop variables',
    tabs: [['Main', [['group', null, 'Keep or drop variables', [['radio', 'kd', null, { opts: [['keep', 'Keep variables'], ['drop', 'Drop variables']], def: 'drop' }]]], ['vars', 'vars', 'Variables:']]]],
    cmd: function (v, need) { need('vars', 'Variables'); return (v.kd === 'keep' ? 'keep ' : 'drop ') + v.vars; }
  },
  dropobs: {
    title: 'drop - drop or keep observations',
    tabs: [['Main', [['group', null, 'Drop or keep observations', [['radio', 'kd', null, { opts: [['drop', 'Drop observations'], ['keep', 'Keep observations']], def: 'drop' }]]],
      ['group', null, 'Observations to keep', [['exp', 'if', 'If: (expression)'], ['check', 'inr', 'Keep a range of observations'],
        ['num', 'from', 'From:', { def: 1, inl: true, show: function (v) { return v.inr; } }], ['num', 'to', 'to:', { def: 'N', inl: true, show: function (v) { return v.inr; } }]]]]], ['by', [['check', 'by', 'Repeat command by groups', { off: true }]]]],
    cmd: function (v, need) { var s = ifin(v); if (!s) need('if', 'If: (expression)'); return (v.kd === 'keep' ? 'keep' : 'drop') + s; }
  },
  format: {
    title: 'format - display format of variables',
    tabs: [[null, [['vars', 'vars', 'Variables:'], ['text', 'fmt', 'Format:']]]],
    cmd: function (v, need) { need('vars', 'Variables'); need('fmt', 'Format'); return 'format ' + v.vars + ' ' + v.fmt; }
  },
  sort: {
    title: 'sort - Sort data',
    tabs: [['Main', [['radio', 'how', null, { opts: [['std', 'Standard sort (ascending)'], ['adv', 'Advanced sort (mixed ascending/descending)']], def: 'std' }], ['vars', 'vars', 'Variables:']]]],
    cmd: function (v, need) { need('vars', 'Variables'); return (v.how === 'adv' ? 'gsort ' : 'sort ') + v.vars; }
  },
  count: {
    title: 'count - count observations',
    tabs: [['Main', [['exp', 'if', 'If: (expression)']]], ['by', [['check', 'by', 'Repeat command by groups', { off: true }]]]],
    cmd: function (v) { return 'count' + (nonEmpty(v['if']) ? ' if ' + v['if'] : ''); }
  },
  tsset: {
    title: 'tsset - declare a time series',
    tabs: [['Main', [
      ['var', 'tvar', 'Time variable:'],
      ['var', 'ivar', 'Panel ID variable:  (optional)', { off: true }],
      ['group', null, 'Time unit and display format for the time variable', [['radio', 'unit', null, { opts: [['', 'Use format of time variable'], ['clocktime', 'Clock'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['halfyearly', 'Half-yearly'], ['yearly', 'Yearly'], ['generic', 'Generic']], def: '', cols: 3 }]]]
    ]], ['Delta', [['note', null, 'Delta (the step of the time variable) is 1.']]]],
    cmd: function (v, need) { need('tvar', 'Time variable'); return 'tsset ' + v.tvar + opts([v.unit]); }
  },
  regress: {
    title: 'regress - Linear regression',
    tabs: [['Model', [
      ['var', 'dv', 'Dependent variable:', { half: true }], ['vars', 'iv', 'Independent variables:', { half: true }],
      ['group', null, 'Treatment of constant', [['check', 'nocons', 'Suppress constant term'], ['check', 'hascons', 'Has user-supplied constant', { off: true }], ['check', 'tsscons', 'Total SS with constant (advanced)', { off: true }]]]
    ]], ['by/if/in', BYIFIN[1]], WEIGHTS,
    ['SE/Robust', [['group', null, 'Standard error type:', [['radio', 'vce', null, { opts: [['', 'Default standard errors'], ['robust', 'Robust'], ['cluster', 'Clustered robust'], ['ols', 'Ordinary least squares (OLS)'], ['bootstrap', 'Bootstrap'], ['jackknife', 'Jackknife']], def: '', offOpts: ['cluster', 'bootstrap', 'jackknife'] }]]]]],
    ['Reporting', [['num', 'level', 'Confidence level', { def: 95, min: 10, max: 99.99 }], ['check', 'beta', 'Standardized beta coefficients']]]],
    cmd: function (v, need) {
      need('dv', 'Dependent variable');
      return 'regress ' + v.dv + (nonEmpty(v.iv) ? ' ' + v.iv : '') + ifin(v) +
        opts([v.nocons ? 'noconstant' : '', v.vce ? 'vce(' + v.vce + ')' : '', +v.level !== 95 && nonEmpty(v.level) ? 'level(' + v.level + ')' : '', v.beta ? 'beta' : '']);
    }
  },
  predict: {
    title: 'predict - predictions',
    tabs: [['Main', [
      ['text', 'name', 'New variable name:', { half: true }],
      ['select', 'type', 'New variable type:', { opts: [['float', 'float'], ['double', 'double']], def: 'float', half: true }],
      ['group', null, 'Produce:', [['radio', 'what', null, { opts: [['xb', 'Linear prediction (xb)'], ['residuals', 'Residuals (equation-level scores)'], ['rstandard', 'Standardized residuals'], ['rstudent', 'Studentized residuals'],
        ['cooksd', 'Cook\'s distance'], ['leverage', 'Leverage'], ['stdp', 'Standard error of the prediction'], ['stdf', 'Standard error of the forecast'], ['stdr', 'Standard error of the residual'],
        ['covratio', 'COVRATIO'], ['dfits', 'DFITS'], ['welsch', 'Welsch distance']], def: 'xb', offOpts: ['rstandard', 'rstudent', 'cooksd', 'leverage', 'stdf', 'stdr', 'covratio', 'dfits', 'welsch'] }]]]
    ]], IFIN],
    cmd: function (v, need) { need('name', 'New variable name'); return 'predict ' + (v.type === 'double' ? 'double ' : '') + v.name + ifin(v) + opts([v.what]); }
  },
  /* dialog: one Main tab; the list of subcommands and, below it, only the controls of the chosen one
     (Stata's script main_hide_all + sel_<subcommand>); the command is put together as in PROGRAM command */
  estat: (function () {
    function is() { var a = [].slice.call(arguments); return function (v) { return a.indexOf(v.sub || 'hettest') >= 0; }; }
    var ADJ = [['mtest', 'None'], ['mtest(bonferroni)', 'Bonferroni\'s adjustment'], ['mtest(holm)', 'Holm\'s adjustment'], ['mtest(sidak)', 'Sidak\'s adjustment']];
    var SRC = [['fit', 'Use fitted values of the regression'], ['var', 'Use the following variables:']];
    return {
      title: 'estat - statistics after regress',
      tabs: [['Main', [
        ['select', 'sub', 'Reports and statistics: (subcommand)', { list: true, rows: 5, opts: [
          ['hettest', 'Tests for heteroskedasticity (hettest)'], ['imtest', 'Information matrix test (imtest)'],
          ['ovtest', 'Ramsey regression specification-error test for omitted variables (ovtest)'], ['szroeter', 'Szroeter\'s rank test for heteroskedasticity (szroeter)'],
          ['vif', 'Variance inflation factors for the independent variables (vif)'], ['esize', 'Effect sizes (esize)'],
          ['archlm', 'Test for ARCH effects in the residuals (archlm - time series only)'], ['bgodfrey', 'Breusch-Godfrey test (bgodfrey - time series only)'],
          ['durbinalt', 'Durbin\'s alternative test (durbinalt - time series only)'], ['dwatson', 'Durbin-Watson d statistic (dwatson - time series only)'],
          ['ic', 'Information criteria (ic)'], ['summarize', 'Summarize estimation sample (summarize)'], ['vce', 'Covariance matrix estimates (vce)']], def: 'hettest' }],
        /* hettest, szroeter */
        ['select', 'htest', 'Test to compute', { opts: [['', 'Breusch-Pagan/Cook-Weisberg'], ['iid', 'N*R2 version of the score test'], ['fstat', 'F-statistic']], def: '', show: is('hettest') }],
        ['group', null, 'Tests for heteroskedasticity', [
          ['radio', 'hsrc', null, { opts: SRC, def: 'fit' }],
          ['vars', 'hvars', null, { aria: 'Use the following variables', ind: true, dis: function (v) { return v.hsrc !== 'var'; } }]
        ], { show: is('hettest', 'szroeter') }],
        ['check', 'rhs', 'Use right-hand-side variables in the test', { show: is('hettest', 'ovtest', 'szroeter') }],
        ['checkgroup', 'mt', 'Perform multiple testing', [
          ['select', 'adj', 'P-value adjustment:', { opts: ADJ, def: 'mtest', dis: function (v) { return !v.mt || v.htest === 'iid'; } }]
        ], { show: is('hettest'), dis: function (v) { return v.htest === 'iid'; } }],
        ['group', null, 'Multiple testing', [['select', 'adj', 'P-value adjustment:', { opts: ADJ, def: 'mtest' }]], { show: is('szroeter') }],
        /* imtest, vif, esize */
        ['check', 'preserve', 'Preserve and restore original data in memory during auxiliary regression', { show: is('imtest') }],
        ['check', 'white', 'Perform White\'s original heteroskedasticity test', { show: is('imtest') }],
        ['check', 'uncentered', 'Compute uncentered variance inflation factors', { show: is('vif') }],
        ['check', 'omega', 'Report omega-squared', { show: is('esize') }],
        ['num', 'level', 'Confidence level', { def: 95, show: is('esize') }],
        /* time series */
        ['check', 'lagsck', 'Specify a list of lag orders to be tested:', { show: is('archlm', 'bgodfrey', 'durbinalt') }],
        ['text', 'lags', null, { aria: 'List of lag orders to be tested', ind: true, show: is('archlm', 'bgodfrey', 'durbinalt'), dis: function (v) { return !v.lagsck; } }],
        ['check', 'nomiss0', 'Do not use Davidson and MacKinnon\'s approach', { show: is('bgodfrey', 'durbinalt') }],
        ['check', 'force', 'Allow the test to be run after regress, robust', { show: is('archlm') }],
        ['check', 'force', 'Allow the test to be run after regress, robust or newey', { show: is('durbinalt') }],
        ['group', null, 'P-value calculation', [['radio', 'pv', null, { opts: [['', 'Obtain p-values using the default distribution'], ['small', 'Obtain p-value using F or t distribution'],
          ['robust', 'Use robust/sandwich estimator and obtain p-values using the F or t distribution']], def: '', hide: function (v) { return v.sub === 'bgodfrey' ? ['robust'] : []; } }]], { show: is('bgodfrey', 'durbinalt') }],
        ['note', null, 'OK computes the Durbin-Watson d statistic', { show: is('dwatson') }],
        /* ic */
        ['check', 'nck', 'Number of observations for calculating BIC', { show: is('ic') }],
        ['num', 'n', null, { aria: 'Number of observations for calculating BIC', ind: true, def: 'eN', show: is('ic'), dis: function (v) { return !v.nck; } }],
        /* summarize (dialog) */
        ['group', null, 'Summarize', [
          ['radio', 'ssrc', null, { opts: [['all', 'Use all variables involved in the estimation'], ['spec', 'Use variables and optional equation names:']], def: 'all' }],
          ['vars', 'svars', null, { aria: 'Use variables and optional equation names:', ind: true, dis: function (v) { return v.ssrc !== 'spec'; } }]
        ], { show: is('summarize') }],
        ['check', 'equation', 'Display summary by equation', { off: true, show: is('summarize') }],
        ['check', 'labels', 'Display variable labels', { off: true, show: is('summarize') }],
        ['check', 'noheader', 'Suppress the header', { show: is('summarize') }],
        ['check', 'noweights', 'Ignore weights', { show: is('summarize') }],
        ['note', null, 'The simulator does not have estat vce.', { show: is('vce') }],
        ['note', null, 'The simulator does not have estat esize.', { show: is('esize') }]
      ]]],
      cmd: function (v, need, win) {
        var sub = v.sub || 'hettest', o = [], s = 'estat ' + sub;
        function on(list) { return list.split(' ').indexOf(sub) >= 0; }
        if (on('hettest szroeter') && v.hsrc === 'var') { need('hvars', 'Use the following variables'); s += ' ' + String(v.hvars).trim(); }
        if (sub === 'summarize' && v.ssrc === 'spec') { need('svars', 'Use variables and optional equation names'); s += ' ' + String(v.svars).trim(); }
        if (sub === 'hettest' && v.htest) o.push(v.htest);
        if (on('hettest ovtest szroeter') && v.rhs) o.push('rhs');
        if (sub === 'hettest' && v.mt && v.htest !== 'iid') o.push(v.adj || 'mtest');
        if (sub === 'szroeter' && v.adj && v.adj !== 'mtest') o.push(v.adj);
        if (sub === 'imtest') { if (v.preserve) o.push('preserve'); if (v.white) o.push('white'); }
        if (sub === 'vif' && v.uncentered) o.push('uncentered');
        if (sub === 'esize') { if (v.omega) o.push('omega'); if (nonEmpty(v.level) && +v.level !== 95) o.push('level(' + v.level + ')'); }
        if (on('archlm bgodfrey durbinalt')) {
          if (v.lagsck) { need('lags', 'List of lag orders to be tested'); o.push('lags(' + String(v.lags).trim() + ')'); }
          if (sub !== 'archlm' && v.nomiss0) o.push('nomiss0');
          if (sub === 'durbinalt' && v.pv === 'robust') o.push('robust');
          if (sub !== 'archlm' && v.pv === 'small') o.push('small');
          if (sub !== 'bgodfrey' && v.force) o.push('force');
        }
        if (sub === 'ic' && v.nck) { var n = v.n === 'eN' ? (win.s.e ? win.s.e.N : '') : v.n; need('n', 'Number of observations for calculating BIC'); o.push('n(' + n + ')'); }
        if (sub === 'summarize') { if (v.noheader) o.push('noheader'); if (v.noweights) o.push('noweights'); }
        return s + opts(o);
      }
    };
  })(),
  correlate: {
    title: 'correlate - correlation or covariance matrix',
    tabs: [['Main', [['vars', 'vars', 'Variables:  (leave empty for all)']]], ['by/if/in', BYIFIN[1]], WEIGHTS,
      ['Options', [['check', 'means', 'Display means, std. dev., min, and max with matrix', { off: true }], ['check', 'covariance', 'Display covariances']]]],
    cmd: function (v) { return 'correlate' + (nonEmpty(v.vars) ? ' ' + v.vars : '') + ifin(v) + opts([v.covariance ? 'covariance' : '']); }
  },
  pwcorr: {
    title: 'pwcorr - pairwise correlations',
    tabs: [['Main', [['vars', 'vars', 'Variables: (leave empty for all)'],
      ['check', 'obs', 'Print number of observations for each entry'], ['check', 'sig', 'Print significance level for each entry'],
      ['check', 'star', 'Significance level for displaying with a star'], ['num', 'starv', 'Significance level for displaying with a star', { def: 5, inl: true, show: function (v) { return v.star; } }]]], BYIFIN, WEIGHTS],
    cmd: function (v) { return 'pwcorr' + (nonEmpty(v.vars) ? ' ' + v.vars : '') + ifin(v) + opts([v.obs ? 'obs' : '', v.sig ? 'sig' : '', v.star ? 'star(' + (+v.starv / 100) + ')' : '']); }
  },
  ttest: {
    title: 't tests (mean-comparison tests)',
    tabs: [['Main', [
      ['group', null, 't tests', [['radio', 'kind', null, { opts: [['one', 'One-sample'], ['by', 'Two-sample using groups'], ['two', 'Two-sample using variables'], ['pair', 'Paired']], def: 'one' }]]],
      ['var', 'var', 'Variable name:', { show: function (v) { return v.kind === 'one' || v.kind === 'by'; } }],
      ['text', 'val', 'Hypothesized mean:', { show: function (v) { return v.kind === 'one'; } }],
      ['var', 'gvar', 'Group variable name:', { show: function (v) { return v.kind === 'by'; } }],
      ['var', 'v1', 'First variable:', { show: function (v) { return v.kind === 'two' || v.kind === 'pair'; } }],
      ['var', 'v2', 'Second variable:', { show: function (v) { return v.kind === 'two' || v.kind === 'pair'; } }],
      ['check', 'unequal', 'Unequal variances', { show: function (v) { return v.kind === 'by' || v.kind === 'two'; } }],
      ['check', 'welch', 'Welch\'s approximation', { show: function (v) { return v.kind === 'by' || v.kind === 'two'; } }],
      ['num', 'level', 'Confidence level', { def: 95 }]
    ]], ['by/if/in', BYIFIN[1]]],
    cmd: function (v, need) {
      var o = opts([v.unequal && (v.kind === 'by' || v.kind === 'two') ? 'unequal' : '', v.welch && (v.kind === 'by' || v.kind === 'two') ? 'welch' : '', +v.level !== 95 && nonEmpty(v.level) ? 'level(' + v.level + ')' : '']);
      if (v.kind === 'by') { need('var', 'Variable name'); need('gvar', 'Group variable name'); return 'ttest ' + v['var'] + ifin(v) + ', by(' + v.gvar + ')' + o.replace(/^,/, ''); }
      if (v.kind === 'two') { need('v1', 'First variable'); need('v2', 'Second variable'); return 'ttest ' + v.v1 + ' == ' + v.v2 + ifin(v) + ', unpaired' + o.replace(/^,/, ''); }
      if (v.kind === 'pair') { need('v1', 'First variable'); need('v2', 'Second variable'); return 'ttest ' + v.v1 + ' == ' + v.v2 + ifin(v) + o; }
      need('var', 'Variable name'); need('val', 'Hypothesized mean');
      return 'ttest ' + v['var'] + ' == ' + v.val + ifin(v) + o;
    }
  },
  tabulate1: {
    title: 'tabulate1 - One-way table',
    tabs: [['Main', [['var', 'var', 'Categorical variable:'], ['check', 'missing', 'Treat missing values like other values'], ['check', 'nofreq', 'Do not display frequencies', { off: true }],
      ['check', 'nolabel', 'Display numeric codes rather than value labels'], ['check', 'plot', 'Produce a bar chart of the relative frequencies', { off: true }], ['check', 'sort', 'Display the table in descending order of frequency']]], BYIFIN, WEIGHTS,
      /* dialog, tab Advanced (1.6.0) */
      ['Advanced', [['text', 'gen', 'Supply a stub to generate indicator variables for each category:'], ['text', 'matcell', 'Generate a matrix with the cell frequencies:', { off: true }], ['text', 'matrow', 'Generate a matrix with the row values:', { off: true }]]]],
    cmd: function (v, need) { need('var', 'Categorical variable'); return 'tabulate ' + v['var'] + ifin(v) + opts([v.missing ? 'missing' : '', v.nolabel ? 'nolabel' : '', v.sort ? 'sort' : '', nonEmpty(v.gen) ? 'generate(' + v.gen.trim() + ')' : '']); }
  },
  /* dialog (Stata 13, checked in StataMP 13 on 4. 12. 2026): Test statistics on the left, Cell contents on the right */
  tabulate2: {
    title: 'tabulate2 - two-way table',
    tabs: [['Main', [['var', 'r', 'Row variable:', { half: true }], ['var', 'c', 'Column variable:', { half: true }],
      ['group', null, 'Test statistics', [['check', 'chi2', 'Pearson\'s chi-squared', { off: true }], ['check', 'exact', 'Fisher\'s exact test', { off: true }], ['check', 'gamma', 'Goodman and Kruskal\'s gamma', { off: true }],
        ['check', 'lrchi2', 'Likelihood-ratio chi-squared', { off: true }], ['check', 'taub', 'Kendall\'s tau-b', { off: true }], ['check', 'V', 'Cramer\'s V', { off: true }]], { half: true }],
      ['group', null, 'Cell contents', [['check', 'cchi2', 'Pearson\'s chi-squared', { off: true }], ['check', 'col', 'Within-column relative frequencies'], ['check', 'row', 'Within-row relative frequencies'],
        ['check', 'clrchi2', 'Likelihood-ratio chi-squared', { off: true }], ['check', 'cell', 'Relative frequencies'], ['check', 'expected', 'Expected frequencies', { off: true }], ['check', 'nofreq', 'Suppress frequencies']], { half: true }],
      ['check', 'missing', 'Treat missing values like other values'], ['check', 'nowrap', 'Do not wrap wide tables', { off: true }],
      ['check', 'key', 'Show cell contents key'], ['check', 'nolabel', 'Suppress value labels']]], BYIFIN, WEIGHTS,
      ['Advanced', [['text', 'matcel', 'Generate a matrix with the cell frequencies:', { off: true }], ['text', 'matrow', 'Generate a matrix with the row values:', { off: true }], ['text', 'matcol', 'Generate a matrix with the column values:', { off: true }]]]],
    cmd: function (v, need) { need('r', 'Row variable'); need('c', 'Column variable'); return 'tabulate ' + v.r + ' ' + v.c + ifin(v) + opts([v.col ? 'column' : '', v.row ? 'row' : '', v.cell ? 'cell' : '', v.nofreq ? 'nofreq' : '', v.missing ? 'missing' : '', v.key ? 'key' : '', v.nolabel ? 'nolabel' : '']); }
  },
  /* dialog (Stata 13; checked in StataMP 13 on 4. 12. 2026) */
  testparm: {
    title: 'testparm - test parameters',
    tabs: [['Main', [['vars', 'vars', 'Test coefficients of these variables:'],
      ['group', null, 'Options', [['radio', 'eq', 'Hypothesize that the coefficients of the variables are:', { opts: [['', 'Jointly equal to zero'], ['equal', 'Equal to each other']], def: '' }],
        ['check', 'equation', 'Specify equation name or number for which the hypothesis is tested:', { off: true }]]]]]],
    cmd: function (v, need) { need('vars', 'Test coefficients of these variables'); return 'testparm ' + v.vars + opts([v.eq === 'equal' ? 'equal' : '']); }
  },
  /* dialog (Stata 13): a list of specifications built with Create (dialog: "Coefficients are 0" or
     "Linear expressions are equal"); one specification of coefficients = test x1 x2, otherwise test (…) (…) */
  test: {
    title: 'test - test hypotheses',
    tabs: [['Main', [['plots', 'specs', 'Specification:', { child: 'testspec', item: 'Specification', btns: ['Create', 'Edit', 'Disable', 'Enable'], note: 'Use "Create" to add a specification' }]]],
      ['Options', [['check', 'mtest', 'Do multiple testing', { off: true }], ['check', 'coef', 'Display estimated constrained coefficients', { off: true }], ['check', 'accum', 'Test hypothesis jointly with previously tested hypotheses', { off: true }],
        ['check', 'notest', 'Suppress the output', { off: true }], ['check', 'common', 'Test only variables common to all the equations', { off: true }], ['check', 'constant', 'Include the constant in coefficients to be tested', { off: true }]]]],
    cmd: function (v) {
      var p = (v.specs || []).filter(function (x) { return !x.off; });
      if (!p.length) throw { msg: 'No specification yet – use "Create" to add one.' };
      if (p.length === 1 && p[0].v.type !== 'expr') return 'test ' + p[0].cmd;
      return 'test ' + p.map(function (x) { return '(' + x.cmd + ')'; }).join(' ');
    }
  },
  testspec: {
    title: 'Specification 1', child: true,
    tabs: [['Main', [
      ['select', 'type', 'Test type:', { opts: [['zero', 'Coefficients are 0'], ['expr', 'Linear expressions are equal']], def: 'zero' }],
      ['vars', 'coefs', 'Test these coefficients:', { show: function (v) { return v.type !== 'expr'; } }],
      ['note', null, 'In the simulator, type the coefficient name directly into the expression (e.g. LTA = 0.4).', { show: function (v) { return v.type === 'expr'; } }],
      ['text', 'expr', 'Linear expression:', { show: function (v) { return v.type === 'expr'; } }]
    ]]],
    cmd: function (v, need) {
      if (v.type === 'expr') { need('expr', 'Linear expression'); return String(v.expr).trim(); }
      need('coefs', 'Test these coefficients'); return String(v.coefs).trim();
    }
  },
  tabstat: {
    title: 'tabstat - table of statistics',
    tabs: [['Main', [['vars', 'vars', 'Variables:'], ['check', 'by', 'Group statistics by variable:'], ['var', 'byv', '', { show: function (v) { return v.by; } }],
      ['text', 'stats', 'Statistics to display', { def: 'mean sd min max' }]]], ['Options', [['note', null, '']]], ['by/if/in', IFIN[1]]],
    cmd: function (v, need) { need('vars', 'Variables'); return 'tabstat ' + v.vars + ifin(v) + opts([v.by && nonEmpty(v.byv) ? 'by(' + v.byv + ')' : '', nonEmpty(v.stats) ? 'statistics(' + v.stats.trim() + ')' : '']); }
  },
  mean: {
    title: 'mean - Estimate means',
    tabs: [['Model', [['vars', 'vars', 'Variables:']]], ['if/in/over', [['var', 'over', 'Group over subpopulations:'], IFIN[1][0]]], WEIGHTS],
    cmd: function (v, need) { need('vars', 'Variables'); return 'mean ' + v.vars + ifin(v) + opts([nonEmpty(v.over) ? 'over(' + v.over + ')' : '']); }
  },
  /* dialog (Stata 13): Model – Test (Means, Covariances, Correlations, Normality), Sample (One, Multiple), Variables;
     Options for normality: univariate, bivariate, Test statistics (stats()). The simulator computes only normality (Doornik-Hansen)
     for one variable, the other tests are disabled. */
  mvtest: {
    title: 'mvtest - Multivariate tests',
    tabs: [['Model', [
      ['group', null, 'Test', [['radio', 'test', null, { opts: [['means', 'Means'], ['covariances', 'Covariances'], ['correlations', 'Correlations'], ['normality', 'Normality']], def: 'normality', offOpts: ['means', 'covariances', 'correlations'] }]]],
      ['group', null, 'Sample', [['radio', 'sample', null, { opts: [['one', 'One'], ['multi', 'Multiple']], def: 'one', offOpts: ['multi'] }]]],
      ['vars', 'vars', 'Variables:']
    ]], BYIFIN, WEIGHTS, ['Options', [
      ['check', 'uni', 'Display tests for univariate normality'],
      ['check', 'bi', 'Display tests for bivariate normality', { off: true }],
      ['check', 'ckstats', 'Test statistics', { off: true }]
    ]]],
    cmd: function (v, need) { need('vars', 'Variables'); return 'mvtest normality ' + v.vars + ifin(v) + opts([v.uni ? 'univariate' : '']); }
  },
  sktest: {
    title: 'sktest - skewness and kurtosis test',
    tabs: [['Main', [['vars', 'vars', 'Variables:'], ['check', 'noadjust', 'Suppress Royston adjustment']]], IFIN, WEIGHTS],
    cmd: function (v, need) { need('vars', 'Variables'); return 'sktest ' + v.vars + ifin(v) + opts([v.noadjust ? 'noadjust' : '']); }
  },
  newey: {
    title: 'newey - Newey-West regression',
    tabs: [['Model', [['var', 'dv', 'Dependent variable:', { half: true }], ['vars', 'iv', 'Independent variables:', { half: true }], ['check', 'nocons', 'Suppress constant term'],
      ['num', 'lag', 'Maximum lag to consider in the autocorrelation structure', { def: 1, min: 0 }]]], ['by/if/in', BYIFIN[1]], WEIGHTS, ['Reporting', [['num', 'level', 'Confidence level', { def: 95 }]]]],
    cmd: function (v, need) { need('dv', 'Dependent variable'); return 'newey ' + v.dv + (nonEmpty(v.iv) ? ' ' + v.iv : '') + ifin(v) + ', lag(' + (v.lag === '' || v.lag === undefined ? 1 : v.lag) + ')' + (v.nocons ? ' noconstant' : ''); }
  },
  prais: {
    title: 'prais - Prais-Winsten regression',
    tabs: [['Model', [['var', 'dv', 'Dependent variable:', { half: true }], ['vars', 'iv', 'Independent variables:', { half: true }],
      ['group', null, 'Options', [['check', 'corc', 'Corchrane-Orcutt transformation'], ['check', 'twostep', 'Stop after the first iteration (twostep)'], ['check', 'nocons', 'Suppress constant term']]]]],
      ['by/if/in', BYIFIN[1]], ['SE/Robust', [['radio', 'vce', null, { opts: [['', 'Default standard errors'], ['robust', 'Robust']], def: '' }]]], ['Reporting', [['check', 'nodw', 'Suppress reporting of the Durbin-Watson statistic', { off: true }]]]],
    cmd: function (v, need) { need('dv', 'Dependent variable'); return 'prais ' + v.dv + (nonEmpty(v.iv) ? ' ' + v.iv : '') + ifin(v) + opts([v.corc ? 'corc' : '', v.twostep ? 'twostep' : '', v.nocons ? 'noconstant' : '', v.vce ? 'vce(' + v.vce + ')' : '']); }
  },
  histogram: {
    title: 'histogram - histogram',
    tabs: [['Main', [
      ['group', null, 'Data', [['var', 'var', 'Variable:'], ['radio', 'data', null, { opts: [['c', 'Data are continuous'], ['d', 'Data are discrete']], def: 'c' }]]],
      ['group', null, 'Bins', [['check', 'ckbin', 'Number of bins'], ['num', 'bin', '', { aria: 'Number of bins', def: 10, min: 1, inl: true, show: function (v) { return v.ckbin; } }],
        ['check', 'ckwidth', 'Width of bins'], ['text', 'width', '', { aria: 'Width of bins', inl: true, show: function (v) { return v.ckwidth; } }],
        ['check', 'ckstart', 'Lower limit of first bin'], ['text', 'start', '', { aria: 'Lower limit of first bin', inl: true, show: function (v) { return v.ckstart; } }]]],
      ['group', null, 'Y axis', [['radio', 'y', null, { opts: [['', 'Density'], ['fraction', 'Fraction'], ['frequency', 'Frequency'], ['percent', 'Percent']], def: '' }]]],
      ['check', 'addlabels', 'Add height labels to bars']
    ]], ['Density plots', [['group', null, 'Density plots', [['check', 'normal', 'Add normal-density plot'], ['check', 'kdensity', 'Add kernel density plot']]]]],
    IFIN, WEIGHTS, XAXIS, ['Titles', [['text', 'title', 'Title:']]]],
    cmd: function (v, need) {
      need('var', 'Variable');
      return 'histogram ' + v['var'] + ifin(v) + opts([v.data === 'd' ? 'discrete' : '', v.ckbin ? 'bin(' + v.bin + ')' : '', v.ckwidth && nonEmpty(v.width) ? 'width(' + v.width + ')' : '',
        v.ckstart && nonEmpty(v.start) ? 'start(' + v.start + ')' : '', v.y, v.addlabels ? 'addlabels' : '', v.normal ? 'normal' : '', v.kdensity ? 'kdensity' : '',
        nonEmpty(v.xtitle) ? 'xtitle("' + v.xtitle + '")' : '', childCmd(v, 'xref'), nonEmpty(v.title) ? 'title("' + v.title + '")' : '']);
    }
  },
  graphbox: {
    title: 'graph box - Box plots',
    tabs: [['Main', [['group', null, 'Orientation', [['radio', 'orient', null, { opts: [['v', 'Vertical'], ['h', 'Horizontal']], def: 'v' }]]], ['vars', 'vars', 'Variables:']]],
      ['Categories', [['group', null, 'Group 1', [['var', 'over', 'Grouping variable:']]]]], ['Options', [['note', null, '']]], IFIN, WEIGHTS, ['Titles', [['text', 'title', 'Title:']]]],
    cmd: function (v, need) { need('vars', 'Variables'); return 'graph ' + (v.orient === 'h' ? 'hbox ' : 'box ') + v.vars + ifin(v) + opts([nonEmpty(v.over) ? 'over(' + v.over + ')' : '', nonEmpty(v.title) ? 'title("' + v.title + '")' : '']); }
  },
  twoway: {
    title: 'twoway - Twoway graphs',
    tabs: [['Plots', [['plots', 'plots', 'Plot definitions:']]], IFIN, ['Y axis', [['text', 'ytitle', 'Title:']]], XAXIS,
      ['Titles', [['text', 'title', 'Title:']]], ['Legend', [['radio', 'legend', null, { opts: [['', 'Default legend'], ['off', 'Hide legend']], def: '' }]]], ['Overall', [['note', null, '']]], ['By', [['check', 'by', 'Draw subgraphs for unique values of variables', { off: true }]]]],
    cmd: function (v, need) {
      var p = (v.plots || []).filter(function (x) { return !x.off; });
      if (!p.length) throw { msg: 'No plot yet – create one first.' };
      return 'twoway ' + p.map(function (x) { return '(' + x.cmd + ')'; }).join(' ') + ifin(v) +
        opts([nonEmpty(v.ytitle) ? 'ytitle("' + v.ytitle + '")' : '', nonEmpty(v.xtitle) ? 'xtitle("' + v.xtitle + '")' : '', childCmd(v, 'xref'), nonEmpty(v.title) ? 'title("' + v.title + '")' : '', v.legend === 'off' ? 'legend(off)' : '']);
    }
  },
  twplot: {
    title: 'Plot 1', child: true,
    tabs: [['Plot', [
      ['group', null, 'Choose a plot category and type', [['radio', 'cat', null, { opts: [['basic', 'Basic plots'], ['range', 'Range plots'], ['contour', 'Contour plots'], ['fit', 'Fit plots'], ['immediate', 'Immediate plots'], ['advanced', 'Advanced plots']], def: 'basic', offOpts: ['range', 'contour'] }],
        ['select', 'imm', 'Immediate plots: (select type)', { list: true, opts: [['scatteri', 'Scatter'], ['scatteri_l', 'Line'], ['scatteri_c', 'Connected'], ['pci', 'Paired-coordinate spike'], ['pci_s', 'Paired-coordinate spike w/symbol'], ['pci_c', 'Paired-coordinate scatter'], ['pcarrowi', 'Paired-coordinate arrow'], ['pcarrowi_b', 'Paired-coordinate double arrow']], def: 'pcarrowi', offOpts: ['scatteri', 'scatteri_l', 'scatteri_c', 'pci', 'pci_s', 'pci_c', 'pcarrowi_b'], show: function (v) { return v.cat === 'immediate'; } }],
        ['select', 'basic', 'Basic plots: (select type)', { list: true, opts: [['scatter', 'Scatter'], ['line', 'Line'], ['connected', 'Connected'], ['area', 'Area'], ['bar', 'Bar'], ['spike', 'Spike'], ['dropline', 'Dropline']], def: 'scatter', offOpts: ['area', 'bar', 'spike', 'dropline'], show: function (v) { return v.cat === 'basic'; } }],
        ['select', 'fit', 'Fit plots: (select type)', { list: true, opts: [['lfit', 'Linear prediction'], ['qfit', 'Quadratic prediction'], ['fpfit', 'Fractional polynomial'], ['lfitci', 'Linear prediction w/CI'], ['qfitci', 'Quadratic prediction w/CI'], ['fpfitci', 'Fractional polynomial w/CI']], def: 'lfit', offOpts: ['fpfit', 'lfitci', 'qfitci', 'fpfitci'], show: function (v) { return v.cat === 'fit'; } }],
        ['select', 'adv', 'Advanced plots: (select type)', { list: true, opts: [['tsline', 'Time-series line'], ['tsrline', 'Time-series range line'], ['mband', 'Median-band line'], ['mspline', 'Median-spline'], ['lowess', 'Lowess line'], ['kdensity', 'Kernel density'], ['histogram', 'Histogram'], ['lpoly', 'Local polynomial smoothed line'], ['lpolyci', 'Local polynomial smoothed line w/CI'], ['function', 'Function'], ['pcspike', 'Paired-coordinate spike'], ['pccapsym', 'Paired-coordinate spike w/symbol'], ['pcarrow', 'Paired-coordinate arrow'], ['pcbarrow', 'Paired-coordinate double arrow'], ['pcscatter', 'Paired-coordinate scatter']], def: 'tsline', offOpts: ['tsrline', 'mband', 'mspline', 'lowess', 'kdensity', 'histogram', 'lpoly', 'lpolyci', 'pcspike', 'pccapsym', 'pcarrow', 'pcbarrow', 'pcscatter'], show: function (v) { return v.cat === 'advanced'; } }]]],
      ['group', null, 'Plot', [
        ['var', 'y', 'Y variable:', { half: true, show: function (v) { return v.cat === 'basic' || v.cat === 'fit' || (v.cat === 'advanced' && v.adv === 'tsline'); } }],
        ['var', 'x', 'X variable:', { half: true, show: function (v) { return v.cat === 'basic' || v.cat === 'fit'; } }],
        ['exp', 'fn', 'Function:', { show: function (v) { return v.cat === 'advanced' && v.adv === 'function'; } }],
        ['text', 'range', 'Range:', { show: function (v) { return v.cat === 'advanced' && v.adv === 'function'; } }],
        ['check', 'sort', 'Sort on x variable', { show: function (v) { return v.cat === 'basic'; } }],
        ['coords', 'coords', 'Coordinates:', { show: function (v) { return v.cat === 'immediate'; } }],
        ['btns', null, null, { show: function (v) { return v.cat === 'basic' && /^(line|connected)$/.test(v.basic); }, list: [['Line properties', 'lineopt', 'lineopts']] }]
      ]]
    ]], IFIN],
    cmd: function (v, need) {
      if (v.cat === 'basic') { need('y', 'Y variable'); need('x', 'X variable'); return v.basic + ' ' + v.y + ' ' + v.x + ifin(v) + opts([v.sort ? 'sort' : '', /^(line|connected)$/.test(v.basic) ? childCmd(v, 'lineopt') : '']); }
      if (v.cat === 'immediate') {
        if (v.imm !== 'pcarrowi') throw { msg: 'Of immediate plots, the simulator only has the paired-coordinate arrow.' };
        if (!(v.coords || []).length) throw { msg: 'Add the arrow coordinates with Add...' };
        return 'pcarrowi ' + v.coords.map(function (c) { return c.cmd; }).join(' ');
      }
      if (v.cat === 'fit') { need('y', 'Y variable'); need('x', 'X variable'); return v.fit + ' ' + v.y + ' ' + v.x + ifin(v); }
      if (v.adv === 'function') { need('fn', 'Function'); return 'function ' + v.fn + opts([nonEmpty(v.range) ? 'range(' + v.range + ')' : '']); }
      need('y', 'Y variable'); return 'tsline ' + v.y + ifin(v);
    }
  },
  tsline: {
    title: 'tsline - time-series line',
    tabs: [['Plots', [['vars', 'vars', 'Variables:']]], IFIN, ['Titles', [['text', 'title', 'Title:']]]],
    cmd: function (v, need) { need('vars', 'Variables'); return 'tsline ' + v.vars + ifin(v) + opts([nonEmpty(v.title) ? 'title("' + v.title + '")' : '']); }
  },
  rvfplot: {
    title: 'rvfplot - residuals vs fitted',
    tabs: [['Main', [['note', null, 'Plots residuals against fitted values after a regression.'], ['note', null, 'Click OK or Submit to graph']]], ['Titles', [['text', 'title', 'Title:']]]],
    cmd: function (v) { return 'rvfplot' + opts([nonEmpty(v.title) ? 'title("' + v.title + '")' : '']); }
  },
  kdensity: {
    title: 'kdensity - kernel density',
    tabs: [['Main', [['var', 'var', 'Variable:']]], ['Density plots', [['group', null, 'Density plots', [['check', 'normal', 'Add normal-density plot']]]]], IFIN],
    cmd: function (v, need) { need('var', 'Variable'); return 'kdensity ' + v['var'] + ifin(v) + opts([v.normal ? 'normal' : '']); }
  },
  browse: { title: 'browse', open: 'browse' },
  display: {
    title: 'display - show a value',
    tabs: [['Main', [['exp', 'exp', 'Expression:']]]],
    cmd: function (v, need) { need('exp', 'Expression'); return 'display ' + String(v.exp).trim(); }
  },
  /* children of the twoway plot dialog */
  lineopts: {   /* dialog */
    title: 'Line properties', child: true,
    tabs: [[null, [['select', 'clr', 'Color:', { opts: COLORS, def: '' }], ['select', 'lw', 'Width:', { opts: [['', 'Default']], def: '', off: true }],
      ['select', 'lp', 'Pattern:', { opts: [['', 'Default']], def: '', off: true }]]]],
    cmd: function (v) { return v.clr ? 'lcolor(' + v.clr + ')' : ''; }
  },
  pci: {   /* dialog */
    title: 'Define immediate plot coordinates and text', child: true,
    tabs: [[null, [
      ['group', null, 'Coordinate 1', [['text', 'y1', 'Y:', { inl: true, num: true, aria: 'Coordinate 1 (Y)' }], ['text', 'x1', 'X:', { inl: true, num: true, aria: 'Coordinate 1 (X)' }]]],
      ['group', null, 'Coordinate 2', [['text', 'y2', 'Y:', { inl: true, num: true, aria: 'Coordinate 2 (Y)' }], ['text', 'x2', 'X:', { inl: true, num: true, aria: 'Coordinate 2 (X)' }]]],
      ['group', null, 'Marker label options', [['text', 'label', 'Label: (Visible when used on a plot with marker symbols)'],
        ['select', 'clock', 'Clock position:', { opts: [['', ''], ['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9'], ['10', '10'], ['11', '11'], ['12', '12']], def: '' }]]]
    ]]],
    cmd: function (v, need) {
      need('y1', 'Coordinate 1 (Y)'); need('x1', 'Coordinate 1 (X)'); need('y2', 'Coordinate 2 (Y)'); need('x2', 'Coordinate 2 (X)');
      [v.y1, v.x1, v.y2, v.x2].forEach(function (x) { if (!/^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(String(x))) throw { msg: 'The coordinates must be numbers.' }; });
      return [v.y1, v.x1, v.y2, v.x2].map(function (x) { return String(x).trim(); }).join(' ') + (v.clock ? ' (' + v.clock + ')' : '') + (nonEmpty(v.label) ? ' "' + v.label + '"' : '');
    }
  },
  xreflines: {   /* dialog */
    title: 'Reference lines (x axis)', child: true,
    tabs: [['Additional lines', [['check', 'on', 'Add lines to graph at specified x axis values:'],
      ['text', 'vals', null, { aria: 'Axis values', dis: function (v) { return !v.on; } }],
      ['select', 'lw', 'Width:', { opts: [['', 'Default']], def: '', off: true }], ['select', 'lp', 'Pattern:', { opts: [['', 'Default']], def: '', off: true }],
      ['select', 'clr', 'Color:', { opts: COLORS, def: '', off: true }]]]],
    cmd: function (v) { return v.on && nonEmpty(v.vals) ? 'xline(' + String(v.vals).trim() + ')' : ''; }
  }
};
/* menu leaf → dialog (or window); every other leaf is in the menu but disabled */
var MENU_ACT = {
  'Help>About StatLab': '@about',
  'File>Import>Excel spreadsheet (*.xls;*.xlsx)': 'importexcel',
  'File>Do...': '@do',
  'Data>Describe data>Describe data in memory or in a file': 'describe',
  'Data>Describe data>List data': 'list',
  'Data>Describe data>Summary statistics': 'summarize',
  'Graphics>Distributional graphs>Histogram': 'histogram',
  'Graphics>Distributional graphs>Box plot': 'graphbox',
  'Graphics>Smoothing and densities>Kernel density estimation': 'kdensity',
  'Graphics>Regression diagnostic plots>Residual-versus-fitted': 'rvfplot',
  'Graphics>Time-series graphs>Line plots': 'tsline',
  'Statistics>Linear models and related>Regression diagnostics>Specification tests, etc.': 'estat',
  'Statistics>Time series>Tests>Time-series specification tests after regress': 'estat',
  'Data>Data Editor>Data Editor (Browse)': '@browse',
  'Data>Data Editor>Data Editor (Edit)': '@edit',
  'Data>Variables Manager': '@varman',
  'Data>Create or change data>Create new variable': 'generate',
  'Data>Create or change data>Change contents of variable': 'replace',
  'Data>Create or change data>Drop or keep observations': 'dropobs',
  'Data>Sort': 'sort',
  'Data>Data utilities>Count observations satisfying condition': 'count',
  'Graphics>Twoway graph (scatter, line, etc.)': 'twoway',
  'Graphics>Histogram': 'histogram',
  'Graphics>Box plot': 'graphbox',
  'Statistics>Summaries, tables, and tests>Summary and descriptive statistics>Summary statistics': 'summarize',
  'Statistics>Summaries, tables, and tests>Summary and descriptive statistics>Means': 'mean',
  'Statistics>Summaries, tables, and tests>Summary and descriptive statistics>Correlations and covariances': 'correlate',
  'Statistics>Summaries, tables, and tests>Summary and descriptive statistics>Pairwise correlations': 'pwcorr',
  'Statistics>Summaries, tables, and tests>Frequency tables>One-way table': 'tabulate1',
  'Statistics>Summaries, tables, and tests>Frequency tables>Two-way table with measures of association': 'tabulate2',
  'Statistics>Summaries, tables, and tests>Other tables>Compact table of summary statistics': 'tabstat',
  'Statistics>Summaries, tables, and tests>Classical tests of hypotheses>t test (mean-comparison test)': 'ttest',
  'Statistics>Summaries, tables, and tests>Distributional plots and tests>Skewness and kurtosis normality test': 'sktest',
  'Statistics>Multivariate analysis>MANOVA, multivariate regression, and related>Multivariate test of means, covariances, and normality': 'mvtest',
  'Statistics>Linear models and related>Linear regression': 'regress',
  'Statistics>Linear models and related>Regression diagnostics>Residual-versus-fitted plot': 'rvfplot',
  'Statistics>Time series>Setup and utilities>Declare dataset to be time-series data': 'tsset',
  'Statistics>Time series>Graphs>Line plots': 'tsline',
  'Statistics>Time series>Prais-Winsten regression': 'prais',
  'Statistics>Time series>Regression with Newey-West std. errors': 'newey',
  'Statistics>Postestimation>Predictions, residuals, etc.': 'predict',
  'Statistics>Postestimation>Reports and statistics': 'estat',
  'Statistics>Postestimation>Tests>Test linear hypotheses': 'test',
  'Statistics>Postestimation>Tests>Test parameters': 'testparm',
  'Statistics>Nonparametric analysis>Kernel density estimation': 'kdensity',
  'Window>Do-file Editor': '@dofile',
  'Window>Data Editor': '@edit',
  'Window>Variables Manager': '@varman',
  'Window>Properties': '@props',
  'Window>Graph': '@graph',
  'Window>Results': '@results',
  'Window>Command': '@command',
  'Window>Review': '@review',
  'Window>Variables': '@vars',
  'Edit>Clear Results': '@clearres',
  'Edit>Preferences>General Preferences...': '@prefs',
  'Edit>Preferences>Load Preference Set>Widescreen Layout (default)': '@layout:Widescreen Layout (default)'
};
/* keyboard shortcuts shown in the menus, as in Stata 13 */
var MENU_KEY = { 'Window>Command': 'Ctrl+1', 'Window>Results': 'Ctrl+2', 'Window>Review': 'Ctrl+3', 'Window>Variables': 'Ctrl+4', 'Window>Properties': 'Ctrl+5',
  'Window>Data Editor': 'Ctrl+8', 'Edit>Copy': 'Ctrl+C', 'Edit>Find': 'Ctrl+F', 'Edit>Find Next': 'F3' };
/* "db name" / Stata's dialog names → simulator dialogs */
var DB_NAME = { regress: 'regress', summarize: 'summarize', describe: 'describe', list: 'list', generate: 'generate', replace: 'replace', tsset: 'tsset',
  correlate: 'correlate', pwcorr: 'pwcorr', ttest: 'ttest', tabulate1: 'tabulate1', tabulate2: 'tabulate2', tabstat: 'tabstat', mean: 'mean',
  sktest: 'sktest', mvtest: 'mvtest', newey: 'newey', prais: 'prais', histogram: 'histogram', twoway: 'twoway', tsline: 'tsline', rvfplot: 'rvfplot', kdensity: 'kdensity',
  predict: 'predict', estat: 'estat', test: 'test', testparm: 'testparm', format: 'format', sort: 'sort', count: 'count', 'import excel': 'importexcel', 'graph box': 'graphbox', display: 'display' };
/* ---- src/ui.js ---- */
/* STSIM window UI: a Stata 13 window inside the book (menu bar, Results, Review, Variables, Command, Do-file Editor,
   Data Editor, Graph window, dialogs) and the exercise panel of an assignment (steps with Check,
   Hint, Solution, Continue from here, Reset, Interpretation). Needs window.STSIM (stsim-data.js + stsim-engine.js).
   Mounts every div.st-ex (exercise, script.st-data) and div.st-free (a free Stata window, data-files="a.xlsx|b.xls"). */
var S = window.STSIM;
if (!S || !S.Session || !document.querySelector) return;

var store = (function () {
  var mem = {};
  function k(id) { return 'stsim:' + (document.title || location.pathname) + ':' + id; }
  return {
    get: function (id) { try { var s = window.localStorage.getItem(k(id)); if (s) return JSON.parse(s); } catch (e) {} return mem[id] || null; },
    set: function (id, v) { mem[id] = v; try { window.localStorage.setItem(k(id), JSON.stringify(v)); } catch (e) {} }
  };
})();
function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = txt; return e; }
function btn(txt, cls, title) { var b = el('button', 'st-btn' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; return b; }
function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
function noAuto(inp) {
  inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('autocapitalize', 'off');
  inp.spellcheck = false; return inp;
}
var uid = 0;
var TMP = 'C:\\Users\\student\\AppData\\Local\\Temp\\STD01000000.tmp';

/* ================================================================== the Stata window */
function Win(host, o) {
  this.o = o || {};
  this.host = host;
  this.hist = []; this.hpos = 0;
  this.dlgState = {};
  this.newSession();
  this.build();
}
Win.prototype.newSession = function () {
  this.s = new S.Session();
  this.s.exFiles = (this.o.files || []).slice();
  this.s.debug = false;
};
Win.prototype.build = function () {
  var self = this, w = this.w = el('div', 'st-win');
  w.setAttribute('role', 'application'); w.setAttribute('aria-label', 'StatLab (statistics command simulator)');
  /* title bar: "StatLab - [window with the focus]" */
  var tb = el('div', 'st-titlebar');
  tb.appendChild(el('span', 'st-logo', 'SL'));
  this.ttl = tb.appendChild(el('span', 'st-ttl', 'StatLab - [Results]'));
  this.fsB = btn('Full screen', 'st-fsb', 'The window in full screen (Esc returns)');
  this.fsB.addEventListener('click', function () { self.fullScreen(); });
  tb.appendChild(this.fsB);
  w.appendChild(tb);
  /* menu bar */
  var mb = this.mb = el('div', 'st-menubar');
  mb.setAttribute('role', 'menubar');
  MENU.forEach(function (m) {
    var b = el('button', 'st-mtop', m[0]); b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.addEventListener('click', function (ev) { ev.stopPropagation(); self.openMenu(m, b); });
    mb.appendChild(b);
  });
  w.appendChild(mb);
  /* toolbar of Stata 13 ([GSW] 2 The toolbar): icons with tooltips, a small arrow where the button has a menu */
  var tl = el('div', 'st-toolbar'); tl.setAttribute('role', 'toolbar');
  var noFile = function () { self.toast('The simulator has no .dta files; load data with File › Import › Excel spreadsheet.'); };
  var tbs = [
    ['Open', 'open', noFile], ['Save', 'save', noFile, 'off'], ['Print', 'print', function () { self.toast('The simulator does not print.'); }, 'arr'],
    ['Log', 'log', function () { self.toast('The simulator has no log files.'); }, 'arr'], '|',
    ['Viewer', 'viewer', function () { self.toast('The simulator has no Viewer (help).'); }, 'arr'], ['Graph', 'graph', function () { self.openGraph(); }, 'arr'],
    ['Do-file Editor', 'dofile', function () { self.openDo(); }, 'arr'], ['Data Editor (Edit)', 'dedit', function () { self.openData('edit'); }],
    ['Data Editor (Browse)', 'dbrowse', function () { self.openData('browse'); }], ['Variables Manager', 'varman', function () { self.openVM(); }], '|',
    ['Clear more Condition', 'more', null, 'off'], ['Break', 'break', null, 'off']];
  tbs.forEach(function (t) {
    if (t === '|') { tl.appendChild(el('span', 'st-tsep')); return; }
    var b = btn('', 'st-tool st-ticon' + (t[3] === 'arr' ? ' st-tarr' : ''), t[0]);
    b.setAttribute('aria-label', t[0]); b.innerHTML = TB_ICON[t[1]] + (t[3] === 'arr' ? '<span class="st-tdd" aria-hidden="true">▾</span>' : '');
    if (t[3] === 'off' || !t[2]) b.disabled = true; else b.addEventListener('click', t[2]);
    tl.appendChild(b);
  });
  /* display has no menu item in Stata 13: its dialog opens with the command db display; the simulator also offers it here */
  var calc = btn('db display', 'st-tool st-simtool', 'The dialog of display (opened by db display): calculations and critical values via Create...');
  calc.addEventListener('click', function () { self.openDialog('display'); });
  tl.appendChild(calc);
  w.appendChild(tl);
  /* the docking windows */
  var rev = this.revPane = el('section', 'st-pane st-review');
  /* Review as in Stata 13: columns # | Command | _rc, a funnel in the title bar opens the filter bar
     ("Filter commands here", Show/Hide Errors), right click (long press on touch) opens the context menu */
  var rph = el('h4', 'st-ph st-rph'); rph.appendChild(el('span', 'st-pht', 'Review'));
  var rmb = btn('⋯', 'st-phb st-touch', 'Menu of the Review window (right-click)'), rfb = btn('', 'st-phb st-funnel', 'Filter');
  rfb.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M1 2h10L7 6.5V10L5 11V6.5Z" fill="currentColor"/></svg>';
  rph.appendChild(rmb); rph.appendChild(rfb); rev.appendChild(rph);
  var rfbar = this.revFilterBar = el('div', 'st-rfilter'); rfbar.hidden = true;
  var rfi = this.revFilter = noAuto(el('input', 'st-rfi')); rfi.type = 'text'; rfi.placeholder = 'Filter commands here'; rfi.setAttribute('aria-label', 'Filter commands here');
  var rhe = this.revErrBtn = btn('Show/Hide Errors', 'st-rerrb', 'Hide or show commands that ended with an error');
  rfbar.appendChild(rfi); rfbar.appendChild(rhe); rev.appendChild(rfbar);
  var rl = this.revList = el('div', 'st-rlist'); rl.setAttribute('role', 'listbox'); rl.setAttribute('aria-multiselectable', 'true'); rl.tabIndex = 0;
  var rh = el('div', 'st-rhead'); rh.appendChild(el('span', 'st-rno', '#')); rh.appendChild(el('span', null, 'Command')); rh.appendChild(el('span', 'st-rc', '_rc'));
  rev.appendChild(rh); rev.appendChild(rl);
  this.rev = []; this.revN = 0; this.revHideErr = false;
  rfb.addEventListener('click', function () { rfbar.hidden = !rfbar.hidden; rfb.classList.toggle('on', !rfbar.hidden); if (!rfbar.hidden) try { rfi.focus(); } catch (e) {} else { rfi.value = ''; self.renderReview(); } });
  rfi.addEventListener('input', function () { self.renderReview(); });
  rhe.addEventListener('click', function () { self.revHideErr = !self.revHideErr; rhe.classList.toggle('on', self.revHideErr); self.renderReview(); });
  rmb.addEventListener('click', function (ev) { ev.stopPropagation(); var r = rmb.getBoundingClientRect(); self.reviewMenu(r.left, r.bottom); });
  rl.addEventListener('contextmenu', function (ev) { ev.preventDefault(); self.reviewMenu(ev.clientX, ev.clientY); });
  rl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); self.reviewDelete(); }
    else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'a' || ev.key === 'A')) { ev.preventDefault(); self.reviewSelectAll(); }
  });
  /* Results: the only window without a title bar */
  var resp = el('section', 'st-pane st-respane');
  var res = this.res = el('pre', 'st-results'); res.setAttribute('aria-live', 'polite'); res.setAttribute('aria-label', 'Results'); res.tabIndex = 0;
  resp.appendChild(res);
  var cmdw = el('section', 'st-pane st-cmdwin');
  cmdw.appendChild((function () { var h = el('h4', 'st-ph st-rph'); h.appendChild(el('span', 'st-pht', 'Command')); return h; })());
  var row = el('div', 'st-cmdrow');
  var inp = this.cmd = noAuto(el('input', 'st-cmd')); inp.type = 'text'; inp.setAttribute('aria-label', 'Command'); inp.setAttribute('enterkeyhint', 'go');
  var up = btn('▲', 'st-ic', 'Previous command (PgUp)'), dn = btn('▼', 'st-ic', 'Next command (PgDn)'), go = btn('↵', 'st-ic st-go', 'Run (Enter)');
  row.appendChild(inp); row.appendChild(up); row.appendChild(dn); row.appendChild(go);
  cmdw.appendChild(row);
  var vars = this.varPane = this.buildVars();
  this.propsMain = new Props(this, { lockable: true, select: function (n) { self.vsel = [n]; self.vAnchor = n; self.refreshVars(); }, list: function () { return self.shownVars(); } });
  this.paneEl = { review: rev, results: resp, command: cmdw, vars: vars, props: this.propsMain.pane };
  /* narrow screens: Variables / Review / Properties as tabs under the Command window */
  var tabs = this.tabs = el('div', 'st-ptabs');
  [['Variables', 'vars'], ['Review', 'review'], ['Properties', 'props']].forEach(function (t) {
    var b = btn(t[0], 'st-ptab'); b.dataset.p = t[1];
    b.addEventListener('click', function () { self.showPane(t[1]); });
    tabs.appendChild(b);
  });
  var body = this.body = el('div', 'st-body');
  w.appendChild(body);
  /* status bar: the working directory, CAP NUM OVR */
  var sb = el('div', 'st-status');
  this.cwdEl = sb.appendChild(el('span', 'st-cwd', 'C:\\Users\\student\\Documents'));
  var keys = el('span', 'st-keys'); keys.innerHTML = '<span>CAP</span><span class="on">NUM</span><span>OVR</span>'; sb.appendChild(keys);
  w.appendChild(sb);
  this.layer = el('div', 'st-layer'); w.appendChild(this.layer);
  /* the window keeps its size, as a program window does: Results, Review and Variables scroll inside it;
     the grip at the bottom edge makes it taller or shorter (remembered), a double click restores the default */
  var grip = this.grip = el('div', 'st-grip'); grip.title = 'Drag to change the window height (double-click: default height)';
  grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'horizontal'); grip.setAttribute('aria-label', 'Window height');
  w.appendChild(grip);
  var sh = store.get('winh'); if (sh && sh > 200) w.style.setProperty('--st-h', sh + 'px');
  grip.addEventListener('pointerdown', function (ev) {
    if (w.classList.contains('st-full')) return;
    ev.preventDefault(); self.closeMenu();
    var y0 = ev.clientY, h0 = w.getBoundingClientRect().height, id = ev.pointerId;
    try { grip.setPointerCapture(id); } catch (e) {}
    function mv(e2) {
      var vh = window.innerHeight || 800, h = Math.round(Math.max(288, Math.min(vh - 8, h0 + e2.clientY - y0)));
      w.style.setProperty('--st-h', h + 'px');
    }
    function up() {
      grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
      store.set('winh', Math.round(w.getBoundingClientRect().height)); self.res.scrollTop = self.res.scrollHeight;
    }
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  grip.addEventListener('dblclick', function () { w.style.removeProperty('--st-h'); store.set('winh', 0); });
  /* Window menu shortcuts (Ctrl+1 … Ctrl+5, Ctrl+8 Data Editor, Ctrl+9 Do-file Editor) while the focus is in the window */
  w.addEventListener('keydown', function (ev) {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey) return;
    var k = { '1': 'command', '2': 'results', '3': 'review', '4': 'vars', '5': 'props' }[ev.key];
    if (k) { ev.preventDefault(); if (k === 'results') { self.res.focus(); self.setActive('results'); } else self.showDockPane(k); }
    else if (ev.key === '8') { ev.preventDefault(); self.openData('edit'); }
    else if (ev.key === '9') { ev.preventDefault(); self.openDo(); }
  });
  this.buildDock();
  this.host.appendChild(w);
  /* events */
  inp.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); self.submit(); }
    else if (ev.key === 'PageUp' || ev.key === 'ArrowUp') { ev.preventDefault(); self.recall(-1); }
    else if (ev.key === 'PageDown' || ev.key === 'ArrowDown') { ev.preventDefault(); self.recall(1); }
    else if (ev.key === 'Tab' && !ev.shiftKey) { if (self.complete()) ev.preventDefault(); }
    else if (ev.key === 'Escape') { inp.value = ''; }
  });
  inp.addEventListener('focus', function () { self.target = inp; });
  up.addEventListener('click', function () { self.recall(-1); inp.focus(); });
  dn.addEventListener('click', function () { self.recall(1); inp.focus(); });
  go.addEventListener('click', function () { self.submit(); });
  document.addEventListener('click', function (ev) { if (self.menuBox && !self.menuBox.contains(ev.target)) self.closeMenu(); if (self.ctxBox && !self.ctxBox.contains(ev.target)) self.closeCtx(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (self.ctxBox) { self.closeCtx(); return; }
    if (self.menuBox) { self.closeMenu(); return; }
    if (self.w.classList.contains('st-full') && self.o.onEsc && self.o.onEsc()) return;
    if (self.w.classList.contains('st-full') && !self.layer.firstChild) self.fullScreen(false);
  });
  /* a menu floats over the page, so it closes when the page scrolls or the window changes size, as in Windows */
  window.addEventListener('scroll', function () { if (self.menuBox) self.closeMenu(); }, { passive: true });
  window.addEventListener('resize', function () { if (self.menuBox) self.closeMenu(); });
  this.target = inp;
  this.welcome();
  this.refreshVars();
  this.fit();
  if (window.ResizeObserver) new ResizeObserver(function () { self.fit(); }).observe(w);
  else window.addEventListener('resize', function () { self.fit(); });
};
Win.prototype.fit = function () {
  var wd = (this.w.clientWidth || 800) - (this.sideW || 0), was = this.w.classList.contains('st-narrow'), nar = wd < 760;
  this.w.classList.toggle('st-narrow', nar);
  this.w.classList.toggle('st-tiny', wd < 480);
  if (nar && !this.pane) this.showPane('vars');
  if (nar !== was && this.dock) { if (nar) { this.slideIn(); this.dragCancel(); } this.renderDock(); }
};
Win.prototype.showPane = function (p) {
  this.pane = p;
  this.w.setAttribute('data-pane', p);
  var bs = this.tabs.querySelectorAll('.st-ptab');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.p === p);
  if (this.narrowHold && this.w.classList.contains('st-narrow')) { clear(this.narrowHold).appendChild(this.paneEl[p]); if (p === 'review') this.renderReview(true); }
};
Win.prototype.welcome = function () {
  /* start-up banner of the simulator (not Stata's own banner: this is not Stata) */
  clear(this.res);
  var L = ['  ____  _        _   _          _     ', ' / ___|| |_ __ _| |_| |    __ _| |__  ', ' \\___ \\| __/ _` | __| |   / _` | \'_ \\   a simulator for practising Stata 13 commands',
    '  ___) | || (_| | |_| |__| (_| | |_) |  open source (MIT), not affiliated with StataCorp LLC', ' |____/ \\__\\__,_|\\__|_____\\__,_|_.__/   Stata is a registered trademark of StataCorp', ''];
  this.printLines(L, 'st-ban');
  this.printLines(['(commands are computed on the embedded data; what the simulator cannot do, it says in a note)', ''], 'st-note');
};
Win.prototype.printLines = function (lines, cls) {
  var f = document.createDocumentFragment();
  lines.forEach(function (s) { var sp = el('span', cls || null, s); f.appendChild(sp); f.appendChild(document.createTextNode('\n')); });
  this.res.appendChild(f);
  while (this.res.childNodes.length > 6000) { this.res.removeChild(this.res.firstChild); this.res.removeChild(this.res.firstChild); }
  this.res.scrollTop = this.res.scrollHeight;
};
Win.prototype.printRes = function (r) {
  this.printLines(r.echo, 'st-in');
  var f = document.createDocumentFragment();
  r.out.forEach(function (o) {
    var sp = el('span', o.c === 'err' || o.c === 'rc' ? 'st-err' : o.c === 'note' && /^\((the simulator|simulator|of matrices|tabstat|mvtest|run a)/.test(o.s) ? 'st-note' : null, o.s);
    f.appendChild(sp); f.appendChild(document.createTextNode('\n'));
  });
  f.appendChild(document.createTextNode('\n'));
  this.res.appendChild(f);
  this.res.scrollTop = this.res.scrollHeight;
};
/* run one command (src: cmd, dialog, review, do, model) */
Win.prototype.exec = function (cmd, src, quiet) {
  var r = this.s.run(cmd);
  if (!quiet) this.printRes(r);
  if (src !== 'do' && src !== 'model') this.addReview(cmd, r.rc);
  if (r.graph) this.showGraph(r.graph);
  if (r.open) this.handleOpen(r.open);
  this.refreshVars();
  if (this.o.onResult && src !== 'model') this.o.onResult(r, src);
  return r;
};
Win.prototype.submit = function () {
  var c = this.cmd.value;
  if (!c.trim()) return;
  this.hist.push(c); this.hpos = this.hist.length;
  this.cmd.value = '';
  this.exec(c, 'cmd');
};
Win.prototype.recall = function (d) {
  if (!this.hist.length) return;
  this.hpos = Math.max(0, Math.min(this.hist.length, this.hpos + d));
  this.cmd.value = this.hpos < this.hist.length ? this.hist[this.hpos] : '';
  var n = this.cmd.value.length; try { this.cmd.setSelectionRange(n, n); } catch (e) {}
};
Win.prototype.complete = function () {
  var v = this.cmd.value, pos = this.cmd.selectionStart, pre = v.slice(0, pos), m = /[A-Za-z_][A-Za-z0-9_]*$/.exec(pre);
  if (!m) return false;
  var hits = this.s.ds.vars.filter(function (x) { return x.name.indexOf(m[0]) === 0; });
  if (hits.length !== 1) return !!hits.length;
  var name = hits[0].name;
  this.cmd.value = pre.slice(0, pre.length - m[0].length) + name + ' ' + v.slice(pos);
  var p = pos - m[0].length + name.length + 1; try { this.cmd.setSelectionRange(p, p); } catch (e) {}
  return true;
};
Win.prototype.insert = function (txt) {
  var t = this.target && document.body.contains(this.target) ? this.target : this.cmd;
  var v = t.value, a = t.selectionStart, b = t.selectionEnd;
  if (a === null || a === undefined) { a = b = v.length; }
  var pre = v.slice(0, a), sep = pre && !/\s$/.test(pre) ? ' ' : '';
  if (t.dataset && t.dataset.single) { t.value = txt; }
  else { t.value = pre + sep + txt + ' ' + v.slice(b); }
  var p = t.dataset && t.dataset.single ? txt.length : (pre + sep + txt + ' ').length;
  try { t.focus({ preventScroll: true }); t.setSelectionRange(p, p); } catch (e) { try { t.focus(); } catch (e2) {} }
  if (t.onStInput) t.onStInput();
};
/* the used range of a worksheet, as the Import Excel dialog shows it (A1:F28) */
Win.prototype.sheetRange = function (file, name) {
  var wb = this.s.findWorkbook(file); if (!wb) return '';
  var sh = wb.sheets.filter(function (x) { return x.name === name; })[0]; if (!sh) return '';
  var cols = this.s.sheetCols(wb, sh), n = cols.length, c = '';
  while (n > 0) { var m = (n - 1) % 26; c = String.fromCharCode(65 + m) + c; n = Math.floor((n - 1) / 26); }
  return 'A1:' + c + sh.rows;
};
Win.prototype.addReview = function (cmd, rc) {
  this.rev.push({ n: ++this.revN, cmd: cmd, rc: rc || 0, sel: false });
  this.renderReview(true);
};
Win.prototype.reviewVisible = function () {
  var f = (this.revFilter.value || '').toLowerCase(), he = this.revHideErr;
  return this.rev.filter(function (r) { return (!he || !r.rc) && (!f || r.cmd.toLowerCase().indexOf(f) >= 0); });
};
Win.prototype.renderReview = function (toEnd) {
  var self = this, l = clear(this.revList), vis = this.reviewVisible();
  vis.forEach(function (it) {
    var row = el('div', 'st-ritem' + (it.rc ? ' st-rerr' : '') + (it.sel ? ' on' : ''));
    row.setAttribute('role', 'option'); row.setAttribute('aria-selected', it.sel ? 'true' : 'false');
    row.appendChild(el('span', 'st-rno', String(it.n)));
    row.appendChild(el('span', 'st-rcmd', it.cmd));
    row.appendChild(el('span', 'st-rc', it.rc ? String(it.rc) : ''));
    row.title = 'Click: command into the Command window · double-click: run · right-click (long press): Delete, Do Selected…';
    row.addEventListener('click', function (ev) { self.reviewClick(it, ev); });
    row.addEventListener('dblclick', function () { self.exec(it.cmd, 'review'); });
    row.addEventListener('contextmenu', function () { if (!it.sel) { self.rev.forEach(function (r) { r.sel = false; }); it.sel = true; self.revAnchor = it; self.renderReview(); } });
    var tm = null, sx = 0, sy = 0;
    row.addEventListener('touchstart', function (ev) {
      var t = ev.touches[0]; sx = t.clientX; sy = t.clientY;
      tm = setTimeout(function () { tm = 'long'; if (!it.sel) { self.rev.forEach(function (r) { r.sel = false; }); it.sel = true; self.renderReview(); } self.reviewMenu(sx, sy); }, 550);
    }, { passive: true });
    row.addEventListener('touchmove', function (ev) { var t = ev.touches[0]; if (tm && tm !== 'long' && (Math.abs(t.clientX - sx) > 8 || Math.abs(t.clientY - sy) > 8)) { clearTimeout(tm); tm = null; } }, { passive: true });
    row.addEventListener('touchend', function (ev) { if (tm === 'long') ev.preventDefault(); else if (tm) clearTimeout(tm); tm = null; });
    l.appendChild(row);
  });
  if (!vis.length && this.rev.length) l.appendChild(el('p', 'st-empty', '(no command matches the filter)'));
  if (toEnd) l.scrollTop = l.scrollHeight;
};
Win.prototype.reviewClick = function (it, ev) {
  var vis = this.reviewVisible();
  if (ev.shiftKey && this.revAnchor) {
    var a = vis.indexOf(this.revAnchor), b = vis.indexOf(it);
    if (a >= 0 && b >= 0) { this.rev.forEach(function (r) { r.sel = false; }); for (var i = Math.min(a, b); i <= Math.max(a, b); i++) vis[i].sel = true; }
  } else if (ev.ctrlKey || ev.metaKey) { it.sel = !it.sel; this.revAnchor = it; }
  else { this.rev.forEach(function (r) { r.sel = false; }); it.sel = true; this.revAnchor = it; this.cmd.value = it.cmd; this.target = this.cmd; }
  this.renderReview();
  try { this.revList.focus({ preventScroll: true }); } catch (e) {}
};
Win.prototype.reviewSel = function () { var vis = this.reviewVisible(); return vis.filter(function (r) { return r.sel; }); };
Win.prototype.reviewSelectAll = function () { this.reviewVisible().forEach(function (r) { r.sel = true; }); this.renderReview(); };
Win.prototype.reviewDelete = function (list) {
  list = list || this.reviewSel();
  if (!list.length) return;
  this.rev = this.rev.filter(function (r) { return list.indexOf(r) < 0; });
  this.renderReview();
};
Win.prototype.reviewText = function (list) { return list.map(function (r) { return r.cmd; }).join('\n'); };
Win.prototype.reviewMenu = function (x, y) {
  var self = this; this.closeMenu(); this.closeCtx();
  var sel = this.reviewSel(), has = sel.length > 0, any = this.rev.length > 0;
  var box = this.ctxBox = el('div', 'st-menu st-ctx'); box.setAttribute('role', 'menu');
  function copy(t) { try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) {} self.clip = t; }
  var items = [
    ['Cut', has, function () { copy(self.reviewText(sel)); self.reviewDelete(sel); }],
    ['Copy', has, function () { copy(self.reviewText(sel)); self.toast('Copied to the clipboard.'); }],
    ['Delete', has, function () { self.reviewDelete(sel); }],
    ['Select All', any, function () { self.reviewSelectAll(); }],
    ['Clear All', any, function () { self.rev = []; self.renderReview(); }],
    null,
    ['Do Selected', has, function () { self.runCommands(sel.map(function (r) { return r.cmd; })); }],
    ['Send to Do-file Editor', has, function () { self.openDo(); var ta = self.doText, t = self.reviewText(sel); ta.value = ta.value ? ta.value.replace(/\n?$/, '\n') + t : t; if (self.o.doDraft) store.set(self.o.doDraft, ta.value); }],
    null,
    ['Save All...', false], ['Save Selected...', false], null, ['Font...', false]
  ];
  items.forEach(function (it) {
    if (!it) { box.appendChild(el('div', 'st-msep')); return; }
    var b = el('button', 'st-mitem', it[0]); b.type = 'button'; b.setAttribute('role', 'menuitem');
    if (!it[1]) { b.disabled = true; b.classList.add('st-off'); }
    else b.addEventListener('click', function (ev) { ev.stopPropagation(); self.closeCtx(); it[2](); });
    box.appendChild(b);
  });
  this.w.appendChild(box);
  var wr = this.w.getBoundingClientRect();
  box.style.left = Math.max(0, x - wr.left) + 'px'; box.style.top = Math.max(0, y - wr.top) + 'px';
  var br = box.getBoundingClientRect();
  if (br.right > wr.right) box.style.left = Math.max(0, x - wr.left - br.width) + 'px';
  if (br.bottom > wr.bottom && y - wr.top - br.height > 0) box.style.top = (y - wr.top - br.height) + 'px';
  var f = box.querySelector('button:not([disabled])'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
};
Win.prototype.closeCtx = function () { if (this.ctxBox) { if (this.ctxBox.parentNode) this.ctxBox.parentNode.removeChild(this.ctxBox); this.ctxBox = null; } };
Win.prototype.reset = function () {
  this.closeAll();
  this.newSession();
  this.welcome();
  this.rev = []; this.renderReview();
  this.refreshVars();
  this.lastGraph = null;
};
Win.prototype.fullScreen = function (on) {
  var was = this.w.classList.contains('st-full');
  on = on === undefined ? !was : !!on;
  this.w.classList.toggle('st-full', on);
  document.documentElement.classList.toggle('st-noscroll', on);
  this.fsB.textContent = on ? 'Exit full screen' : 'Full screen';
  if (on !== was && this.o.onFull) this.o.onFull(on);
  this.fit();
};

/* ------------------------------------------------------------------ menus
   As in Windows: a menu opens under its title and each submenu beside the item that holds it, on click or after a
   short hover. Columns are only added or removed, never rebuilt, so a column scrolled down stays where it is while
   the mouse or the wheel passes over other items. The menu floats above the page (position: fixed), so the Stata
   window does not cut it; a column taller than the screen scrolls. Narrow windows: one column at a time, as wide as
   the window, with a back line. */
Win.prototype.openMenu = function (m, anchor) {
  if (this.menuBox && this.menuTop === m[0]) { this.closeMenu(); return; }
  this.closeMenu(); this.closeCtx();
  var box = this.menuBox = el('div', 'st-menu st-mbox');
  this.menuTop = m[0]; this.menuAnchor = anchor;
  box.addEventListener('click', function (ev) { ev.stopPropagation(); });
  this.w.appendChild(box);
  this.menuPath = [m]; this.menuCols = []; this.menuNarrow = null;
  this.renderMenu();
};
Win.prototype.setMenuPath = function (p) { if (!this.menuBox) return; this.menuPath = p; this.renderMenu(); };
Win.prototype.renderMenu = function () {
  var self = this, box = this.menuBox, narrow = this.w.classList.contains('st-narrow'), path = this.menuPath, cols = this.menuCols;
  if (!box) return;
  if (this.menuNarrow !== narrow) { clear(box); cols.length = 0; this.menuNarrow = narrow; }
  var from = narrow ? path.length - 1 : 0, k = 0;
  /* the columns that still show the same submenu stay as they are; only the highlighted item changes */
  while (k < cols.length && cols[k].lv === from + k && path[from + k] === cols[k].node) k++;
  while (cols.length > k) { var c = cols.pop(); if (c.ul.parentNode) c.ul.parentNode.removeChild(c.ul); }
  cols.forEach(function (c) {
    for (var i = 0; i < c.items.length; i++) c.items[i].li.classList.toggle('on', path[c.lv + 1] === c.items[i].it);
  });
  for (var lv = from + k; lv < path.length; lv++) {
    var col = this.menuColumn(lv, narrow);
    box.appendChild(col.ul); cols.push(col);
    this.placeColumn(col, cols[cols.length - 2], narrow);
  }
};
Win.prototype.menuColumn = function (lv, narrow) {
  var self = this, path = this.menuPath, node = path[lv], ul = el('ul', 'st-mcol'), items = [];
  ul.setAttribute('role', 'menu');
  if (narrow && lv > 0) {
    var back = el('li', 'st-mback', '‹ ' + path.slice(0, lv + 1).map(function (x) { return x[0]; }).join(' › '));
    back.addEventListener('click', function () { self.setMenuPath(self.menuPath.slice(0, lv)); });
    ul.appendChild(back);
  }
  (node[1] || []).forEach(function (it) {
    var full = path.slice(0, lv + 1).map(function (x) { return x[0]; }).concat([it[0]]).join('>');
    var sub = it.length > 1 && it[1].length, act = MENU_ACT[full];
    var li = el('li', 'st-mi' + (sub ? ' st-msub' : '') + (!sub && !act ? ' st-moff' : '') + (path[lv + 1] === it ? ' on' : ''), it[0]);
    li.setAttribute('role', 'menuitem');
    if (sub) li.setAttribute('aria-haspopup', 'true');
    if (!sub && !act) li.setAttribute('aria-disabled', 'true');
    if (MENU_KEY[full]) li.appendChild(el('span', 'st-mkey', MENU_KEY[full]));
    li.addEventListener('click', function () {
      clearTimeout(self.menuTimer);
      if (sub) { if (self.menuPath[lv + 1] !== it) self.setMenuPath(self.menuPath.slice(0, lv + 1).concat([it])); return; }
      if (!act) { self.toast('The simulator does not have this dialog – type the command in the Command window.'); return; }
      self.closeMenu();
      self.menuAction(act);
    });
    if (!narrow) li.addEventListener('pointerenter', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      clearTimeout(self.menuTimer);
      self.menuTimer = setTimeout(function () {
        var p = self.menuPath;
        if (!self.menuBox || p[lv] !== node) return;
        if (sub) { if (p[lv + 1] !== it) self.setMenuPath(p.slice(0, lv + 1).concat([it])); }
        else if (p.length > lv + 1) self.setMenuPath(p.slice(0, lv + 1));
      }, 260);
    });
    ul.appendChild(li); items.push({ li: li, it: it });
  });
  return { lv: lv, node: node, ul: ul, items: items };
};
/* fixed position of a column in the viewport; a submenu next to its item, moved up or to the left when it would leave the screen */
Win.prototype.placeColumn = function (col, prev, narrow) {
  var ul = col.ul, vw = window.innerWidth || document.documentElement.clientWidth, vh = window.innerHeight || document.documentElement.clientHeight;
  var mb = this.mb.getBoundingClientRect(), wr = this.w.getBoundingClientRect(), left, top;
  if (narrow) {
    left = Math.max(0, wr.left); top = Math.max(0, mb.bottom);
    ul.style.width = Math.min(wr.width, vw - left) + 'px';
    ul.style.left = left + 'px'; ul.style.top = top + 'px';
    ul.style.maxHeight = Math.max(160, vh - top - 6) + 'px';
    return;
  }
  if (!prev) { var ar = this.menuAnchor.getBoundingClientRect(); left = ar.left; top = ar.bottom; }
  else {
    var pr = prev.ul.getBoundingClientRect(), parent = null;
    for (var i = 0; i < prev.items.length; i++) if (prev.items[i].it === col.node) parent = prev.items[i].li;
    var ir = parent ? parent.getBoundingClientRect() : pr;
    left = pr.right - 2; top = ir.top - 4;
  }
  ul.style.left = left + 'px'; ul.style.top = top + 'px'; ul.style.maxHeight = (vh - 8) + 'px';
  var r = ul.getBoundingClientRect();
  if (r.bottom > vh - 4) top = Math.max(4, vh - 4 - r.height);
  if (r.right > vw - 4) left = prev ? Math.max(4, prev.ul.getBoundingClientRect().left - r.width + 2) : Math.max(4, vw - 4 - r.width);
  ul.style.left = left + 'px'; ul.style.top = top + 'px';
};
Win.prototype.closeMenu = function () {
  clearTimeout(this.menuTimer);
  if (this.menuBox) { if (this.menuBox.parentNode) this.menuBox.parentNode.removeChild(this.menuBox); this.menuBox = null; this.menuTop = null; this.menuCols = []; }
};
Win.prototype.menuAction = function (act) {
  if (act === '@do') return this.openDo();
  if (act === '@browse') return this.openData('browse');
  if (act === '@edit') return this.openData('edit');
  if (act === '@varman') return this.openVM();
  if (act === '@props') return this.showDockPane('props');
  if (act === '@prefs') return this.openPrefs();
  if (act.indexOf('@layout:') === 0) return this.loadLayout(act.slice(8));
  if (act === '@clearres') { clear(this.res); return; }
  if (act === '@dofile') return this.openDo();
  if (act === '@graph') return this.openGraph();
  if (act === '@results') { this.res.focus(); this.setActive('results'); return; }
  if (act === '@command') return this.showDockPane('command');
  if (act === '@review') return this.showDockPane('review');
  if (act === '@vars') return this.showDockPane('vars');
  if (act === '@about') { this.toast('StatLab ' + (S.VERSION || '') + ' – an independent, open-source simulator for practising statistics commands (MIT License). Not affiliated with StataCorp LLC.'); return; }
  this.openDialog(act);
};
Win.prototype.toast = function (msg) {
  var t = el('div', 'st-toast', msg); this.w.appendChild(t);
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3200);
};

/* ------------------------------------------------------------------ inner windows */
Win.prototype.panel = function (title, cls, onClose) {
  /* a separate (nondocking) window: title bar with the window's icon and the Minimize, Maximize and Close buttons;
     it moves by its title bar and changes size by its edges and corners */
  var self = this, p = el('div', 'st-iwin ' + (cls || ''));
  p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', title);
  var h = el('div', 'st-ititle'), ic = el('span', 'st-wic');
  ic.innerHTML = /st-gwin/.test(cls) ? TB_ICON.graph : /st-fwin/.test(cls) ? TB_ICON.dofile : /st-vmwin/.test(cls) ? TB_ICON.varman : /st-dwin/.test(cls) ? TB_ICON.dedit : TB_ICON.viewer;
  var t = el('span', 'st-ittl', title); h.appendChild(ic); h.appendChild(t);
  var caps = el('span', 'st-caps');
  var mn = btn('', 'st-cap st-capmin', 'Minimize'), mx = btn('', 'st-cap st-capmax', 'Maximize'), x = btn('', 'st-x st-cap st-capx', 'Close');
  mn.innerHTML = '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M1 5.5h8" stroke="currentColor"/></svg>';
  mx.innerHTML = '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor"/></svg>';
  x.innerHTML = X_SVG; mn.setAttribute('aria-label', 'Minimize'); mx.setAttribute('aria-label', 'Maximize'); x.setAttribute('aria-label', 'Close');
  caps.appendChild(mn); caps.appendChild(mx); caps.appendChild(x); h.appendChild(caps);
  p.appendChild(h);
  var b = el('div', 'st-ibody'); p.appendChild(b);
  x.addEventListener('click', function () { self.closePanel(p); if (onClose) onClose(); });
  mx.addEventListener('click', function () { p.classList.remove('st-minw'); p.classList.toggle('st-max'); self.front(p); });
  mn.addEventListener('click', function () { p.classList.remove('st-max'); p.classList.toggle('st-minw'); self.placeMin(); });
  h.addEventListener('dblclick', function (ev) { if (ev.target.closest('button')) return; if (p.classList.contains('st-minw')) { p.classList.remove('st-minw'); self.placeMin(); } else p.classList.toggle('st-max'); });
  p.addEventListener('pointerdown', function () { self.front(p, true); });
  this.layer.appendChild(p);
  this.w.classList.add('st-haslayer');
  this.front(p);
  this.movable(p, h);
  resizable(p, this.layer);
  return { root: p, body: b, title: t };
};
/* the menu bar of a separate window (Do-file Editor, Graph, Data Editor): the names as in Stata 13 */
Win.prototype.imenu = function (names) {
  var self = this, m = el('div', 'st-imenu');
  names.forEach(function (n) { var b = el('button', 'st-imi', n); b.type = 'button'; b.addEventListener('click', function () { self.toast('The simulator does not have the menu “' + n + '” of this window.'); }); m.appendChild(b); });
  return m;
};
/* bring a separate window or a dialog to the front (z-order); while a pointer is down only the z-index changes */
Win.prototype.front = function (p, noMove) {
  this.zTop = (this.zTop || 10) + 1;
  p.style.zIndex = String(this.zTop);
  if (!noMove && p.parentNode === this.layer && p !== this.layer.lastChild) this.layer.appendChild(p);
};
Win.prototype.placeMin = function () {
  var ms = this.layer.querySelectorAll('.st-iwin.st-minw');
  for (var i = 0; i < ms.length; i++) { ms[i].style.setProperty('--st-minx', (i * 12.5) + 'rem'); }
};
Win.prototype.closePanel = function (p) {
  if (p && p.parentNode) p.parentNode.removeChild(p);
  if (!this.layer.firstChild) this.w.classList.remove('st-haslayer');
};
Win.prototype.closeAll = function () { clear(this.layer); this.w.classList.remove('st-haslayer'); this.dataWin = this.vmWin = this.graphWin = this.doWin = null; };
Win.prototype.showGraph = function (g) {
  this.lastGraph = g;
  this.openGraph();
};
Win.prototype.openGraph = function () {
  var self = this;
  if (!this.graphWin) {
    /* Graph window: menu File Edit Object Graph Tools Help, a toolbar, a tab "Graph" */
    var gw = this.graphWin = this.panel('Graph - Graph', 'st-gwin', function () { self.graphWin = null; });
    var gb = gw.body; gb.classList.add('st-gbody');
    gw.root.insertBefore(this.imenu(['File', 'Edit', 'Object', 'Graph', 'Tools', 'Help']), gb);
    var gtab = el('div', 'st-itabs'); gtab.appendChild(el('span', 'st-itab on', 'Graph')); gw.root.insertBefore(gtab, gb);
    gw.canvas = el('div', 'st-gcanvas'); gb.appendChild(gw.canvas);
  }
  var b = clear(this.graphWin.canvas);
  if (!this.lastGraph) { b.appendChild(el('p', 'st-empty', '(no graph drawn yet)')); return; }
  b.innerHTML = S.graph.render(this.lastGraph);
  var svg = b.querySelector('svg'); if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'graph'); }
  this.front(this.graphWin.root); this.graphWin.root.classList.remove('st-minw');
};
Win.prototype.openDo = function (text) {
  var self = this;
  if (!this.doWin) {
    /* Do-file Editor of Stata 13: menu File Edit View Project Tools, toolbar (Execute (do) at its end), a tab per file,
       line numbers, status bar Line/Col */
    var p = this.doWin = this.panel('Do-file Editor - Untitled.do', 'st-fwin', function () { self.doWin = null; });
    p.root.insertBefore(this.imenu(['File', 'Edit', 'View', 'Project', 'Tools']), p.body);
    var bar = el('div', 'st-dobar');
    ['New', 'Open', 'Save', 'Print', '|', 'Find', '|', 'Cut', 'Copy', 'Paste', '|', 'Undo', 'Redo'].forEach(function (n) {
      if (n === '|') { bar.appendChild(el('span', 'st-tsep')); return; }
      var d = btn('', 'st-tool st-ticon', n); d.setAttribute('aria-label', n); d.disabled = true; d.innerHTML = DO_ICON[n] || ''; bar.appendChild(d);
    });
    bar.appendChild(el('span', 'st-tsep'));
    var run = btn('', 'st-tool st-ticon st-do', 'Execute (do) – runs the whole do-file or the selected lines (Ctrl+D)'); run.setAttribute('aria-label', 'Execute (do)'); run.innerHTML = DO_ICON.Do;
    bar.appendChild(run); bar.appendChild(el('span', 'st-dohint', 'Selected lines run on their own; /// joins lines, * and // are comments.'));
    var dtab = el('div', 'st-itabs'); dtab.appendChild(el('span', 'st-itab on', 'Untitled.do'));
    var ed = el('div', 'st-doed'), gut = el('pre', 'st-dogut', '1');
    var ta = this.doText = noAuto(el('textarea', 'st-dotext')); ta.rows = 10; ta.wrap = 'off';
    var stat = el('div', 'st-destatus'); stat.appendChild(el('span', 'st-dready', 'Ready')); var lc = el('span', null, 'Line: 1, Col: 0'); stat.appendChild(lc);
    var ks = el('span', 'st-keys'); ks.innerHTML = '<span>CAP</span><span class="on">NUM</span><span>OVR</span>'; stat.appendChild(ks);
    var syncG = function () {
      var n = ta.value.split('\n').length, t = []; for (var i = 1; i <= n; i++) t.push(i); gut.textContent = t.join('\n'); gut.scrollTop = ta.scrollTop;
      var a = ta.selectionStart || 0, before = ta.value.slice(0, a), ln = before.split('\n').length, col = a - before.lastIndexOf('\n') - 1;
      lc.textContent = 'Line: ' + ln + ', Col: ' + col;
    };
    ['input', 'scroll', 'keyup', 'click', 'select'].forEach(function (e) { ta.addEventListener(e, syncG); });
    ed.appendChild(gut); ed.appendChild(ta);
    ta.value = this.o.doDraft ? (store.get(this.o.doDraft) || '') : '';
    ta.addEventListener('input', function () { if (self.o.doDraft) store.set(self.o.doDraft, ta.value); });
    ta.addEventListener('focus', function () { self.target = ta; });
    ta.addEventListener('keydown', function (ev) { if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'd' || ev.key === 'D')) { ev.preventDefault(); self.runDo(); } });
    run.addEventListener('click', function () { self.runDo(); });
    p.body.appendChild(bar); p.body.appendChild(dtab); p.body.appendChild(ed); p.body.appendChild(stat);
    this.doSync = syncG;
  }
  if (text !== undefined) this.doText.value = text;
  if (this.doSync) this.doSync();
  this.front(this.doWin.root); this.doWin.root.classList.remove('st-minw');
};
Win.prototype.runDo = function () {
  var ta = this.doText, txt = ta.value, a = ta.selectionStart, b = ta.selectionEnd;
  if (a !== b && a !== null) {
    var s0 = txt.lastIndexOf('\n', a - 1) + 1, e0 = txt.indexOf('\n', b - 1); if (e0 < 0) e0 = txt.length;
    txt = txt.slice(s0, e0);
  }
  var lines = txt.replace(/\r/g, '').split('\n'), cmds = [], buf = '', inBlock = false;
  lines.forEach(function (l) {
    if (inBlock) { var k = l.indexOf('*/'); if (k < 0) return; l = l.slice(k + 2); inBlock = false; }
    var bb = l.indexOf('/*'); if (bb >= 0 && l.indexOf('*/', bb) < 0) { l = l.slice(0, bb); inBlock = true; }
    var m = /\s*\/\/\/.*$/.exec(l); if (m) { buf += l.slice(0, m.index) + ' '; return; }
    cmds.push(buf + l); buf = '';
  });
  if (buf) cmds.push(buf);
  this.runCommands(cmds);
};
/* run commands as Stata runs a do-file: one "do" line in Review, stop at the first error */
Win.prototype.runCommands = function (cmds) {
  this.printLines(['. do "' + TMP + '"', ''], 'st-in');
  this.addReview('do "' + TMP + '"', 0);
  var rc = 0;
  for (var i = 0; i < cmds.length; i++) {
    var c = cmds[i].replace(/\t/g, ' ');
    if (!c.trim()) { continue; }
    if (/^\s*(\*|\/\/)/.test(c)) { this.printLines(['. ' + c.trim()], 'st-in'); continue; }
    var r = this.exec(c.trim(), 'do');
    if (r.rc) { rc = r.rc; break; }
  }
  this.printLines(['end of do-file', ''], null);
  if (rc) { this.printLines(['r(' + rc + ');', ''], 'st-err'); var last = this.rev[this.rev.length - 1]; if (last) { last.rc = rc; this.renderReview(true); } }
  else { this.printLines([''], null); }
};
Win.prototype.handleOpen = function (o) {
  if (o.win === 'browse') this.openData(o.edit ? 'edit' : 'browse', o.vars || '');
  else if (o.win === 'dofile') this.openDo();
  else if (o.win === 'dialog') {
    var n = DB_NAME[o.name] || null;
    if (n) this.openDialog(n); else this.toast('The simulator does not have the dialog “' + o.name + '”.');
  }
};

/* ------------------------------------------------------------------ dialogs */
Win.prototype.openDialog = function (name, parent, init) {
  var spec = DLG[name];
  if (!spec) { this.toast('The simulator does not have this dialog.'); return; }
  if (spec.open === 'browse') return this.openData('browse');
  new Dlg(this, name, spec, parent, init);
};
function Dlg(win, name, spec, parent, init) {
  var self = this;
  this.win = win; this.name = name; this.spec = spec; this.parent = parent;
  this.v = init ? JSON.parse(JSON.stringify(init)) : (spec.child ? {} : JSON.parse(JSON.stringify(win.dlgState[name] || {})));
  this.defaults();
  this.tab = 0;
  var wrap = this.wrap = el('div', 'st-dlgwrap');
  var box = this.box = el('div', 'st-dlg');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  var title = name === 'twplot' && parent ? 'Plot ' + (parent.plotIndex + 1) : (name === 'testspec' && parent ? 'Specification ' + (parent.plotIndex + 1) : spec.title);
  box.setAttribute('aria-label', title);
  var tb = el('div', 'st-dtitle'); tb.appendChild(el('span', null, title));
  var x = btn('×', 'st-x', 'Close'); x.addEventListener('click', function () { self.close(); }); tb.appendChild(x);
  box.appendChild(tb);
  var tabs = spec.tabs;
  if (tabs.length > 1 || tabs[0][0]) {
    var tr = this.tabRow = el('div', 'st-dtabs'); tr.setAttribute('role', 'tablist');
    tabs.forEach(function (t, i) {
      var b = el('button', 'st-dtab', t[0]); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { self.tab = i; self.render(); });
      tr.appendChild(b);
    });
    box.appendChild(tr);
  }
  this.bodyEl = el('div', 'st-dbody'); box.appendChild(this.bodyEl);
  this.msg = el('div', 'st-dmsg'); this.msg.setAttribute('role', 'alert'); box.appendChild(this.msg);
  var ft = el('div', 'st-dfoot'), l = el('div', 'st-dleft'), r = el('div', 'st-dright');
  if (!spec.child && !spec.builtin) {
    var hb = btn('?', 'st-dsm', 'Help'), rb = btn('R', 'st-dsm', 'Reset'), cb = btn('⧉', 'st-dsm', 'Copy command – in the simulator it puts the command into the Command window');
    hb.addEventListener('click', function () { self.say('The simulator has no help.'); });
    rb.addEventListener('click', function () { self.v = {}; self.defaults(); self.render(); });
    cb.addEventListener('click', function () { var c = self.command(); if (c) { win.cmd.value = c; self.say('The command is in the Command window.'); } });
    l.appendChild(hb); l.appendChild(rb); l.appendChild(cb);
  }
  var ok = btn(spec.child ? 'Accept' : 'OK', 'st-dok'), ca = btn('Cancel'), su = btn('Submit');
  ok.addEventListener('click', function () { self.ok(true); });
  ca.addEventListener('click', function () { self.close(); });
  su.addEventListener('click', function () { self.ok(false); });
  r.appendChild(ok); r.appendChild(ca); if (!spec.child && !spec.noSubmit) r.appendChild(su);
  ft.appendChild(l); ft.appendChild(r); box.appendChild(ft);
  wrap.appendChild(box);
  win.layer.appendChild(wrap);
  win.w.classList.add('st-haslayer');
  win.front(wrap); win.movable(box, tb);
  this.render();
  setTimeout(function () { var f = box.querySelector('.st-dbody input:not([disabled]), .st-dbody select:not([disabled])'); if (f && !('ontouchstart' in window)) try { f.focus({ preventScroll: true }); } catch (e) {} }, 0);
  box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); self.close(); } else if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); self.ok(true); } });
}
Dlg.prototype.walk = function (fn) {
  function w(items) { items.forEach(function (c) { if (c[0] === 'group') w(c[3]); else if (c[0] === 'checkgroup') { fn(c); w(c[3]); } else fn(c); }); }
  this.spec.tabs.forEach(function (t) { w(t[1]); });
};
Dlg.prototype.defaults = function () {
  var v = this.v;
  this.walk(function (c) { var o = c[3] || {}; if (c[1] && v[c[1]] === undefined && o.def !== undefined) v[c[1]] = o.def; });
  if (this.name === 'importexcel' && v.file === undefined) {
    var f = (this.win.s.exFiles || [])[0];
    if (f) v.file = '';
  }
};
Dlg.prototype.say = function (m, bad) { this.msg.textContent = m || ''; this.msg.className = 'st-dmsg' + (bad ? ' st-dbad' : ''); };
Dlg.prototype.command = function () {
  var v = this.v;
  try {
    return this.spec.cmd(v, function (k, label) { if (v[k] === undefined || v[k] === null || String(v[k]).trim() === '') throw { msg: 'Fill in the field ' + label + '.' }; }, this.win);
  } catch (e) { if (e && e.msg) { this.say(e.msg, true); return null; } throw e; }
};
Dlg.prototype.ok = function (close) {
  var c = this.command();
  if (c === null || c === undefined || (!c && !this.spec.child)) return;
  if (this.spec.child) { this.parent.childDone(c, this.v); this.close(); return; }
  var self = this;
  if (this.name === 'importexcel' && this.win.s.ds.vars.length && !this.confirmed) {
    this.confirm('Data in memory have changed since last save. Do you want to continue and lose unsaved data?', function () { self.confirmed = true; self.ok(close); });
    return;
  }
  this.confirmed = false;
  this.win.dlgState[this.name] = JSON.parse(JSON.stringify(this.v));
  if (close) this.close();
  this.win.exec(c, 'dialog');
  if (!close) this.say('');
};
/* a Windows message box over the dialog (Stata's "Warning") */
Dlg.prototype.confirm = function (msg, yes) {
  var self = this, ov = el('div', 'st-mbwrap'), mb = el('div', 'st-mbox');
  mb.setAttribute('role', 'alertdialog'); mb.setAttribute('aria-label', 'Warning');
  mb.appendChild(el('div', 'st-dtitle', 'Warning'));
  var b = el('div', 'st-mbody'); b.appendChild(el('span', 'st-mbic', '⚠')); b.appendChild(el('span', null, msg)); mb.appendChild(b);
  var f = el('div', 'st-mbfoot'), y = btn('Yes', 'st-dok'), n = btn('No');
  y.addEventListener('click', function () { ov.parentNode.removeChild(ov); yes(); });
  n.addEventListener('click', function () { ov.parentNode.removeChild(ov); });
  f.appendChild(y); f.appendChild(n); mb.appendChild(f); ov.appendChild(mb);
  this.box.appendChild(ov);
  try { y.focus(); } catch (e) {}
};
Dlg.prototype.close = function () {
  if (this.wrap.parentNode) this.wrap.parentNode.removeChild(this.wrap);
  if (!this.win.layer.firstChild) this.win.w.classList.remove('st-haslayer');
  if (this.parent && this.parent.render) this.parent.render();
};
Dlg.prototype.render = function () {
  var self = this, b = clear(this.bodyEl), v = this.v;
  if (this.tabRow) for (var i = 0; i < this.tabRow.childNodes.length; i++) { var t = this.tabRow.childNodes[i]; t.classList.toggle('on', i === this.tab); t.setAttribute('aria-selected', i === this.tab ? 'true' : 'false'); }
  this.spec.tabs[this.tab][1].forEach(function (c) { var n = self.control(c); if (n) b.appendChild(n); });
  /* a list box (e.g. the subcommands of estat) shows its chosen item */
  var ls = b.querySelectorAll('select.st-flist');
  for (var j = 0; j < ls.length; j++) {
    var L = ls[j], n = L.options.length, ix = L.selectedIndex;
    if (!n || ix < 0 || L.scrollHeight <= L.clientHeight) continue;
    var rh = L.scrollHeight / n, y0 = ix * rh;
    if (y0 < L.scrollTop || y0 + rh > L.scrollTop + L.clientHeight) L.scrollTop = Math.max(0, y0 - (L.clientHeight - rh) / 2);
  }
};
/* redraw after a change; the dialog body and every list box stay scrolled where they were */
Dlg.prototype.rerender = function () {
  var y = this.bodyEl.scrollTop, keep = {}, ls = this.bodyEl.querySelectorAll('select.st-flist'), i;
  for (i = 0; i < ls.length; i++) keep[ls[i].getAttribute('data-k')] = ls[i].scrollTop;
  this.render();
  ls = this.bodyEl.querySelectorAll('select.st-flist');
  for (i = 0; i < ls.length; i++) { var k = ls[i].getAttribute('data-k'); if (keep[k] !== undefined) ls[i].scrollTop = keep[k]; }
  this.bodyEl.scrollTop = y;
};
Dlg.prototype.control = function (c) {
  var self = this, type = c[0], k = c[1], label = c[2], v = this.v, win = this.win;
  var o = (type === 'group' || type === 'checkgroup' ? c[4] : c[3]) || {};
  if (o.show && !o.show(v)) return null;
  var dis = !!(o.off || (o.dis && o.dis(v)));
  var row = el('div', 'st-f st-f-' + type + (o.half ? ' st-half' : '') + (o.inl ? ' st-inl' : '') + (o.ind ? ' st-ind' : ''));
  var id = 'stf' + (++uid);
  function lab(t) { if (!t) return; var L = el('label', 'st-fl', t); L.htmlFor = id; row.appendChild(L); }
  function text(cls, single) {
    var inp = noAuto(el('input', cls || 'st-fi')); inp.type = 'text'; inp.id = id;
    inp.value = v[k] === undefined || v[k] === null ? '' : v[k];
    if (single) inp.dataset.single = '1';
    if (o.aria) inp.setAttribute('aria-label', o.aria);
    inp.onStInput = function () { v[k] = inp.value; };
    inp.addEventListener('input', inp.onStInput);
    inp.addEventListener('focus', function () { win.target = inp; });
    if (dis) inp.disabled = true;
    return inp;
  }
  switch (type) {
    case 'group': {
      var g = el('fieldset', 'st-group' + (c[4] && c[4].half ? ' st-half' : '')); if (label) g.appendChild(el('legend', null, label));
      c[3].forEach(function (cc) { var n = self.control(cc); if (n) g.appendChild(n); });
      return g;
    }
    case 'checkgroup': {   /* CHECKBOX ... groupbox: a group box whose title is a check box */
      var g2 = el('fieldset', 'st-group'), lg = el('legend'), cb0 = el('input'); cb0.type = 'checkbox'; cb0.id = id; cb0.checked = !!v[k]; cb0.disabled = dis;
      cb0.addEventListener('change', function () { v[k] = cb0.checked; self.rerender(); });
      var L0 = el('label', 'st-fc' + (dis ? ' st-off' : '')); L0.htmlFor = id; L0.appendChild(cb0); L0.appendChild(document.createTextNode(' ' + label));
      lg.appendChild(L0); g2.appendChild(lg);
      c[3].forEach(function (cc) { var n = self.control(cc); if (n) g2.appendChild(n); });
      return g2;
    }
    case 'note': return label ? el('p', 'st-fnote', label) : null;
    case 'var': case 'vars': {
      lab(label);
      var line = el('div', 'st-fline'), inp = text('st-fi', type === 'var');
      var dd = btn('▾', 'st-dd', 'Choose a variable');
      if (dis) dd.disabled = true;
      dd.addEventListener('click', function () { self.pickVar(inp, type === 'var', dd); });
      line.appendChild(inp); line.appendChild(dd); row.appendChild(line);
      return row;
    }
    case 'text': case 'range': { lab(label); var it0 = text(); if (o.num) it0.inputMode = 'decimal'; row.appendChild(it0); return row; }
    case 'btns': {   /* a row of buttons; [label, key, child dialog]: without a child dialog the button is shown disabled; a set child shows " *" as in Stata */
      var br0 = el('div', 'st-btnrow');
      o.list.forEach(function (bd) {
        var on = bd[1] && v[bd[1]] && v[bd[1]].cmd, b0 = btn(bd[0] + (on ? ' *' : ''), 'st-create');
        if (!bd[2]) { b0.disabled = true; b0.title = 'The simulator does not have these settings.'; }
        else b0.addEventListener('click', function () { self.openChild(bd[1], bd[2], -1, v[bd[1]] ? v[bd[1]].v : null); });
        br0.appendChild(b0);
      });
      row.appendChild(br0); return row;
    }
    case 'coords': {   /* immediate plot coordinates: a list with Add..., Edit, Delete (gr_tw_plot.dlg) */
      lab(label);
      var cl = v[k] = v[k] || [], cbox = el('div', 'st-plots st-coords'); cbox.setAttribute('role', 'listbox');
      if (this.csel === undefined || this.csel >= cl.length) this.csel = cl.length - 1;
      cl.forEach(function (c, i) {
        var it = el('div', 'st-plot' + (i === self.csel ? ' on' : ''), c.cmd);
        it.addEventListener('click', function () { self.csel = i; self.rerender(); });
        it.addEventListener('dblclick', function () { self.csel = i; self.openChild(k, 'pci', i, c.v); });
        cbox.appendChild(it);
      });
      var cbs = el('div', 'st-plotbtns');
      [['Add...', function () { self.openChild(k, 'pci', -1, null); }], ['Edit', function () { if (cl[self.csel]) self.openChild(k, 'pci', self.csel, cl[self.csel].v); }],
       ['Delete', function () { if (cl[self.csel]) { cl.splice(self.csel, 1); self.rerender(); } }]].forEach(function (x) { var bb = btn(x[0]); bb.addEventListener('click', x[1]); cbs.appendChild(bb); });
      row.appendChild(cbox); row.appendChild(cbs); return row;
    }
    case 'exp': {
      lab(label);
      var l2 = el('div', 'st-fline'), i2 = text(); var cr = btn('Create...', 'st-create', 'Expression builder');
      cr.addEventListener('click', function () { new ExpBuilder(win, i2); });
      l2.appendChild(i2); l2.appendChild(cr); row.appendChild(l2); return row;
    }
    case 'num': {
      lab(label);
      var i3 = text('st-fi st-fnum'); i3.inputMode = 'decimal';
      if (v[k] === 'N') i3.value = String(win.s.ds.N || 1);
      if (v[k] === 'eN') i3.value = String(win.s.e ? win.s.e.N : 1);
      row.appendChild(i3); return row;
    }
    case 'check': {
      var cb = el('input'); cb.type = 'checkbox'; cb.id = id; cb.checked = !!v[k]; if (dis) cb.disabled = true;
      cb.addEventListener('change', function () { v[k] = cb.checked; self.rerender(); });
      var L = el('label', 'st-fc'); L.htmlFor = id; L.appendChild(cb); L.appendChild(document.createTextNode(' ' + label));
      if (dis) L.classList.add('st-off');
      row.appendChild(L); return row;
    }
    case 'radio': {
      if (label) row.appendChild(el('div', 'st-fl', label));
      var rg = el('div', 'st-radios' + (o.cols ? ' st-cols' : '')), hid = o.hide ? o.hide(v) : [];
      if (hid.indexOf(v[k]) >= 0) v[k] = o.def;
      o.opts.forEach(function (op) {
        if (hid.indexOf(op[0]) >= 0) return;
        var rid = 'stf' + (++uid), r = el('input'); r.type = 'radio'; r.name = id; r.id = rid; r.checked = (v[k] || '') === op[0];
        var off = dis || (o.offOpts || []).indexOf(op[0]) >= 0; if (off) r.disabled = true;
        r.addEventListener('change', function () { if (r.checked) { v[k] = op[0]; self.rerender(); } });
        var L2 = el('label', 'st-fc' + (off ? ' st-off' : '')); L2.htmlFor = rid; L2.appendChild(r); L2.appendChild(document.createTextNode(' ' + op[1]));
        rg.appendChild(L2);
      });
      row.appendChild(rg); return row;
    }
    case 'select': {
      lab(label);
      var s = el('select', o.list ? 'st-fs st-flist' : 'st-fs'); s.id = id;
      if (o.list) s.size = o.rows || Math.min(o.opts.length, 7);
      if (o.list) s.setAttribute('data-k', k);
      o.opts.forEach(function (op) { var e = el('option', null, op[1]); e.value = op[0]; if ((o.offOpts || []).indexOf(op[0]) >= 0) e.disabled = true; s.appendChild(e); });
      s.value = v[k] === undefined ? (o.def || '') : v[k];
      if (dis) s.disabled = true;
      s.addEventListener('change', function () { v[k] = s.value; self.rerender(); });
      row.appendChild(s); return row;
    }
    case 'file': {
      lab(label);
      var l3 = el('div', 'st-fline'), i4 = text('st-fi', true);
      var br = btn('Browse...', 'st-create');
      br.addEventListener('click', function () { self.pickFile(i4, br); });
      i4.addEventListener('change', function () { v[k] = i4.value; v.sheet = undefined; self.rerender(); });
      l3.appendChild(i4); l3.appendChild(br); row.appendChild(l3); return row;
    }
    case 'sheet': {
      lab(label);
      var wb = v.file ? win.s.findWorkbook(v.file) : null, s2 = el('select', 'st-fs'); s2.id = id;
      if (!wb) { s2.disabled = true; s2.appendChild(el('option', null, '')); }
      else {
        wb.sheets.forEach(function (sh) { var e = el('option', null, sh.name + ' ' + win.sheetRange(v.file, sh.name)); e.value = sh.name; s2.appendChild(e); });
        if (!v.sheet || !wb.sheets.some(function (sh) { return sh.name === v.sheet; })) { v.sheet = wb.sheets[0].name; v.range = win.sheetRange(v.file, v.sheet); }
        s2.value = v.sheet;
      }
      s2.addEventListener('change', function () { v.sheet = s2.value; v.range = win.sheetRange(v.file, v.sheet); self.rerender(); });
      row.appendChild(s2); return row;
    }
    case 'preview': {
      var wb2 = v.file ? win.s.findWorkbook(v.file) : null;
      row.appendChild(el('div', 'st-fl', label));
      var pv = el('div', 'st-preview');
      if (wb2) {
        var sh = wb2.sheets.filter(function (x) { return x.name === v.sheet; })[0] || wb2.sheets[0];
        var cols = win.s.sheetCols(wb2, sh), t = el('table', 'st-grid'), nr = Math.min(sh.rows, 12);
        var hr = el('tr'); hr.appendChild(el('th', 'st-obs', ''));
        cols.forEach(function (cc, j) { hr.appendChild(el('th', null, String.fromCharCode(65 + (j % 26)))); });
        t.appendChild(hr);
        for (var i = 0; i < nr; i++) {
          var tr2 = el('tr' , i === 0 && v.firstrow ? 'st-hrow' : null); tr2.appendChild(el('td', 'st-obs', String(i + 1)));
          cols.forEach(function (cc) { var x = cc.v[i]; tr2.appendChild(el('td', typeof x === 'number' ? 'st-n' : 'st-s', x === null || x === undefined ? '' : typeof x === 'number' ? String(+x.toPrecision(10)) : x)); });
          t.appendChild(tr2);
        }
        pv.appendChild(t);
      } else pv.appendChild(el('p', 'st-empty', '(choose a file – Browse...)'));
      row.appendChild(pv); return row;
    }
    case 'plots': {
      lab(label);
      var px = o || {}, pkey = k || 'plots', child = px.child || 'twplot', itemName = px.item || 'Plot';
      var list = v[pkey] = v[pkey] || [];
      var lb = el('div', 'st-plots'); lb.setAttribute('role', 'listbox');
      if (this.sel === undefined || this.sel >= list.length) this.sel = list.length - 1;
      list.forEach(function (p, i) {
        var it = el('div', 'st-plot' + (i === self.sel ? ' on' : '') + (p.off ? ' st-off' : ''), itemName + ' ' + (i + 1) + (p.off ? ' (disabled)' : '') + ':  (' + p.cmd + ')');
        it.addEventListener('click', function () { self.sel = i; self.rerender(); });
        it.addEventListener('dblclick', function () { self.sel = i; self.editPlot(i, pkey, child); });
        lb.appendChild(it);
      });
      var bs = el('div', 'st-plotbtns');
      var acts = { 'Create...': function () { self.editPlot(-1, pkey, child); }, 'Create': function () { self.editPlot(-1, pkey, child); }, 'Edit': function () { if (self.sel >= 0 && list[self.sel]) self.editPlot(self.sel, pkey, child); },
        'Disable': function () { if (list[self.sel]) { list[self.sel].off = true; self.rerender(); } }, 'Enable': function () { if (list[self.sel]) { list[self.sel].off = false; self.rerender(); } },
        'Move Up': function () { var i = self.sel; if (i > 0) { var t = list[i]; list[i] = list[i - 1]; list[i - 1] = t; self.sel--; self.rerender(); } },
        'Move Down': function () { var i = self.sel; if (i >= 0 && i < list.length - 1) { var t = list[i]; list[i] = list[i + 1]; list[i + 1] = t; self.sel++; self.rerender(); } } };
      (px.btns || ['Create...', 'Edit', 'Disable', 'Enable', 'Move Up', 'Move Down']).forEach(function (nm) {
        var bb = btn(nm); bb.addEventListener('click', acts[nm]); if (nm !== 'Create' && nm !== 'Create...' && !list.length) bb.disabled = true; bs.appendChild(bb);
      });
      row.appendChild(lb); row.appendChild(bs);
      if (px.note && !list.length) row.appendChild(el('p', 'st-fnote', px.note));
      return row;
    }
  }
  return null;
};
Dlg.prototype.editPlot = function (i, key, child) {
  key = key || 'plots'; child = child || 'twplot';
  this.plotIndex = i < 0 ? (this.v[key] || []).length : i;
  this.openChild(key, child, i, i >= 0 ? this.v[key][i].v : null);
};
/* a child dialog (Plot, Line properties, coordinates, Reference lines); its Accept comes back to childDone */
Dlg.prototype.openChild = function (key, dlgName, idx, init) {
  this.childKey = key; this.editing = idx;
  this.win.openDialog(dlgName, this, init);
};
Dlg.prototype.childDone = function (cmd, vals) {
  var key = this.childKey, p = { cmd: cmd, v: JSON.parse(JSON.stringify(vals)) };
  if (key === 'plots' || key === 'coords' || key === 'specs') {
    var list = this.v[key] = this.v[key] || [];
    if (this.editing >= 0) list[this.editing] = p; else list.push(p);
    if (key !== 'coords') this.sel = this.editing >= 0 ? this.editing : list.length - 1; else this.csel = this.editing >= 0 ? this.editing : list.length - 1;
  } else this.v[key] = cmd ? p : null;
};
Dlg.prototype.pickVar = function (inp, single, anchor) {
  var self = this, vars = this.win.s.ds.vars;
  this.closePick();
  var pop = this.pop = el('div', 'st-pick'); pop.setAttribute('role', 'listbox');
  if (!vars.length) pop.appendChild(el('div', 'st-empty', '(no variables)'));
  vars.forEach(function (x) {
    var it = el('div', 'st-pi', x.name); it.setAttribute('role', 'option');
    it.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    it.addEventListener('click', function () {
      if (single) inp.value = x.name; else inp.value = (inp.value.trim() ? inp.value.trim() + ' ' : '') + x.name;
      inp.onStInput(); self.closePick(); if (!single) inp.focus();
    });
    pop.appendChild(it);
  });
  anchor.parentNode.appendChild(pop);
  setTimeout(function () { document.addEventListener('click', self._pc = function (ev) { if (!pop.contains(ev.target) && ev.target !== anchor) self.closePick(); }); }, 0);
};
Dlg.prototype.closePick = function () { if (this.pop && this.pop.parentNode) this.pop.parentNode.removeChild(this.pop); this.pop = null; if (this._pc) document.removeEventListener('click', this._pc); this._pc = null; };
Dlg.prototype.pickFile = function (inp, anchor) {
  var self = this, files = this.win.s.exFiles || [];
  this.closePick();
  var pop = this.pop = el('div', 'st-pick st-files');
  pop.appendChild(el('div', 'st-ptitle', this.win.s.cwd));
  if (!files.length) pop.appendChild(el('div', 'st-empty', '(this exercise has no files)'));
  files.forEach(function (f) {
    var it = el('div', 'st-pi', f);
    it.addEventListener('click', function () { inp.value = self.win.s.cwd + '\\' + f; self.v.file = inp.value; self.v.sheet = undefined; self.closePick(); self.rerender(); });
    pop.appendChild(it);
  });
  anchor.parentNode.appendChild(pop);
  setTimeout(function () { document.addEventListener('click', self._pc = function (ev) { if (!pop.contains(ev.target) && ev.target !== anchor) self.closePick(); }); }, 0);
};

/* ================================================================== the Expression builder (Create... next to an expression)
   As in Stata 13: the expression on top with OK and Cancel; "Category:" with a tree (Operators, Functions with its
   groups, Variables, Coefficients, Estimation results, Returned results, System parameters), the list of the chosen
   category, a keypad, and below a description of the selected item. A double click (or a tap on Insert) inserts the
   item at the cursor; a function comes as a template with its first argument selected, so typing replaces it. */
var FUNCS = {   /* descriptions written for StatLab in its own words */
  'Mathematical': [['abs(x)', 'x without its sign'], ['ceil(x)', 'x rounded up to a whole number'], ['exp(x)', 'e raised to the power x'],
    ['floor(x)', 'x rounded down to a whole number'], ['int(x)', 'x with its decimal part cut off (toward 0)'], ['ln(x)', 'the logarithm of x to base e'],
    ['log10(x)', 'the logarithm of x to base 10'], ['max(x1,x2,...,xn)', 'the largest of the arguments'], ['min(x1,x2,...,xn)', 'the smallest of the arguments'],
    ['mod(x,y)', 'the remainder of x divided by y'], ['round(x,y)', 'x rounded to a multiple of y (to a whole number when y is left out)'],
    ['sign(x)', '-1, 0 or 1 by the sign of x'], ['sqrt(x)', 'the square root of x']],
  'Probability and density': [['chi2(n,x)', 'P(X <= x) for a chi-squared variable with n degrees of freedom'],
    ['chi2den(n,x)', 'the density of the chi-squared distribution with n degrees of freedom at x'],
    ['chi2tail(n,x)', 'P(X > x) for a chi-squared variable with n degrees of freedom (right tail)'],
    ['F(n1,n2,f)', 'P(F <= f) for an F variable with n1 and n2 degrees of freedom'],
    ['Fden(n1,n2,f)', 'the density of the F distribution with n1 and n2 degrees of freedom at f'],
    ['Ftail(n1,n2,f)', 'P(F > f) for an F variable with n1 and n2 degrees of freedom (right tail)'],
    ['invchi2(n,p)', 'the value x with chi2(n,x) = p'],
    ['invchi2tail(n,p)', 'the value x with chi2tail(n,x) = p (a right-tail critical value)'],
    ['invF(n1,n2,p)', 'the value f with F(n1,n2,f) = p'],
    ['invFtail(n1,n2,p)', 'the value f with Ftail(n1,n2,f) = p (a right-tail critical value)'],
    ['invnormal(p)', 'the value z with normal(z) = p'],
    ['invt(n,p)', 'the value t with t(n,t) = p'],
    ['invttail(n,p)', 'the value t with ttail(n,t) = p (a right-tail critical value)'],
    ['normal(z)', 'P(Z <= z) for a standard normal variable'], ['normalden(x)', 'the standard normal density at x'],
    ['t(n,t)', 'P(T <= t) for a t variable with n degrees of freedom'], ['tden(n,t)', 'the density of the t distribution with n degrees of freedom at t'],
    ['ttail(n,t)', 'P(T > t) for a t variable with n degrees of freedom (right tail)']],
  'Random-number': [['rnormal()', 'a random draw from the standard normal distribution'], ['runiform()', 'a random draw between 0 and 1']],
  'String': [['length(s)', 'the number of characters of s'], ['lower(s)', 's in lower case'], ['real(s)', 's turned into a number (missing if it is not one)'],
    ['string(n)', 'the number n as text'], ['substr(s,n1,n2)', 'n2 characters of s from position n1'], ['trim(s)', 's without spaces at its ends'],
    ['upper(s)', 's in upper case']],
  'Programming': [['cond(x,a,b)', 'a when x is true, b when it is false'], ['inlist(z,a,b,...)', '1 when z equals one of the other arguments, else 0'],
    ['inrange(z,a,b)', '1 when a <= z <= b, else 0'], ['missing(x1,x2,...,xn)', '1 when any argument is missing, else 0']],
  'Date and time': [['dofq(e_q)', 'the daily date of the first day of quarter e_q'], ['dofw(e_w)', 'the daily date of the first day of week e_w'], ['mdy(M,D,Y)', 'the daily date of month M, day D, year Y'],
    ['qofd(e_d)', 'the quarter that contains the daily date e_d'], ['wofd(e_d)', 'the week that contains the daily date e_d'], ['year(e_d)', 'the year of the daily date e_d'],
    ['yq(Y,Q)', 'the quarterly date of year Y, quarter Q'], ['yw(Y,W)', 'the weekly date of year Y, week W']]
};
var OPERS = [['+', 'addition'], ['-', 'subtraction'], ['*', 'multiplication'], ['/', 'division'], ['^', 'power'], ['==', 'equal'], ['!=', 'not equal'], ['>', 'greater than'],
  ['<', 'less than'], ['>=', 'greater than or equal'], ['<=', 'less than or equal'], ['&', 'and'], ['|', 'or'], ['!', 'not']];
function ExpBuilder(win, target) {
  var self = this; this.win = win; this.target = target;
  var wrap = this.wrap = el('div', 'st-dlgwrap st-ebwrap'), box = el('div', 'st-dlg st-eb');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Expression builder');
  var tb = el('div', 'st-dtitle'); tb.appendChild(el('span', null, 'Expression builder'));
  var x = btn('×', 'st-x', 'Close'); x.addEventListener('click', function () { self.close(); }); tb.appendChild(x); box.appendChild(tb);
  var body = el('div', 'st-ebbody');
  var top = el('div', 'st-ebtop'), ta = this.ta = noAuto(el('textarea', 'st-ebexp')); ta.rows = 3; ta.value = target.value || ''; ta.setAttribute('aria-label', 'Expression');
  var okc = el('div', 'st-ebok'), ok = btn('OK', 'st-dok'), ca = btn('Cancel');
  ok.addEventListener('click', function () { target.value = ta.value; if (target.onStInput) target.onStInput(); self.close(); try { target.focus(); } catch (e) {} });
  ca.addEventListener('click', function () { self.close(); });
  okc.appendChild(ok); okc.appendChild(ca); top.appendChild(ta); top.appendChild(okc); body.appendChild(top);
  this.catL = el('div', 'st-ebcat', 'Category:'); body.appendChild(this.catL);
  var mid = el('div', 'st-ebmid');
  this.tree = el('ul', 'st-ebtree'); this.tree.setAttribute('role', 'tree');
  this.list = el('ul', 'st-eblist'); this.list.setAttribute('role', 'listbox');
  var pad = el('div', 'st-ebpad');
  ['7', '8', '9', '/', '==', '4', '5', '6', '*', '!=', '1', '2', '3', '-', '>', '0', '.', '^', '+', '<', '(', ')', '&', '|', '>='].forEach(function (k) {
    var b = btn(k, 'st-ebk'); b.addEventListener('mousedown', function (ev) { ev.preventDefault(); }); b.addEventListener('click', function () { self.insert(k.length > 1 ? ' ' + k + ' ' : k); }); pad.appendChild(b);
  });
  mid.appendChild(this.tree); mid.appendChild(this.list); mid.appendChild(pad); body.appendChild(mid);
  var dl = el('div', 'st-ebdescrow'); this.desc = el('div', 'st-ebdesc'); this.ins = btn('Insert', 'st-create', 'Inserts the selected item into the expression (like a double-click)'); this.ins.disabled = true;
  this.ins.addEventListener('click', function () { if (self.cur) self.insertItem(self.cur); });
  dl.appendChild(this.desc); dl.appendChild(this.ins); body.appendChild(dl);
  box.appendChild(body); wrap.appendChild(box); win.layer.appendChild(wrap); win.w.classList.add('st-haslayer'); win.front(wrap); win.movable(box, tb);
  box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); self.close(); } });
  this.open = { 'Functions': true };
  this.renderTree(); try { ta.focus(); } catch (e) {}
}
ExpBuilder.prototype.cats = function () {
  var s = this.win.s, e = s.e, r = s.r || {}, sc = function (o, p) { return Object.keys(o || {}).map(function (k) { return [p + '(' + k + ')', 'scalar']; }); };
  var coefs = e && e.xterms ? e.xterms.map(function (t) { return ['_b[' + t.key + ']', 'coefficient on ' + t.key]; }).concat(e.cons ? [['_b[_cons]', 'the constant']] : []) : [];
  return [['Operators', OPERS], ['Functions', null, Object.keys(FUNCS)], ['Variables', s.ds.vars.map(function (v) { return [v.name, v.label || '']; })], ['Coefficients', coefs],
    ['Estimation results', e ? sc(e.scalars, 'e') : []], ['Returned results', sc(r.scalars, 'r')], ['System parameters', [['_N', 'number of observations'], ['_n', 'the current observation number'], ['_pi', 'the value of pi']]]];
};
ExpBuilder.prototype.renderTree = function () {
  var self = this, t = clear(this.tree);
  this.cats().forEach(function (c) {
    var li = el('li', 'st-ebn' + (self.catKey === c[0] ? ' on' : '')), sp = el('span', null, (c[2] ? (self.open[c[0]] ? '− ' : '+ ') : '') + c[0]);
    li.setAttribute('role', 'treeitem'); li.appendChild(sp);
    sp.addEventListener('click', function () { if (c[2]) { self.open[c[0]] = !self.open[c[0]]; self.renderTree(); } else self.pick(c[0], c[1]); });
    if (c[2] && self.open[c[0]]) {
      var ul = el('ul');
      c[2].forEach(function (g) {
        var gi = el('li', 'st-ebn' + (self.catKey === c[0] + ' > ' + g ? ' on' : ''), g); gi.setAttribute('role', 'treeitem');
        gi.addEventListener('click', function (ev) { ev.stopPropagation(); self.pick(c[0] + ' > ' + g, FUNCS[g], true); });
        ul.appendChild(gi);
      });
      li.appendChild(ul);
    }
    t.appendChild(li);
  });
};
ExpBuilder.prototype.pick = function (key, items, fn) {
  var self = this, l = clear(this.list);
  this.catKey = key; this.catL.textContent = 'Category: ' + key; this.renderTree();
  this.cur = null; this.ins.disabled = true; this.desc.textContent = '';
  if (!items.length) l.appendChild(el('li', 'st-empty', 'There are no items to show.'));
  items.forEach(function (it) {
    var li = el('li', 'st-ebi', fn ? it[0].replace(/\(.*$/, '()') : it[0]); li.setAttribute('role', 'option');
    li.addEventListener('click', function () {
      [].forEach.call(l.children, function (c) { c.classList.remove('on'); }); li.classList.add('on');
      self.cur = { text: it[0], fn: fn }; self.ins.disabled = false; self.desc.textContent = it[1] ? it[0] + ':  ' + it[1] : it[0];
    });
    li.addEventListener('dblclick', function () { self.insertItem({ text: it[0], fn: fn }); });
    l.appendChild(li);
  });
};
ExpBuilder.prototype.insert = function (txt, selFrom, selTo) {
  var ta = this.ta, a = ta.selectionStart || 0, b = ta.selectionEnd || 0, v = ta.value;
  ta.value = v.slice(0, a) + txt + v.slice(b);
  try { ta.focus(); if (selFrom !== undefined) ta.setSelectionRange(a + selFrom, a + selTo); else ta.setSelectionRange(a + txt.length, a + txt.length); } catch (e) {}
};
ExpBuilder.prototype.insertItem = function (it) {
  if (!it.fn) return this.insert(it.text);
  var p = it.text.indexOf('('), m = /^[^,)]*/.exec(it.text.slice(p + 1))[0];
  this.insert(it.text, p + 1, p + 1 + m.length);   /* the first argument is selected: typing replaces it */
};
ExpBuilder.prototype.close = function () {
  if (this.wrap.parentNode) this.wrap.parentNode.removeChild(this.wrap);
  if (!this.win.layer.firstChild) this.win.w.classList.remove('st-haslayer');
};

/* ================================================================== exercise panel */
function html(tag, cls, h) { var e = el(tag, cls); e.innerHTML = h; return e; }
function Ex(root, ex) {
  var self = this;
  this.root = root; this.ex = ex;
  this.st = store.get(ex.id) || {};
  this.st.done = this.st.done || {}; this.st.notes = this.st.notes || {}; this.st.q = this.st.q || {};
  this.log = [];
  this.hintN = 0;
  var sim = this.sim = el('div', 'st-sim');
  var hd = el('div', 'st-hd');
  hd.appendChild(el('span', 'st-tag', 'Stata'));
  hd.appendChild(el('span', 'st-htitle', ex.title));
  this.prog = el('span', 'st-prog'); hd.appendChild(this.prog);
  sim.appendChild(hd);
  this.nav = el('div', 'st-nav'); this.nav.setAttribute('role', 'tablist'); sim.appendChild(this.nav);
  this.stepEl = el('div', 'st-step'); sim.appendChild(this.stepEl);
  var wh = el('div', 'st-winhost'); sim.appendChild(wh);
  this.intEl = el('div', 'st-after'); sim.appendChild(this.intEl);
  root.appendChild(sim);
  this.win = new Win(wh, { files: ex.files, doDraft: ex.id + ':do', onResult: function (r, src) { self.onResult(r, src); },
    onFull: function (on) { self.dock.full(on); }, onEsc: function () { return self.dock.esc(); } });
  this.dock = new TaskDock(this);
  (ex.start || []).forEach(function (c) { self.win.exec(c, 'model', true); });
  root.classList.add('st-on');
  this.cur = Math.min(this.st.cur || 0, ex.steps.length - 1);
  this.show(this.cur);
  this.progress();
}
Ex.prototype.save = function () { store.set(this.ex.id, this.st); };
Ex.prototype.onResult = function (r, src) {
  this.log.push(r); if (this.log.length > 400) this.log.shift();
  if (src === 'model' || !this.whyEl) return;
  var h = r.rc ? S.explainError(r, this.win.s, this.ex) : null;
  if (h) { this.whyEl.innerHTML = '<b class="st-whyh">Why error r(' + r.rc + ')?</b> ' + h; this.whyEl.hidden = false; if (this.dock) this.dock.ping(); }
  else if (!r.rc) { this.whyEl.hidden = true; clear(this.whyEl); }
};
/* automatic state: the Stata of the exercise should be in the state the model solution has before the open step.
   If it is not (a skipped step, Reset, a reload, going back), ask once and prepare it by running the model solution. */
Ex.prototype.autoOn = function () { return !!store.get('auto-state'); };
Ex.prototype.checkState = function () {
  var k = this.cur, box = this.stateEl;
  if (!box) return;
  clear(box); box.hidden = true;
  if (!this.ex.steps.some(function (s, i) { return i < k && s.cmds.length; }) && !this.win.s.ds.vars.length) return;
  var st = S.stateFor(this.ex, k, this.win.s);
  if (st.ready) return;
  if (this.autoOn()) { this.prepare(k, st); return; }
  var self = this, steps = this.ex.steps, id = function (i) { return steps[i].id; };
  var msg;
  if (st.at >= 0 && st.at < k) msg = 'The session is in the state after ' + (st.at ? 'task ' + id(st.at - 1) : 'start (empty)') + '. ' + (k - st.at > 1 ? 'Tasks ' + id(st.at) + ' – ' + id(k - 1) + ' have not been run' : 'Task ' + id(st.at) + ' has not been run') + '. Skip ' + (k - st.at > 1 ? 'them' : 'it') + ' and prepare the session for task ' + id(k) + '?';
  else if (st.at > k) msg = 'The session is already past task ' + id(st.at - 1) + '. Return it to the state before task ' + id(k) + ' so you can do it again?';
  else msg = k ? 'The data in the session do not match the state before task ' + id(k) + '. Prepare it (runs the model solution of tasks ' + id(0) + (k > 1 ? ' – ' + id(k - 1) : '') + ')?' : 'Task ' + id(0) + ' starts with an empty session. Clear it?';
  box.appendChild(el('span', 'st-stmsg', msg));
  var y = btn(st.at > k ? 'Yes, go back' : 'Yes, prepare', 'st-primary'), n = btn('No, leave it');
  var lab = el('label', 'st-fc st-stauto'), cb = el('input'); cb.type = 'checkbox';
  lab.appendChild(cb); lab.appendChild(document.createTextNode(' prepare automatically, without asking'));
  y.addEventListener('click', function () { if (cb.checked) store.set('auto-state', true); self.prepare(k, st); });
  n.addEventListener('click', function () { if (cb.checked) store.set('auto-state', true); clear(box); box.hidden = true; });
  var row = el('div', 'st-stbtns'); row.appendChild(y); row.appendChild(n); row.appendChild(lab);
  box.appendChild(row); box.hidden = false;
};
Ex.prototype.prepare = function (k, st) {
  var w = this.win, ran = 0, steps = this.ex.steps;
  w.reset(); this.log = [];
  (this.ex.start || []).forEach(function (c) { w.exec(c, 'model', true); });
  for (var i = 0; i < k; i++) steps[i].cmds.forEach(function (c) { w.exec(c, 'model'); ran++; });
  w.closeAll();
  if (k) w.printLines(['(the model solution of tasks ' + steps[0].id + (k > 1 ? ' – ' + steps[k - 1].id : '') + ' has run: ' + ran + ' commands; continue with task ' + steps[k].id + ')', ''], 'st-note');
  if (this.stateEl) { clear(this.stateEl); this.stateEl.hidden = true; }
  if (this.whyEl) { this.whyEl.hidden = true; clear(this.whyEl); }
  this.say(k ? 'Ready: the state after task ' + steps[k - 1].id + '. Continue with task ' + steps[k].id + '.' : 'The session is empty – start with the first task.', '');
};
Ex.prototype.renderNav = function () {
  var self = this, n = clear(this.nav);
  this.ex.steps.forEach(function (s, i) {
    var b = el('button', 'st-chip' + (i === self.cur ? ' on' : '') + (self.st.done[s.id] ? ' ok' : ''), s.id); b.type = 'button';
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === self.cur ? 'true' : 'false');
    b.title = 'Task ' + s.id + (self.st.done[s.id] ? ' – done' : '');
    b.addEventListener('click', function () { self.show(i); });
    n.appendChild(b);
  });
};
Ex.prototype.show = function (k) {
  var self = this, s = this.ex.steps[k], box = clear(this.stepEl), after = clear(this.intEl);
  this.cur = k; this.st.cur = k; this.save(); this.hintN = 0;
  this.renderNav();
  var t = el('div', 'st-task');
  t.appendChild(el('span', 'st-tn', 'Task ' + s.id));
  t.appendChild(html('div', 'st-tq', s.task));
  box.appendChild(t);
  var act = el('div', 'st-act');
  var bC = btn('Check', 'st-primary'), bH = btn('Hint'), bS = btn('Solution'), bP = btn('Continue from here', null, 'Runs the model solution of the earlier tasks – you start at this task'), bR = btn('Reset', null, 'A new, empty session (as after start)');
  act.appendChild(bC); act.appendChild(bH); act.appendChild(bS); act.appendChild(bP); act.appendChild(bR);
  box.appendChild(act);
  var fb = this.fb = el('div', 'st-fb'); fb.setAttribute('aria-live', 'polite'); box.appendChild(fb);
  var why = this.whyEl = el('div', 'st-why'); why.hidden = true; why.setAttribute('aria-live', 'polite'); box.appendChild(why);
  var stb = this.stateEl = el('div', 'st-state'); stb.hidden = true; stb.setAttribute('role', 'status'); box.insertBefore(stb, t);
  var hints = this.hintsEl = el('ol', 'st-hints'); box.appendChild(hints);
  var sol = this.solEl = el('div', 'st-solbox'); sol.hidden = true; box.appendChild(sol);
  bC.addEventListener('click', function () { self.check(); });
  bH.addEventListener('click', function () { self.hint(); });
  bS.addEventListener('click', function () { self.solution(); });
  bP.addEventListener('click', function () { self.continueHere(); });
  bR.addEventListener('click', function () { self.restart(); });
  if (!s.cmds.length) { bH.disabled = true; bP.title = 'Runs the model solution of the earlier tasks'; }
  if (this.st.done[s.id]) this.say('✓ You have already done this task.', 'ok');
  this.checkState();
  after.appendChild(this.interp(s));
  var nv = el('div', 'st-stepnav');
  var pb = btn('‹ Previous'), nb = btn('Next ›');
  pb.disabled = k === 0; nb.disabled = k === this.ex.steps.length - 1;
  pb.addEventListener('click', function () { self.show(k - 1); });
  nb.addEventListener('click', function () { self.show(k + 1); try { self.stepEl.scrollIntoView({ block: 'nearest' }); } catch (e) {} });
  nv.appendChild(pb); nv.appendChild(nb); after.appendChild(nv);
  if (this.dock) this.dock.update(true);
};
Ex.prototype.say = function (m, cls) { this.fb.textContent = m; this.fb.className = 'st-fb' + (cls ? ' st-' + cls : ''); };
Ex.prototype.check = function () {
  var s = this.ex.steps[this.cur];
  if (!s.cmds.length) {
    var qs = s.questions || [], okq = qs.filter(function (q, i) { return this.st.q[s.id + ':' + i]; }, this).length;
    if (qs.length && okq < qs.length) { this.say('Answer the questions in the Interpretation part correctly (' + okq + '/' + qs.length + ').', 'bad'); return; }
    this.pass(s); return;
  }
  var r = S.checkStep(this.ex, this.cur, this.win.s, this.log);
  if (r.ok) this.pass(s);
  else this.say('✗ ' + r.msgs.join(' '), 'bad');
};
Ex.prototype.pass = function (s) {
  this.st.done[s.id] = true; this.save();
  this.say('✓ Correct. ' + (s.questions && s.questions.length ? 'Now interpret the result (below).' : 'See the interpretation below.'), 'ok');
  this.renderNav(); this.progress();
  var d = this.intEl.querySelector('.st-int'); if (d) d.classList.add('st-open');
};
Ex.prototype.hint = function () {
  var h = S.hintsFor(this.ex.steps[this.cur]);
  if (this.hintN >= h.length) return;
  this.hintsEl.appendChild(el('li', null, h[this.hintN++]));
};
Ex.prototype.solution = function () {
  var s = this.ex.steps[this.cur], b = clear(this.solEl);
  if (!this.solEl.hidden) { this.solEl.hidden = true; return; }
  this.solEl.hidden = false;
  b.innerHTML = waysHtml(s, this.ex);
  if (s.cmds.length) {
    var M = S.modelSession(this.ex, this.cur), g = null;
    s.cmds.forEach(function (c) { var r = M.run(c); if (r.graph) g = r.graph; });
    if (g) { var gd = el('div', 'st-solgraph'); gd.innerHTML = S.graph.render(g); b.appendChild(gd); }
  }
};
Ex.prototype.continueHere = function () { this.prepare(this.cur); };
Ex.prototype.restart = function () {
  var self = this;
  this.win.reset(); this.log = [];
  if (this.whyEl) { this.whyEl.hidden = true; clear(this.whyEl); }
  (this.ex.start || []).forEach(function (c) { self.win.exec(c, 'model', true); });
  this.say('The session is new and empty (as after start).', '');
  this.checkState();
};
Ex.prototype.progress = function () {
  var self = this, n = this.ex.steps.length, d = this.ex.steps.filter(function (s) { return self.st.done[s.id]; }).length;
  this.prog.textContent = 'Stata: ' + d + '/' + n;
  if (this.dock) this.dock.update();
  var sec = this.root.closest ? this.root.closest('section') : null; if (!sec) return;
  var all = sec.querySelectorAll('.st-ex'), N = 0, D = 0;
  for (var i = 0; i < all.length; i++) {
    var js = all[i].querySelector('script.st-data'), e2 = null;
    try { e2 = JSON.parse(js.textContent); } catch (er) { continue; }
    var st = store.get(e2.id) || {}; N += e2.steps.length;
    e2.steps.forEach(function (s) { if (st.done && st.done[s.id]) D++; });
  }
  var spans = sec.querySelectorAll('.st-progress');
  for (var j = 0; j < spans.length; j++) spans[j].textContent = 'Stata: ' + D + '/' + N;
};
Ex.prototype.interp = function (s) {
  var self = this, box = el('div', 'st-int' + (this.st.done[s.id] ? ' st-open' : ''));
  var h = el('button', 'st-inth', 'Interpretation'); h.type = 'button';
  h.addEventListener('click', function () { box.classList.toggle('st-open'); });
  box.appendChild(h);
  var body = el('div', 'st-intb');
  (s.questions || []).forEach(function (q, i) { body.appendChild(self.question(s, q, i)); });
  var lab = el('label', 'st-ownl', 'Your interpretation'), ta = el('textarea', 'st-own');
  ta.rows = 3; ta.placeholder = 'Write in your own words what the result means for the question …';
  ta.value = this.st.notes[s.id] || '';
  ta.addEventListener('input', function () { self.st.notes[s.id] = ta.value; self.save(); });
  var tid = 'stown' + (++uid); ta.id = tid; lab.htmlFor = tid;
  body.appendChild(lab); body.appendChild(ta);
  var d = el('details', 'st-model'); d.appendChild(el('summary', null, 'Model interpretation'));
  d.appendChild(html('div', 'st-modelb', s.interp));
  if (s.wrong && s.wrong.length) {
    d.appendChild(el('p', 'st-wrongh', 'Typical wrong interpretations'));
    var ul = el('ul', 'st-wrong'); s.wrong.forEach(function (w) { ul.appendChild(html('li', null, w)); }); d.appendChild(ul);
  }
  body.appendChild(d);
  box.appendChild(body);
  return box;
};
Ex.prototype.question = function (s, q, i) {
  var self = this, key = s.id + ':' + i, box = el('div', 'st-q');
  box.appendChild(html('p', 'st-qq', '<span class="st-qn">' + (i + 1) + '</span> ' + q.q));
  var ui = el('div', 'st-qui'), res = el('span', 'st-qres'), b = btn('Check'), get, tries = 0;
  res.setAttribute('aria-live', 'polite');
  if (q.type === 'choice') {
    var name = 'stq' + (++uid);
    var list = el('div', 'st-qopts');
    q.opts.forEach(function (o, j) {
      var L = el('label', 'st-qo'), r = el('input'); r.type = 'radio'; r.name = name; r.value = j;
      L.appendChild(r); var sp = el('span'); sp.innerHTML = o; L.appendChild(sp); list.appendChild(L);
    });
    box.appendChild(list);
    get = function () { var c = list.querySelector('input:checked'); return c ? +c.value : null; };
  } else {
    var inp = noAuto(el('input', 'st-qin')); inp.type = 'text'; inp.inputMode = 'decimal'; inp.setAttribute('aria-label', 'Answer');
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); b.click(); } });
    ui.appendChild(inp); if (q.unit) ui.appendChild(el('span', 'st-unit', q.unit));
    get = function () { return inp.value; };
  }
  ui.appendChild(b); ui.appendChild(res); box.appendChild(ui);
  var why = q.why ? html('p', 'st-why', q.why) : null; if (why) { why.hidden = true; box.appendChild(why); }
  if (this.st.q[key]) { res.textContent = '✓ correct'; res.className = 'st-qres st-ok'; if (why) why.hidden = false; }
  b.addEventListener('click', function () {
    var v = get(), ok = false;
    if (q.type === 'choice') { if (v === null) { res.textContent = 'Choose one option.'; res.className = 'st-qres'; return; } ok = v === q.correct; }
    else { var t = String(v).trim().replace(/\s/g, '').replace(/[\u2212\u2013]/g, '-').replace(',', '.'); var n = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?%?$/i.test(t) ? parseFloat(t) : NaN; ok = isFinite(n) && Math.abs(n - q.value) <= (q.tol || 0) + 1e-12; }
    tries++;
    res.textContent = ok ? '✓ correct' : (tries >= 2 ? '✗ not yet – see the model interpretation' : '✗ try again');
    res.className = 'st-qres ' + (ok ? 'st-ok' : 'st-bad');
    if (ok || tries >= 2) { if (why) why.hidden = false; }
    if (ok) { self.st.q[key] = true; self.save(); }
  });
  return box;
};
function escH(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function waysHtml(s, ex) {
  var h = '';
  if (s.cmds.length) {
    var menu = (s.menu || []).some(function (m) { return m; });
    h += '<div class="st-ways">';
    if (menu) {
      h += '<div class="st-way"><p class="st-wayt">By menu</p><ol class="st-clicks">';
      s.menu.forEach(function (m, i) {
        if (!m) { h += '<li><code>' + escH(s.cmds[i]) + '</code> has no menu item – type it in the Command window.</li>'; return; }
        if (m.db) h += '<li>dialog <code>db ' + escH(m.db) + '</code> (this command opens it; in the simulator also the toolbar button <span class="st-ui">db ' + escH(m.db) + '</span>)';
        else h += '<li><span class="st-path">' + m.path.map(function (p) { return '<span>' + escH(p) + '</span>'; }).join('') + '</span>';
        if (m.tab) h += ' – tab <span class="st-ui">' + escH(m.tab) + '</span>';
        if (m.fields && m.fields.length) h += ': ' + m.fields.map(function (f) { return '<span class="st-ui">' + escH(f[0]) + '</span> ' + (f[1] === true ? '✓' : '<b>' + escH(f[1]) + '</b>'); }).join(', ');
        if (m.note) h += '. ' + m.note;
        h += m.noOK ? '.</li>' : '; <span class="st-ui">OK</span>.</li>';
      });
      h += '</ol><p class="st-wayn">A dialog remembers how you last filled it in – the <span class="st-ui">R</span> (Reset) button at the bottom left clears it.</p></div>';
    }
    h += '<div class="st-way"><p class="st-wayt">By command</p><pre class="st-code">' + escH(s.cmds.join('\n')) + '</pre>';
    if (s.explain) h += '<ul class="st-expl">' + s.explain.map(function (e, i) { return e ? '<li><code>' + escH(s.cmds[i].split(/[ ,]/)[0]) + '</code> – ' + e + '</li>' : ''; }).join('') + '</ul>';
    h += '</div></div>';
    if (s.out) h += '<p class="st-wayt">Output in the Results window</p><pre class="st-echo">' + escH(s.out.join('\n')) + '</pre>';
  } else h += '<p class="st-noc">This task needs no new command – read the answer from the output of the earlier tasks. See the Interpretation part.</p>';
  return h;
}

/* ================================================================== mount */
/* a link to a step's id (the static step carries the task's id, e.g. #B1-u4) opens that step in the simulator */
var EXS = [];
function goHash() {
  var h = '';
  try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { h = ''; }
  if (!h) return;
  for (var i = 0; i < EXS.length; i++) {
    var st = EXS[i].ex.steps;
    for (var k = 0; k < st.length; k++) if (st[k].anchor === h) {
      EXS[i].show(k);
      try { EXS[i].sim.scrollIntoView({ block: 'start' }); } catch (e2) {}
      return;
    }
  }
}
function mountAll() {
  var exs = document.querySelectorAll('.st-ex');
  for (var i = 0; i < exs.length; i++) {
    try {
      var js = exs[i].querySelector('script.st-data');
      if (!js || exs[i].classList.contains('st-on')) continue;
      EXS.push(new Ex(exs[i], JSON.parse(js.textContent)));
    } catch (e) { if (window.console) console.error('stsim', exs[i].id, e); }
  }
  var fr = document.querySelectorAll('.st-free');
  for (var j = 0; j < fr.length; j++) {
    try {
      if (fr[j].classList.contains('st-on')) continue;
      var files = (fr[j].getAttribute('data-files') || '').split('|').filter(function (x) { return x; });
      fr[j].classList.add('st-on');
      new Win(fr[j], { files: files, doDraft: (fr[j].id || 'free') + ':do' });
    } catch (e2) { if (window.console) console.error('stsim', fr[j].id, e2); }
  }
  goHash();
}
/* ---- src/ui-dock.js ---- */
/* ------------------------------------------------------------------ docking windows (1.4)
   As in Stata 13 for Windows ([GSW] 2 "Fine control of Stata's windows", checked in StataMP 13 on 11. 11. 2026):
   Review, Command, Variables and Properties are docking windows; Results has no title bar and fills what is left.
   Default (Widescreen Layout): Review on the left over the whole height, Variables above Properties on the right,
   Command under Results. Dragging a title bar shows a blue box and the docking guides: four at the edges of the main
   window and a compass over the window under the pointer (four arrows over Results, five with the centre over a
   docking window: the centre makes tabs). Dropping on a guide links or tabs the window; dropping elsewhere moves it
   out of the dock (floats it) only when Edit > Preferences > General Preferences > "Docked windows can be pulled out"
   is checked (off by default). Double click on a title bar docks/undocks.
   The pushpin hides a window as a tab on the edge (Auto Hide); the close button hides it, Window > … shows it again.
   Splitters between linked windows change their sizes (Lock splitters fixes them).
   Graph, Do-file Editor, Data Editor, Variables Manager and dialogs are nondocking: separate windows that move by
   their title bar and change size by their edges. On narrow screens nothing docks: Results, Command and tabs. */
var PANE_NAMES = { review: 'Review', results: 'Results', command: 'Command', vars: 'Variables', props: 'Properties' };
var PREF_DEF = { lockSplit: false, autoHide: true, dockable: true, viewerTabs: false, floatDlg: false, allowUndock: false };
/* toolbar icons (16 × 16), drawn after Stata 13's toolbar; the name of each button is its tooltip, as in Stata */
var TB_ICON = (function () {
  function S(b) { return '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' + b + '</svg>'; }
  var grid = '<rect x="1.5" y="2.5" width="11" height="10" fill="#fff" stroke="#5b6b7c"/><path d="M1.5 5.5h11M1.5 8.5h11M5.5 2.5v10M9 2.5v10" stroke="#9aa9b8"/><rect x="1.5" y="2.5" width="11" height="3" fill="#cfe0f3" stroke="#5b6b7c"/>';
  return {
    open: S('<path d="M1.5 4.5h4l1 1.5h7v7.5h-12z" fill="#f2c94c" stroke="#a57a12"/><path d="M1.5 13.5l2-5h11l-2 5z" fill="#f7dc80" stroke="#a57a12"/>'),
    save: S('<rect x="2" y="2" width="12" height="12" rx="1" fill="#3e6fb5" stroke="#244b84"/><rect x="4.5" y="2.5" width="7" height="4.5" fill="#fff"/><rect x="4.5" y="9.5" width="7" height="4" fill="#cfd8e3"/>'),
    print: S('<rect x="4.5" y="1.5" width="7" height="4" fill="#fff" stroke="#6b7684"/><rect x="1.5" y="5.5" width="13" height="6" rx="1" fill="#a9b3bf" stroke="#5c6672"/><rect x="4.5" y="9.5" width="7" height="5" fill="#fff" stroke="#6b7684"/>'),
    log: S('<rect x="3" y="1.5" width="10" height="13" fill="#fdfaf0" stroke="#7a5a2b"/><rect x="2" y="1.5" width="2.5" height="13" fill="#9b6b2f"/><path d="M6 5h5M6 7.5h5M6 10h5" stroke="#6f8bb0"/>'),
    viewer: S('<rect x="1.5" y="2.5" width="13" height="11" fill="#fff" stroke="#4d6a8a"/><rect x="1.5" y="2.5" width="13" height="2.5" fill="#4d84c4"/><circle cx="8" cy="9.2" r="2.4" fill="none" stroke="#2a64a8" stroke-width="1.3"/><circle cx="8" cy="9.2" r=".9" fill="#2a64a8"/>'),
    graph: S('<path d="M1.5 14.5h13M1.5 1.5v13" stroke="#5b6b7c"/><rect x="3" y="8" width="2.4" height="6" fill="#3a73c4"/><rect x="6.5" y="4" width="2.4" height="10" fill="#c0392b"/><rect x="10" y="6" width="2.4" height="8" fill="#2e9e5b"/>'),
    dofile: S('<rect x="2.5" y="1.5" width="9" height="13" fill="#fff" stroke="#5b6b7c"/><path d="M4.5 4.5h5M4.5 7h5M4.5 9.5h3" stroke="#7d8a99"/><path d="M9 13l1-3 4.5-4.5 2 2L12 12z" fill="#f2b632" stroke="#8c6510" stroke-width=".8"/>'),
    dedit: S(grid + '<path d="M9 15l.8-2.6 4.7-4.7 1.8 1.8-4.7 4.7z" fill="#f2b632" stroke="#8c6510" stroke-width=".8"/>'),
    dbrowse: S(grid + '<circle cx="11.5" cy="11.5" r="2.6" fill="#e9f1fb" stroke="#2a64a8" stroke-width="1.2"/><path d="M13.4 13.4l2 2" stroke="#2a64a8" stroke-width="1.6"/>'),
    varman: S('<rect x="1.5" y="1.5" width="13" height="13" fill="#fff" stroke="#5b6b7c"/><path d="M3.5 4.5h3M3.5 8h3M3.5 11.5h3" stroke="#3a73c4" stroke-width="1.4"/><path d="M8 4.5h5M8 8h5M8 11.5h5" stroke="#9aa9b8" stroke-width="1.2"/>'),
    more: S('<circle cx="8" cy="8" r="6.5" fill="#3fa34d" stroke="#25702f"/><path d="M5 6l3 3 3-3" fill="none" stroke="#fff" stroke-width="1.6"/>'),
    'break': S('<circle cx="8" cy="8" r="6.5" fill="#d64541" stroke="#8f2420"/><path d="M5.3 5.3l5.4 5.4M10.7 5.3l-5.4 5.4" stroke="#fff" stroke-width="1.7"/>')
  };
})();
/* Do-file Editor toolbar icons */
var DO_ICON = (function () {
  function S(b) { return '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' + b + '</svg>'; }
  return {
    New: S('<path d="M3.5 1.5h6l3 3v10h-9z" fill="#fff" stroke="#5b6b7c"/><path d="M9.5 1.5v3h3" fill="none" stroke="#5b6b7c"/>'),
    Open: TB_ICON.open, Save: TB_ICON.save, Print: TB_ICON.print,
    Find: S('<circle cx="6.5" cy="6.5" r="4" fill="#e9f1fb" stroke="#2a64a8" stroke-width="1.3"/><path d="M9.5 9.5l4.5 4.5" stroke="#2a64a8" stroke-width="1.8"/>'),
    Cut: S('<circle cx="4.5" cy="12" r="2" fill="none" stroke="#444"/><circle cx="11.5" cy="12" r="2" fill="none" stroke="#444"/><path d="M5.5 10.5L11 2M10.5 10.5L5 2" stroke="#444"/>'),
    Copy: S('<rect x="2.5" y="1.5" width="8" height="10" fill="#fff" stroke="#5b6b7c"/><rect x="5.5" y="4.5" width="8" height="10" fill="#fff" stroke="#5b6b7c"/>'),
    Paste: S('<rect x="2.5" y="2.5" width="9" height="12" fill="#d9b26a" stroke="#7a5a2b"/><rect x="5.5" y="5.5" width="8" height="9" fill="#fff" stroke="#5b6b7c"/>'),
    Undo: S('<path d="M5 4L2 7l3 3" fill="none" stroke="#2a64a8" stroke-width="1.5"/><path d="M2.5 7H10a3.5 3.5 0 010 7H7" fill="none" stroke="#2a64a8" stroke-width="1.5"/>'),
    Redo: S('<path d="M11 4l3 3-3 3" fill="none" stroke="#2a64a8" stroke-width="1.5"/><path d="M13.5 7H6a3.5 3.5 0 000 7h3" fill="none" stroke="#2a64a8" stroke-width="1.5"/>'),
    Do: S('<rect x="1.5" y="2.5" width="9" height="11" fill="#fff" stroke="#5b6b7c"/><path d="M3.5 5.5h5M3.5 8h5M3.5 10.5h3" stroke="#7d8a99"/><path d="M9 6l6 3.5L9 13z" fill="#2e9e5b" stroke="#1d6a3b" stroke-width=".8"/>')
  };
})();
var nodeId = 0;
function G(panes, f) { return { t: 'g', id: ++nodeId, panes: panes.slice(), cur: panes[0], f: f || 1 }; }
function RS(f) { return { t: 'r', id: ++nodeId, f: f || 1 }; }
function SP(dir, kids, f) { return { t: 's', id: ++nodeId, dir: dir, kids: kids, f: f || 1 }; }
function defaultTree() {
  return SP('row', [G(['review'], 15), SP('col', [RS(80), G(['command'], 20)], 67), SP('col', [G(['vars'], 58), G(['props'], 42)], 18)], 1);
}
var PIN_SVG = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M4 1h4v1H7.4v4L9 7.4V8H6.5v3h-1V8H3v-.6L4.6 6V2H4z" fill="currentColor"/></svg>';
var PINH_SVG = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1 4v4h1v-.6h4L7.4 9H8V6.5h3v-1H8V3h-.6L6 4.6H2V4z" fill="currentColor"/></svg>';
var X_SVG = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" stroke-width="1.4"/></svg>';

function Dock(win) {
  this.win = win;
  this.prefs = {}; var sp = store.get('prefs') || {};
  for (var k in PREF_DEF) this.prefs[k] = sp[k] !== undefined ? sp[k] : PREF_DEF[k];
  this.desc = {};          /* where a window was docked before it was hidden, floated or pinned */
  this.floats = [];        /* {panes, x, y, w, h} – undocked docking windows */
  this.hidden = {};        /* pane -> true (closed) */
  this.auto = [];          /* {panes, cur, side, size} – Auto Hide */
  if (!this.load()) this.reset();
}
Dock.prototype.reset = function () { this.tree = defaultTree(); this.floats = []; this.hidden = {}; this.auto = []; this.desc = {}; };
Dock.prototype.save = function () {
  store.set('layout', { tree: this.tree, floats: this.floats, hidden: this.hidden, auto: this.auto, desc: this.desc });
};
Dock.prototype.load = function () {
  var L = store.get('layout');
  if (!L || !L.tree) return false;
  /* every docking window must be somewhere exactly once and Results must be in the tree */
  var seen = {}, ok = true, hasR = false, maxId = 0;
  function walk(n) {
    if (!n || typeof n !== 'object') { ok = false; return; }
    maxId = Math.max(maxId, n.id || 0);
    if (n.t === 'r') { hasR = true; return; }
    if (n.t === 'g') { (n.panes || []).forEach(function (p) { if (!PANE_NAMES[p] || p === 'results' || seen[p]) ok = false; seen[p] = 1; }); if (!n.panes || !n.panes.length) ok = false; return; }
    if (n.t === 's') { if (!n.kids || !n.kids.length) ok = false; else n.kids.forEach(walk); return; }
    ok = false;
  }
  walk(L.tree);
  (L.floats || []).forEach(function (f) { (f.panes || []).forEach(function (p) { if (seen[p]) ok = false; seen[p] = 1; }); });
  (L.auto || []).forEach(function (a) { (a.panes || []).forEach(function (p) { if (seen[p]) ok = false; seen[p] = 1; }); });
  Object.keys(L.hidden || {}).forEach(function (p) { if (seen[p]) ok = false; seen[p] = 1; });
  ['review', 'command', 'vars', 'props'].forEach(function (p) { if (!seen[p]) ok = false; });
  if (!ok || !hasR) return false;
  nodeId = Math.max(nodeId, maxId);
  this.tree = L.tree; this.floats = L.floats || []; this.hidden = L.hidden || {}; this.auto = L.auto || []; this.desc = L.desc || {};
  return true;
};
Dock.prototype.setPref = function (k, v) { this.prefs[k] = v; store.set('prefs', this.prefs); };

/* ---- the tree ---- */
Dock.prototype.walk = function (fn) {
  (function w(n, parent) { fn(n, parent); if (n.t === 's') n.kids.forEach(function (c) { w(c, n); }); })(this.tree, null);
};
Dock.prototype.find = function (id) { var hit = null; this.walk(function (n, p) { if (n.id === id) hit = { n: n, p: p }; }); return hit; };
Dock.prototype.leafOf = function (pane) { var hit = null; this.walk(function (n, p) { if (n.t === 'g' && n.panes.indexOf(pane) >= 0) hit = { n: n, p: p }; }); return hit; };
Dock.prototype.whereIs = function (pane) {
  if (this.leafOf(pane)) return 'dock';
  if (this.hidden[pane]) return 'hidden';
  for (var i = 0; i < this.floats.length; i++) if (this.floats[i].panes.indexOf(pane) >= 0) return 'float';
  for (var j = 0; j < this.auto.length; j++) if (this.auto[j].panes.indexOf(pane) >= 0) return 'auto';
  return null;
};
Dock.prototype.collapse = function () {
  var self = this;
  function fix(n) {
    if (n.t !== 's') return n;
    n.kids = n.kids.map(fix).filter(Boolean);
    /* a split inside a split of the same direction joins its parent */
    var out = [];
    n.kids.forEach(function (c) {
      if (c.t === 's' && c.dir === n.dir) { var s = c.kids.reduce(function (a, k) { return a + k.f; }, 0) || 1; c.kids.forEach(function (k) { k.f = k.f / s * c.f; out.push(k); }); }
      else out.push(c);
    });
    n.kids = out;
    if (!n.kids.length) return null;
    if (n.kids.length === 1) { var k = n.kids[0]; k.f = n.f; return k; }
    return n;
  }
  this.tree = fix(this.tree) || RS(1);
  void self;
};
/* take panes out of the tree; remember where they were (sibling + side) */
Dock.prototype.remove = function (panes) {
  var self = this, first = panes[0], hit = this.leafOf(first);
  if (!hit) return;
  var leaf = hit.n, rest = leaf.panes.filter(function (p) { return panes.indexOf(p) < 0; });
  if (rest.length) {
    panes.forEach(function (p) { self.desc[p] = { tab: leaf.id }; });
    leaf.panes = rest; if (rest.indexOf(leaf.cur) < 0) leaf.cur = rest[0];
    return;
  }
  var par = hit.p;
  if (par) {
    var i = par.kids.indexOf(leaf), sib = par.kids[i - 1] || par.kids[i + 1], before = !par.kids[i - 1];
    var side = par.dir === 'row' ? (before ? 'left' : 'right') : (before ? 'top' : 'bottom');
    var frac = leaf.f / (leaf.f + sib.f);
    panes.forEach(function (p, k) { self.desc[p] = k ? { tab: null, with: first } : { anchor: sib.id, side: side, frac: frac }; });
    par.kids.splice(i, 1);
    sib.f += leaf.f;
  }
  this.collapse();
};
Dock.prototype.insert = function (target, side, node, frac) {
  var hit = this.find(target.id), par = hit ? hit.p : null, dir = side === 'left' || side === 'right' ? 'row' : 'col';
  var before = side === 'left' || side === 'top';
  frac = Math.max(0.08, Math.min(0.85, frac || 0.3));
  if (par && par.dir === dir) {
    var i = par.kids.indexOf(target);
    node.f = target.f * frac; target.f = target.f * (1 - frac);
    par.kids.splice(before ? i : i + 1, 0, node);
  } else {
    var s = SP(dir, [], target.f);
    target.f = 1 - frac; node.f = frac;
    s.kids = before ? [node, target] : [target, node];
    if (par) par.kids[par.kids.indexOf(target)] = s; else this.tree = s;
  }
  this.collapse();
};
Dock.prototype.outer = function (side, node, frac) { this.insert(this.tree, side, node, frac || (side === 'left' || side === 'right' ? 0.2 : 0.22)); };
Dock.prototype.restore = function (panes) {
  var d = this.desc[panes[0]] || {}, node;
  if (d.tab) { var t = this.find(d.tab); if (t && t.n.t === 'g') { panes.forEach(function (p) { t.n.panes.push(p); }); t.n.cur = panes[0]; return; } }
  node = G(panes, 1);
  if (d.anchor) { var a = this.find(d.anchor); if (a) { this.insert(a.n, d.side, node, d.frac); return; } }
  var p0 = panes[0];
  if (p0 === 'command') { var r = null; this.walk(function (n) { if (n.t === 'r') r = n; }); this.insert(r, 'bottom', node, 0.2); }
  else this.outer(p0 === 'review' ? 'left' : 'right', node);
};
Dock.prototype.takeOut = function (pane) {
  /* a pane leaves wherever it is now and comes back as a list of panes to place */
  var self = this, w = this.whereIs(pane);
  if (w === 'dock') { this.remove([pane]); return [pane]; }
  if (w === 'hidden') { delete this.hidden[pane]; return [pane]; }
  var lists = [this.floats, this.auto];
  for (var L = 0; L < 2; L++) for (var i = 0; i < lists[L].length; i++) {
    var it = lists[L][i], k = it.panes.indexOf(pane);
    if (k >= 0) { it.panes.splice(k, 1); if (!it.panes.length) lists[L].splice(i, 1); else if (it.cur === pane) it.cur = it.panes[0]; return [pane]; }
  }
  void self; return [pane];
};

/* ---- rendering ---- */
Win.prototype.buildDock = function () {
  var self = this, body = this.body;
  this.dock = new Dock(this);
  this.dockRoot = el('div', 'st-droot');
  this.strips = {};
  ['top', 'left', 'right', 'bottom'].forEach(function (s) { var st = self.strips[s] = el('div', 'st-ahs st-ahs-' + s); body.appendChild(st); });
  body.appendChild(this.dockRoot);
  this.flayer = el('div', 'st-flayer'); body.appendChild(this.flayer);
  /* the pane title bars: drag, double click, pushpin, close */
  ['review', 'command', 'vars', 'props'].forEach(function (p) { self.decorate(p); });
  this.paneEl.results.addEventListener('focusin', function () { self.setActive('results'); });
  this.renderDock();
};
Win.prototype.decorate = function (p) {
  var self = this, pane = this.paneEl[p], h = pane.querySelector('.st-ph');
  h.classList.add('st-dh');
  var pin = btn('', 'st-phb st-pinb', 'Auto Hide'); pin.innerHTML = PIN_SVG; pin.setAttribute('aria-label', 'Auto Hide');
  pin.addEventListener('click', function (ev) { ev.stopPropagation(); self.togglePin(p); });
  h.appendChild(pin);
  if (p !== 'command') {
    var x = btn('', 'st-phb st-closeb', 'Close'); x.innerHTML = X_SVG; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function (ev) { ev.stopPropagation(); self.closePane(p); });
    h.appendChild(x);
  }
  pane.addEventListener('focusin', function () { self.setActive(p); });
  pane.addEventListener('pointerdown', function () { self.setActive(p); });
  h.addEventListener('dblclick', function (ev) { if (ev.target.closest('button,input')) return; self.toggleFloat(p); });
  h.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 || ev.target.closest('button,input') || self.w.classList.contains('st-narrow')) return;
    self.dragStart(ev, p, h, false);
  });
};
Win.prototype.setActive = function (p) {
  if (this.activePane === p) return;
  this.activePane = p;
  for (var k in this.paneEl) this.paneEl[k].classList.toggle('st-act', k === p);
  if (this.ttl) this.ttl.textContent = 'StatLab - [' + PANE_NAMES[p] + ']';
};
/* a window moved to another place in the page forgets how far it was scrolled: keep it (Results at the end stays at the end) */
Win.prototype.keepScroll = function () {
  var keep = [];
  [this.res, this.revList, this.varList, this.propsMain && this.propsMain.body].forEach(function (e) { if (e) keep.push({ e: e, t: e.scrollTop, l: e.scrollLeft, end: e.scrollHeight - e.scrollTop - e.clientHeight < 4 }); });
  return function () { keep.forEach(function (k) { k.e.scrollTop = k.end && k.e.classList.contains('st-results') ? k.e.scrollHeight : k.t; k.e.scrollLeft = k.l; }); };
};
Win.prototype.renderDock = function () {
  var self = this, D = this.dock, back = this.keepScroll(), root = clear(this.dockRoot);
  clear(this.flayer);
  ['top', 'left', 'right', 'bottom'].forEach(function (s) { clear(self.strips[s]); });
  if (this.w.classList.contains('st-narrow')) { this.renderNarrow(); back(); return; }
  this.w.classList.toggle('st-locksplit', !!D.prefs.lockSplit);
  this.w.classList.toggle('st-nopin', !D.prefs.autoHide);
  var nodeEl = this.nodeEl = {};
  function build(n) {
    var e;
    if (n.t === 'r') { e = el('div', 'st-dleaf st-dres'); e.appendChild(self.paneEl.results); }
    else if (n.t === 'g') {
      e = el('div', 'st-dleaf st-dgroup');
      if (n.panes.indexOf(n.cur) < 0) n.cur = n.panes[0];
      e.appendChild(self.paneEl[n.cur]);
      if (n.panes.length > 1) e.appendChild(self.tabStrip(n.panes, n.cur, function (p) { n.cur = p; D.save(); self.renderDock(); }));
    } else {
      e = el('div', 'st-dsplit st-d' + n.dir);
      n.kids.forEach(function (k, i) {
        if (i) e.appendChild(self.splitter(n, i));
        e.appendChild(build(k));
      });
    }
    e.style.flexGrow = String(n.f);
    nodeEl[n.id] = e; e.dataset.id = n.id;
    return e;
  }
  root.appendChild(build(D.tree));
  /* undocked docking windows */
  D.floats.forEach(function (f) { self.flayer.appendChild(self.floatEl(f)); });
  /* Auto Hide tabs */
  D.auto.forEach(function (a) {
    var st = self.strips[a.side];
    a.panes.forEach(function (p) {
      var t = el('button', 'st-aht', PANE_NAMES[p]); t.type = 'button';
      t.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse') self.slideOut(a, p); });
      t.addEventListener('click', function () { if (self.slid && self.slid.a === a && self.slid.p === p) self.slideIn(); else self.slideOut(a, p); });
      st.appendChild(t);
    });
  });
  for (var p in this.paneEl) if (p !== 'results') this.paneEl[p].classList.toggle('st-pinned', D.whereIs(p) === 'auto');
  back();
};
Win.prototype.tabStrip = function (panes, cur, pick) {
  var self = this, s = el('div', 'st-dtabsb');
  panes.forEach(function (p) {
    var t = el('button', 'st-dtabb' + (p === cur ? ' on' : ''), PANE_NAMES[p]); t.type = 'button';
    t.addEventListener('click', function () { pick(p); });
    t.addEventListener('dblclick', function () { self.toggleFloat(p, true); });
    t.addEventListener('pointerdown', function (ev) { if (ev.button === 0 && !self.w.classList.contains('st-narrow')) self.dragStart(ev, p, t, true); });
    s.appendChild(t);
  });
  return s;
};
Win.prototype.splitter = function (split, i) {
  var self = this, s = el('div', 'st-dsplitter');
  s.setAttribute('role', 'separator'); s.setAttribute('aria-orientation', split.dir === 'row' ? 'vertical' : 'horizontal');
  s.addEventListener('pointerdown', function (ev) {
    if (self.dock.prefs.lockSplit || ev.button !== 0) return;
    ev.preventDefault();
    var a = split.kids[i - 1], b = split.kids[i], ea = self.nodeEl[a.id], eb = self.nodeEl[b.id];
    var horiz = split.dir === 'row', ra = ea.getBoundingClientRect(), rb = eb.getBoundingClientRect();
    var pa = horiz ? ra.width : ra.height, pb = horiz ? rb.width : rb.height, f = a.f + b.f, x0 = horiz ? ev.clientX : ev.clientY;
    try { s.setPointerCapture(ev.pointerId); } catch (e) {}
    s.classList.add('on');
    function mv(e) {
      var d = (horiz ? e.clientX : e.clientY) - x0, na = Math.max(48, Math.min(pa + pb - 48, pa + d));
      a.f = f * na / (pa + pb); b.f = f - a.f;
      ea.style.flexGrow = String(a.f); eb.style.flexGrow = String(b.f);
    }
    function up() { s.classList.remove('on'); s.removeEventListener('pointermove', mv); s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up); self.dock.save(); }
    s.addEventListener('pointermove', mv); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  });
  return s;
};
Win.prototype.floatEl = function (f) {
  var self = this, e = el('div', 'st-dfloat');
  if (f.panes.indexOf(f.cur) < 0) f.cur = f.panes[0];
  e.appendChild(this.paneEl[f.cur]);
  if (f.panes.length > 1) e.appendChild(this.tabStrip(f.panes, f.cur, function (p) { f.cur = p; self.dock.save(); self.renderDock(); }));
  e.style.left = f.x + 'px'; e.style.top = f.y + 'px'; e.style.width = f.w + 'px'; e.style.height = f.h + 'px';
  resizable(e, this.flayer, function (r) { f.x = r.x; f.y = r.y; f.w = r.w; f.h = r.h; self.dock.save(); });
  e.addEventListener('pointerdown', function () { if (e.parentNode && e !== e.parentNode.lastChild) e.parentNode.appendChild(e); });
  return e;
};
Win.prototype.renderNarrow = function () {
  /* phones and the iPad upright: Results above, Command below, the other windows as tabs (nothing docks) */
  var self = this, root = this.dockRoot;
  root.appendChild(this.paneEl.results);
  root.appendChild(this.paneEl.command);
  root.appendChild(this.tabs);
  var hold = this.narrowHold = el('div', 'st-nhold');
  if (!this.pane) this.pane = 'vars';
  hold.appendChild(this.paneEl[this.pane === 'review' ? 'review' : this.pane === 'props' ? 'props' : 'vars']);
  root.appendChild(hold);
  void self;
};

/* ---- moving a docking window ---- */
Win.prototype.dragStart = function (ev, p, handle, single) {
  var self = this, D = this.dock;
  if (!D.prefs.dockable) return;
  var x0 = ev.clientX, y0 = ev.clientY, started = false, id = ev.pointerId;
  var where = D.whereIs(p), panes;
  if (where === 'auto') return;
  if (where === 'dock') { var lf = D.leafOf(p).n; panes = single ? [p] : lf.panes.slice(); }
  else if (where === 'float') { var fl = D.floats.filter(function (f) { return f.panes.indexOf(p) >= 0; })[0]; panes = single ? [p] : fl.panes.slice(); }
  else return;
  var src = this.paneEl[p].getBoundingClientRect();
  try { handle.setPointerCapture(id); } catch (e) {}
  function mv(e) {
    if (!started) { if (Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) < 5) return; started = true; self.dragBegin(panes, src, x0, y0); }
    self.dragMove(e.clientX, e.clientY);
  }
  function up(e) {
    handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', cancel);
    document.removeEventListener('keydown', esc, true);
    if (started) self.dragEnd(e.clientX, e.clientY);
  }
  function cancel() { started = false; up({}); self.dragCancel(); }
  function esc(e) { if (e.key === 'Escape' && started) { e.stopPropagation(); e.preventDefault(); started = false; self.dragCancel(); handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', cancel); try { handle.releasePointerCapture(id); } catch (x) {} document.removeEventListener('keydown', esc, true); } }
  handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', cancel);
  document.addEventListener('keydown', esc, true);
};
Win.prototype.dragBegin = function (panes, src, x0, y0) {
  var self = this, body = this.body.getBoundingClientRect();
  this.closeMenu(); this.slideIn();
  var g = this.drag = { panes: panes, w: src.width, h: src.height, dx: x0 - src.left, dy: y0 - src.top, op: null };
  var layer = g.layer = el('div', 'st-dguides');
  g.box = el('div', 'st-dghost'); layer.appendChild(g.box);
  g.prev = el('div', 'st-dprev'); g.prev.hidden = true; layer.appendChild(g.prev);
  /* the outer guides: middle of each edge of the main window */
  g.outer = {};
  [['top', body.width / 2, 16], ['bottom', body.width / 2, body.height - 16], ['left', 16, body.height / 2], ['right', body.width - 16, body.height / 2]].forEach(function (o) {
    var b = self.guideBtn('o-' + o[0], o[0]); b.style.left = (o[1] - 13) + 'px'; b.style.top = (o[2] - 13) + 'px'; layer.appendChild(b);
  });
  g.compass = el('div', 'st-compass'); g.compass.hidden = true; layer.appendChild(g.compass);
  this.body.appendChild(layer);
  this.w.classList.add('st-dragging');
};
Win.prototype.guideBtn = function (op, side) {
  var b = el('div', 'st-guide st-g-' + side); b.dataset.op = op;
  b.innerHTML = '<i></i>';
  return b;
};
Win.prototype.dragTarget = function (x, y) {
  /* the docked window (or Results) under the pointer, but not the one being dragged */
  var g = this.drag, D = this.dock, hit = null;
  var ids = Object.keys(this.nodeEl);
  for (var i = 0; i < ids.length; i++) {
    var hitN = D.find(+ids[i]); if (!hitN) continue;
    var n = hitN.n; if (n.t === 's') continue;
    if (n.t === 'g' && n.panes.every(function (p) { return g.panes.indexOf(p) >= 0; })) continue;
    var r = this.nodeEl[n.id].getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) hit = { n: n, r: r };
  }
  return hit;
};
Win.prototype.dragMove = function (x, y) {
  var g = this.drag, body = this.body.getBoundingClientRect(), self = this;
  g.box.style.left = (x - body.left - g.dx) + 'px'; g.box.style.top = (y - body.top - g.dy) + 'px';
  g.box.style.width = g.w + 'px'; g.box.style.height = g.h + 'px';
  /* compass over the window under the pointer */
  var t = this.dragTarget(x, y);
  if (!t) { if (g.target) { g.compass.hidden = true; g.target = null; } }
  else if (!g.target || g.target.n.id !== t.n.id) {
    g.target = t; var c = clear(g.compass); g.compass.hidden = false;
    var cx = (t.r.left + t.r.right) / 2 - body.left, cy = (t.r.top + t.r.bottom) / 2 - body.top;
    c.style.left = (cx - 46) + 'px'; c.style.top = (cy - 46) + 'px';
    c.classList.toggle('st-c5', t.n.t === 'g');
    [['top', 33, 0], ['left', 0, 33], ['right', 66, 33], ['bottom', 33, 66]].concat(t.n.t === 'g' ? [['center', 33, 33]] : []).forEach(function (o) {
      var b = self.guideBtn('t-' + o[0], o[0]); b.style.left = o[1] + 'px'; b.style.top = o[2] + 'px'; c.appendChild(b);
    });
  }
  /* which guide is under the pointer */
  var op = null, els = g.layer.querySelectorAll('.st-guide');
  for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); var on = x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2; els[i].classList.toggle('on', on); if (on) op = els[i].dataset.op; }
  g.op = op;
  /* preview of the place */
  var P = null, rt = this.dockRoot.getBoundingClientRect();
  if (op && op.indexOf('o-') === 0) {
    var s = op.slice(2), fw = rt.width * 0.2, fh = rt.height * 0.22;
    P = s === 'left' ? [rt.left, rt.top, fw, rt.height] : s === 'right' ? [rt.right - fw, rt.top, fw, rt.height] : s === 'top' ? [rt.left, rt.top, rt.width, fh] : [rt.left, rt.bottom - fh, rt.width, fh];
  } else if (op && g.target) {
    var tr = g.target.r, s2 = op.slice(2), q = g.target.n.t === 'r' ? 0.3 : 0.5;
    P = s2 === 'center' ? [tr.left, tr.top, tr.width, tr.height] : s2 === 'left' ? [tr.left, tr.top, tr.width * q, tr.height] : s2 === 'right' ? [tr.right - tr.width * q, tr.top, tr.width * q, tr.height] : s2 === 'top' ? [tr.left, tr.top, tr.width, tr.height * q] : [tr.left, tr.bottom - tr.height * q, tr.width, tr.height * q];
  }
  g.prev.hidden = !P; g.box.hidden = !!P;
  if (P) { g.prev.style.left = (P[0] - body.left) + 'px'; g.prev.style.top = (P[1] - body.top) + 'px'; g.prev.style.width = P[2] + 'px'; g.prev.style.height = P[3] + 'px'; }
};
Win.prototype.dragCancel = function () {
  if (!this.drag) return;
  if (this.drag.layer.parentNode) this.drag.layer.parentNode.removeChild(this.drag.layer);
  this.drag = null; this.w.classList.remove('st-dragging');
};
Win.prototype.dragEnd = function (x, y) {
  var g = this.drag, D = this.dock, body = this.body.getBoundingClientRect();
  if (!g) return;
  this.dragMove(x, y);
  var op = g.op, target = g.target, panes = g.panes;
  this.dragCancel();
  if (!op) {
    if (!D.prefs.allowUndock) {
      if (!this.undockHint) { this.undockHint = true; this.toast('A window docks only when dropped on a blue marker. To place it freely, turn on Edit › Preferences › General Preferences › “Docked windows can be pulled out”.'); }
      return;
    }
    var w = D.whereIs(panes[0]);
    if (w === 'float') { var fl = D.floats.filter(function (f) { return f.panes.indexOf(panes[0]) >= 0; })[0]; if (fl.panes.length === panes.length) { fl.x = Math.round(x - body.left - g.dx); fl.y = Math.round(y - body.top - g.dy); this.clampFloat(fl); D.save(); this.renderDock(); return; } }
    panes.forEach(function (p) { D.takeOut(p); });
    if (w === 'dock') panes.forEach(function (p) { D.desc[p] = D.desc[p] || {}; });
    var f = { panes: panes, cur: panes[0], x: Math.round(x - body.left - g.dx), y: Math.round(y - body.top - g.dy), w: Math.round(Math.max(160, g.w)), h: Math.round(Math.max(120, g.h)) };
    this.clampFloat(f); D.floats.push(f);
    D.save(); this.renderDock(); return;
  }
  /* the target may move in the tree when the dragged window leaves it: find it again by its id */
  var tid = target ? target.n.id : null;
  panes.forEach(function (p) { D.takeOut(p); });
  var side = op.slice(2), node = G(panes, 1);
  if (op.indexOf('o-') === 0) D.outer(side, node);
  else {
    var t = D.find(tid);
    if (!t) D.outer('right', node);
    else if (side === 'center' && t.n.t === 'g') { panes.forEach(function (p) { t.n.panes.push(p); }); t.n.cur = panes[0]; }
    else D.insert(t.n, side, node, t.n.t === 'r' ? 0.3 : 0.5);
  }
  D.save(); this.renderDock(); this.setActive(panes[0]);
};
Win.prototype.clampFloat = function (f) {
  var r = this.body.getBoundingClientRect();
  f.w = Math.min(f.w, Math.max(160, r.width - 4)); f.h = Math.min(f.h, Math.max(100, r.height - 4));
  f.x = Math.max(0, Math.min(r.width - 60, f.x)); f.y = Math.max(0, Math.min(r.height - 24, f.y));
};
Win.prototype.toggleFloat = function (p, single) {
  var D = this.dock, w = D.whereIs(p);
  if (this.w.classList.contains('st-narrow') || !D.prefs.dockable) return;
  if (w === 'float') {
    var fl = D.floats.filter(function (f) { return f.panes.indexOf(p) >= 0; })[0], panes = single ? [p] : fl.panes.slice();
    panes.forEach(function (q) { D.takeOut(q); });
    D.restore(panes);
  } else if (w === 'dock') {
    if (!D.prefs.allowUndock) { this.toast('To undock a window, turn on Edit › Preferences › General Preferences › “Docked windows can be pulled out”.'); return; }
    var lf = D.leafOf(p).n, pp = single ? [p] : lf.panes.slice(), r = this.paneEl[p].getBoundingClientRect(), b = this.body.getBoundingClientRect();
    D.remove(pp);
    var f = { panes: pp, cur: p, x: Math.round(r.left - b.left + 24), y: Math.round(r.top - b.top + 24), w: Math.round(Math.max(200, r.width)), h: Math.round(Math.max(150, Math.min(r.height, b.height * 0.6))) };
    this.clampFloat(f); D.floats.push(f);
  } else return;
  D.save(); this.renderDock();
};
Win.prototype.closePane = function (p) {
  var D = this.dock;
  if (this.slid && this.slid.a.panes.indexOf(p) >= 0) this.slideIn();
  var w = D.whereIs(p);
  if (w === 'dock') D.remove([p]); else D.takeOut(p);
  D.hidden[p] = true;
  D.save(); this.renderDock();
};
Win.prototype.showDockPane = function (p) {
  /* Window > Review/Variables/Properties/Command: show the window (dock it back if it was closed) and focus it */
  var D = this.dock;
  if (this.w.classList.contains('st-narrow')) { if (p !== 'command') this.showPane(p); else this.cmd.focus(); return; }
  var w = D.whereIs(p);
  if (w === 'hidden') { delete D.hidden[p]; D.restore([p]); D.save(); this.renderDock(); }
  else if (w === 'auto') { var a = D.auto.filter(function (x) { return x.panes.indexOf(p) >= 0; })[0]; this.slideOut(a, p); }
  else if (w === 'dock') { var lf = D.leafOf(p).n; if (lf.cur !== p) { lf.cur = p; this.renderDock(); } }
  else if (w === 'float') { var fl = D.floats.filter(function (f) { return f.panes.indexOf(p) >= 0; })[0]; if (fl.cur !== p) { fl.cur = p; this.renderDock(); } }
  var f = this.paneEl[p].querySelector('input:not([type=checkbox]),.st-rlist,.st-vlist,.st-plist');
  if (p === 'command') f = this.cmd;
  try { if (f) f.focus({ preventScroll: true }); } catch (e) {}
  this.setActive(p);
};

/* ---- Auto Hide (pushpin) ---- */
Win.prototype.togglePin = function (p) {
  var D = this.dock, w = D.whereIs(p);
  if (w === 'auto') {
    var a = D.auto.filter(function (x) { return x.panes.indexOf(p) >= 0; })[0];
    this.slideIn();
    D.auto.splice(D.auto.indexOf(a), 1);
    D.restore(a.panes);
  } else if (w === 'dock') {
    var lf = D.leafOf(p).n, e = this.nodeEl[lf.id].getBoundingClientRect(), rr = this.paneEl.results.getBoundingClientRect();
    var side = e.right <= rr.left + 2 ? 'left' : e.left >= rr.right - 2 ? 'right' : e.bottom <= rr.top + 2 ? 'top' : 'bottom';
    var size = side === 'left' || side === 'right' ? e.width : e.height;
    var panes = lf.panes.slice(), cur = lf.cur;
    D.remove(panes);
    D.auto.push({ panes: panes, cur: cur, side: side, size: Math.round(size) });
  } else return;
  D.save(); this.renderDock();
};
Win.prototype.slideOut = function (a, p) {
  if (this.slid && this.slid.a === a && this.slid.p === p) return;
  this.slideIn();
  var self = this, b = this.body.getBoundingClientRect(), e = el('div', 'st-dslide st-dslide-' + a.side);
  a.cur = p;
  e.appendChild(this.paneEl[p]);
  var size = Math.max(140, Math.min(a.size || 220, (a.side === 'left' || a.side === 'right' ? b.width : b.height) * 0.6));
  if (a.side === 'left' || a.side === 'right') e.style.width = size + 'px'; else e.style.height = size + 'px';
  /* it slides out next to its tab, over the docked windows */
  var r = this.dockRoot.getBoundingClientRect();
  e.style.top = (r.top - b.top) + 'px'; e.style.bottom = (b.bottom - r.bottom) + 'px'; e.style.left = (r.left - b.left) + 'px'; e.style.right = (b.right - r.right) + 'px';
  e.style[{ left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[a.side]] = 'auto';
  this.flayer.appendChild(e);
  this.slid = { a: a, p: p, el: e };
  var tm = null;
  e.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'mouse') return; tm = setTimeout(function () { if (!e.contains(document.activeElement)) self.slideIn(); }, 700); });
  e.addEventListener('pointerenter', function () { clearTimeout(tm); });
  this.slidOff = function (ev) { if (self.slid && !e.contains(ev.target) && !ev.target.closest('.st-ahs,.st-ctx,.st-mbox,.st-layer')) self.slideIn(); };
  document.addEventListener('pointerdown', this.slidOff, true);
  this.setActive(p);
};
Win.prototype.slideIn = function () {
  if (!this.slid) return;
  var e = this.slid.el; this.slid = null;
  if (e.parentNode) e.parentNode.removeChild(e);
  document.removeEventListener('pointerdown', this.slidOff, true);
};

/* ---- Edit > Preferences ---- */
Win.prototype.loadLayout = function (name) {
  if (name !== 'Widescreen Layout (default)') { this.toast('The simulator does not have the layout “' + name + '”; Edit › Preferences › Load Preference Set › Widescreen Layout (default) restores the default.'); return; }
  this.slideIn(); this.dock.reset();
  for (var k in PREF_DEF) this.dock.prefs[k] = PREF_DEF[k];
  store.set('prefs', this.dock.prefs); this.dock.save();
  this.renderDock();
};
Win.prototype.openPrefs = function () {
  /* Window settings: only the settings the simulator really has (docking and the layout of the windows) */
  var self = this, D = this.dock, P = {}; for (var k in D.prefs) P[k] = D.prefs[k];
  var wrap = el('div', 'st-dlgwrap'), box = el('div', 'st-dlg st-prefs');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Window settings');
  var tb = el('div', 'st-dtitle'); tb.appendChild(el('span', null, 'Window settings'));
  var x = btn('×', 'st-x', 'Close'); tb.appendChild(x); box.appendChild(tb);
  var bd = el('div', 'st-dbody'); box.appendChild(bd);
  function chk(k, label) {
    var l = el('label', 'st-fc'), c = el('input'); c.type = 'checkbox'; c.checked = !!P[k];
    c.addEventListener('change', function () { P[k] = c.checked; });
    l.appendChild(c); l.appendChild(document.createTextNode(label)); return l;
  }
  function draw() {
    clear(bd);
    bd.appendChild(chk('dockable', 'Windows can be docked to the edges'));
    bd.appendChild(chk('allowUndock', 'Docked windows can be pulled out'));
    bd.appendChild(chk('lockSplit', 'Lock the dividers between docked windows'));
    bd.appendChild(chk('autoHide', 'Pins to hide docked windows at the edge'));
    bd.appendChild(chk('floatDlg', 'Dialogs and pulled-out windows stay on top'));
    bd.appendChild(chk('viewerTabs', 'Open help pages in tabs'));
    bd.appendChild(el('p', 'st-fnote', 'The settings are kept in this browser.'));
  }
  var ft = el('div', 'st-dfoot'), r2 = el('div', 'st-dright'), ok = btn('OK', 'st-dok'), ca = btn('Cancel'), ap = btn('Apply'); ap.disabled = true;
  r2.appendChild(ok); r2.appendChild(ca); r2.appendChild(ap); ft.appendChild(el('div')); ft.appendChild(r2); box.appendChild(ft);
  function close() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); if (!self.layer.firstChild) self.w.classList.remove('st-haslayer'); }
  ok.addEventListener('click', function () { for (var k2 in P) D.prefs[k2] = P[k2]; store.set('prefs', D.prefs); close(); self.renderDock(); });
  ca.addEventListener('click', close); x.addEventListener('click', close);
  box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } });
  draw();
  wrap.appendChild(box); this.layer.appendChild(wrap); this.w.classList.add('st-haslayer');
  this.movable(box, tb);
};

/* ---- moving and sizing separate windows (Graph, Do-file Editor, Data Editor, dialogs) ---- */
Win.prototype.movable = function (box, handle) {
  var self = this;
  handle.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 || ev.target.closest('button,input,select') || self.w.classList.contains('st-narrow') || box.classList.contains('st-max')) return;
    var host = box.offsetParent || self.w, hr = host.getBoundingClientRect(), r = box.getBoundingClientRect();
    var dx = ev.clientX - r.left, dy = ev.clientY - r.top, id = ev.pointerId, moved = false;
    try { handle.setPointerCapture(id); } catch (e) {}
    function mv(e) {
      if (!moved && Math.abs(e.clientX - ev.clientX) + Math.abs(e.clientY - ev.clientY) < 3) return;
      if (!moved) { moved = true; box.style.left = (r.left - hr.left) + 'px'; box.style.top = (r.top - hr.top) + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; box.style.transform = 'none'; box.style.margin = '0'; box.classList.add('st-moved'); }
      var x = e.clientX - hr.left - dx, y = e.clientY - hr.top - dy;
      x = Math.max(-r.width + 80, Math.min(hr.width - 80, x)); y = Math.max(0, Math.min(hr.height - 28, y));
      box.style.left = x + 'px'; box.style.top = y + 'px';
    }
    function up() { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); }
    handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  });
};
function resizable(box, host, done) {
  ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (d) {
    var h = el('div', 'st-rz st-rz-' + d); box.appendChild(h);
    h.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || box.classList.contains('st-max')) return;
      ev.preventDefault(); ev.stopPropagation();
      var hr = host.getBoundingClientRect(), r = box.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY;
      var R = { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height };
      try { h.setPointerCapture(ev.pointerId); } catch (e) {}
      function mv(e) {
        var dx = e.clientX - x0, dy = e.clientY - y0, n = { x: R.x, y: R.y, w: R.w, h: R.h };
        if (d.indexOf('e') >= 0) n.w = Math.max(160, R.w + dx);
        if (d.indexOf('s') >= 0) n.h = Math.max(90, R.h + dy);
        if (d.indexOf('w') >= 0) { n.w = Math.max(160, R.w - dx); n.x = R.x + R.w - n.w; }
        if (d.indexOf('n') >= 0) { n.h = Math.max(90, R.h - dy); n.y = Math.max(0, R.y + R.h - n.h); }
        box.style.left = n.x + 'px'; box.style.top = n.y + 'px'; box.style.width = n.w + 'px'; box.style.height = n.h + 'px';
        box.style.right = 'auto'; box.style.bottom = 'auto'; box.style.maxHeight = 'none'; box.classList.add('st-moved');
        h.last = n;
      }
      function up() { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); if (done && h.last) done(h.last); }
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  });
}
/* ---- src/ui-data.js ---- */
/* STSIM data windows, as in Stata 13 ([GSW] 2, 6, 7; checked in StataMP 13 on 29. 10. 2026):
   - the Variables window: a click selects (Ctrl/Shift for more), a double click or the arrow in the one-click paste
     column puts the name into the Command window; filter (funnel), sorting by a click on a column title; right click
     (or the ⋯ button on touch screens): Keep Only Selected Variables, Drop Selected Variables (with Stata's question),
     Copy Varlist, Select All, Send Varlist to Command Window;
   - the Properties window: Variables (Name, Label, Type, Format, Value Label, Notes) and Data; the lock in its title
     bar allows changes, each change runs its command (rename, label variable, format) as Stata does;
   - the Data Editor (Edit / Browse): Cursor Location and the value box, the grid (strings red), its own Variables and
     Properties panes, the status bar; typing into a cell runs replace … in #, into the first empty column
     generate var# = … in #, below the last row set obs # first; right click: Data › Add Variable…, Replace Contents…,
     Sort Data…, Keep Only / Drop Selected Data, Hide / Show variables;
   - the Variables Manager: the variable list and Variable Properties with Apply (rename, label variable, format). */

/* ------------------------------------------------------------------ shared pieces */
function quoteStr(t) { return t.indexOf('"') >= 0 ? '`"' + t + '"\'' : '"' + t + '"'; }
var NUMRE = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i;
function typeBytes(t) { var m = /^str(\d+)/.exec(t); if (m) return +m[1]; return { byte: 1, int: 2, long: 4, float: 4, double: 8 }[t] || 4; }
/* a small context menu: items [label, enabled, fn] or null (separator) or [label, false] */
Win.prototype.ctxMenu = function (x, y, items) {
  var self = this; this.closeMenu(); this.closeCtx();
  var box = this.ctxBox = el('div', 'st-menu st-ctx'); box.setAttribute('role', 'menu');
  items.forEach(function (it) {
    if (!it) { box.appendChild(el('div', 'st-msep')); return; }
    if (it.head) { box.appendChild(el('div', 'st-mhead', it.head)); return; }
    var b = el('button', 'st-mitem', it[0]); b.type = 'button'; b.setAttribute('role', 'menuitem');
    if (it[2]) { var k = el('span', 'st-mkey', it[3] || ''); b.appendChild(k); }
    if (!it[1]) { b.disabled = true; b.classList.add('st-off'); }
    else b.addEventListener('click', function (ev) { ev.stopPropagation(); self.closeCtx(); it[2](); });
    box.appendChild(b);
  });
  box.addEventListener('click', function (ev) { ev.stopPropagation(); });
  this.w.appendChild(box);
  var wr = this.w.getBoundingClientRect();
  box.style.left = Math.max(0, x - wr.left) + 'px'; box.style.top = Math.max(0, y - wr.top) + 'px';
  var br = box.getBoundingClientRect();
  if (br.right > wr.right) box.style.left = Math.max(0, x - wr.left - br.width) + 'px';
  if (br.bottom > wr.bottom) box.style.top = Math.max(0, wr.height - br.height - 4) + 'px';
};
/* a Windows message box with a question (Stata's "Drop Variables") */
Win.prototype.askBox = function (title, msg, yes) {
  var self = this, ov = el('div', 'st-mbwrap st-askwrap'), mb = el('div', 'st-mbox');
  mb.setAttribute('role', 'alertdialog'); mb.setAttribute('aria-label', title);
  mb.appendChild(el('div', 'st-dtitle', title));
  var b = el('div', 'st-mbody'); b.appendChild(el('span', 'st-mbic st-mbq', '?')); b.appendChild(el('span', null, msg)); mb.appendChild(b);
  var f = el('div', 'st-mbfoot'), y = btn('Yes', 'st-dok'), n = btn('No');
  function done() { if (ov.parentNode) ov.parentNode.removeChild(ov); if (!self.layer.firstChild) self.w.classList.remove('st-haslayer'); }
  y.addEventListener('click', function () { done(); yes(); });
  n.addEventListener('click', done);
  f.appendChild(y); f.appendChild(n); mb.appendChild(f); ov.appendChild(mb);
  this.layer.appendChild(ov); this.w.classList.add('st-haslayer');
  try { y.focus(); } catch (e) {}
};
/* a command issued by a window (Data Editor, Properties, Variables): it runs, shows in Results and Review */
Win.prototype.uiRun = function (cmds) {
  var self = this, ok = true;
  [].concat(cmds).forEach(function (c) { if (!ok) return; var r = self.exec(c, 'ui'); if (r.rc) ok = false; });
  return ok;
};
Win.prototype.copyText = function (t) { try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) {} this.clip = t; };

/* ------------------------------------------------------------------ the Variables window */
Win.prototype.buildVars = function () {
  var self = this, pane = el('section', 'st-pane st-vars');
  var ph = el('h4', 'st-ph st-rph'); ph.appendChild(el('span', 'st-pht', 'Variables'));
  var mb = btn('⋯', 'st-phb st-touch', 'Menu of the Variables window (right-click)'), fb = btn('', 'st-phb st-funnel', 'Filter');
  fb.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M1 2h10L7 6.5V10L5 11V6.5Z" fill="currentColor"/></svg>';
  ph.appendChild(mb); ph.appendChild(fb); pane.appendChild(ph);
  var fbar = el('div', 'st-rfilter'); fbar.hidden = true;
  var fi = this.varFilter = noAuto(el('input', 'st-rfi')); fi.type = 'text'; fi.placeholder = 'Filter variables here'; fi.setAttribute('aria-label', 'Filter variables here');
  fbar.appendChild(fi); pane.appendChild(fbar);
  var head = el('div', 'st-vhead st-vhead3');
  head.appendChild(el('span', 'st-vpc', ''));
  this.vSort = { col: null, dir: 0 };
  [['Variable', 'name'], ['Label', 'label']].forEach(function (h) {
    var s = el('span', 'st-vhc', h[0]); s.setAttribute('role', 'button'); s.title = 'Sort (ascending, descending, data order)';
    s.addEventListener('click', function () {
      var st = self.vSort; if (st.col !== h[1]) { st.col = h[1]; st.dir = 1; } else st.dir = st.dir === 1 ? -1 : 0;
      if (!st.dir) st.col = null; self.refreshVars();
    });
    head.appendChild(s);
  });
  pane.appendChild(head);
  this.varList = el('div', 'st-vlist'); this.varList.setAttribute('role', 'listbox'); this.varList.setAttribute('aria-multiselectable', 'true');
  pane.appendChild(this.varList);
  this.vsel = []; this.vAnchor = null;
  fb.addEventListener('click', function () { fbar.hidden = !fbar.hidden; fb.classList.toggle('on', !fbar.hidden); if (!fbar.hidden) try { fi.focus(); } catch (e) {} else { fi.value = ''; self.refreshVars(); } });
  fi.addEventListener('input', function () { self.refreshVars(); });
  mb.addEventListener('click', function (ev) { ev.stopPropagation(); var r = mb.getBoundingClientRect(); self.varsMenu(r.left, r.bottom); });
  this.varList.addEventListener('contextmenu', function (ev) { ev.preventDefault(); self.varsMenu(ev.clientX, ev.clientY); });
  this.varList.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'a' || ev.key === 'A')) { ev.preventDefault(); self.vsel = self.shownVars().map(function (v) { return v.name; }); self.refreshVars(); }
    else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) { ev.preventDefault(); self.copyText(self.vsel.join(' ')); }
  });
  this.varList.tabIndex = 0;
  return pane;
};
Win.prototype.shownVars = function () {
  var f = this.varFilter ? this.varFilter.value.trim().toLowerCase() : '', st = this.vSort || {};
  var list = this.s.ds.vars.filter(function (v) {
    if (!f) return true;
    return f.split(/\s+/).some(function (w) { return v.name.toLowerCase().indexOf(w) >= 0 || (v.label || '').toLowerCase().indexOf(w) >= 0; });
  });
  if (st.col) {
    list = list.slice().sort(function (a, b) { var x = String(a[st.col] || '').toLowerCase(), y = String(b[st.col] || '').toLowerCase(); return x < y ? -st.dir : x > y ? st.dir : 0; });
  }
  return list;
};
Win.prototype.refreshVars = function () {
  var self = this, l = clear(this.varList), names = this.s.ds.vars.map(function (v) { return v.name; });
  this.vsel = (this.vsel || []).filter(function (n) { return names.indexOf(n) >= 0; });
  var shown = this.shownVars();
  shown.forEach(function (v) {
    var on = self.vsel.indexOf(v.name) >= 0, r = el('div', 'st-vrow' + (on ? ' on' : ''));
    r.setAttribute('role', 'option'); r.setAttribute('aria-selected', on ? 'true' : 'false');
    var pc = btn('»', 'st-vpaste', 'Insert ' + v.name + ' into the Command window');
    pc.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    pc.addEventListener('click', function (ev) { ev.stopPropagation(); self.insert(v.name); });
    r.appendChild(pc); r.appendChild(el('span', 'st-vn', v.name)); r.appendChild(el('span', 'st-vl', v.label || ''));
    r.title = v.name + ' · ' + v.type + ' · ' + v.fmt + ' – double-click (or ») inserts the name into the Command window';
    r.addEventListener('mousedown', function (ev) { if (ev.detail > 1) ev.preventDefault(); });
    r.addEventListener('click', function (ev) { self.varClick(v.name, ev, shown); });
    r.addEventListener('dblclick', function () { self.insert(v.name); });
    r.addEventListener('contextmenu', function () { if (self.vsel.indexOf(v.name) < 0) { self.vsel = [v.name]; self.vAnchor = v.name; self.refreshVars(); } });
    l.appendChild(r);
  });
  if (!this.s.ds.vars.length) l.appendChild(el('p', 'st-empty', 'There are no items to show.'));
  if (this.propsMain) this.propsMain.render(this.vsel);
  if (this.dataWin) this.fillData();
  if (this.vmWin) this.fillVM();
};
Win.prototype.varClick = function (name, ev, shown) {
  var sel = this.vsel;
  if (ev.shiftKey && this.vAnchor) {
    var ns = shown.map(function (v) { return v.name; }), a = ns.indexOf(this.vAnchor), b = ns.indexOf(name);
    if (a >= 0 && b >= 0) { this.vsel = ns.slice(Math.min(a, b), Math.max(a, b) + 1); this.refreshVars(); return; }
  }
  if (ev.ctrlKey || ev.metaKey) { var i = sel.indexOf(name); if (i >= 0) sel.splice(i, 1); else sel.push(name); }
  else this.vsel = [name];
  this.vAnchor = name;
  this.refreshVars();
};
Win.prototype.varsMenu = function (x, y) {
  var self = this, sel = this.vsel.slice(), has = sel.length > 0, any = this.s.ds.vars.length > 0;
  this.ctxMenu(x, y, [
    ['Keep Only Selected Variables', has, function () { self.askKeepDrop('keep', sel); }],
    ['Drop Selected Variables', has, function () { self.askKeepDrop('drop', sel); }],
    null,
    ['Copy Varlist', has, function () { self.copyText(sel.join(' ')); self.toast('Copied to the clipboard.'); }, 'Ctrl+C'],
    ['Select All', any, function () { self.vsel = self.shownVars().map(function (v) { return v.name; }); self.refreshVars(); }, 'Ctrl+A'],
    null,
    ['Send Varlist to Command Window', has, function () { self.insert(sel.join(' ')); }],
    null,
    ['Font...', false]
  ]);
};
Win.prototype.askKeepDrop = function (what, names) {
  var self = this, n = names.length;
  var msg = what === 'drop' ? 'Are you sure you want to drop ' + (n === 1 ? 'this variable?' : 'these ' + n + ' variables?')
    : 'Are you sure you want to keep only ' + (n === 1 ? 'this variable?' : 'these ' + n + ' variables?');
  this.askBox(what === 'drop' ? 'Drop Variables' : 'Keep Variables', msg, function () { self.uiRun(what + ' ' + names.join(' ')); });
};

/* ------------------------------------------------------------------ the Properties window (main window and Data Editor) */
function Props(win, o) {
  var self = this; this.win = win; this.o = o || {}; this.locked = !!this.o.lockable; this.names = [];
  var pane = this.pane = el('section', 'st-pane st-props');
  var ph = el('h4', 'st-ph st-rph'); ph.appendChild(el('span', 'st-pht', 'Properties'));
  pane.appendChild(ph);
  if (this.o.lockable) {
    ph = el('div', 'st-ptool');
    var lk = this.lockB = btn('🔒', 'st-phb st-lock', 'Lock: unlock to change the variable properties');
    lk.addEventListener('click', function () { self.locked = !self.locked; self.render(self.names); });
    var pv = btn('‹', 'st-phb', 'Previous variable'), nx = btn('›', 'st-phb', 'Next variable');
    pv.addEventListener('click', function () { self.step(-1); }); nx.addEventListener('click', function () { self.step(1); });
    ph.appendChild(lk); ph.appendChild(pv); ph.appendChild(nx);
    pane.appendChild(ph);
  }
  this.body = el('div', 'st-plist'); pane.appendChild(this.body);
}
Props.prototype.step = function (d) {
  var shown = (this.o.list ? this.o.list() : this.win.s.ds.vars).map(function (v) { return v.name; });
  if (!shown.length) return;
  var i = shown.indexOf(this.names[0]), j = i < 0 ? 0 : Math.max(0, Math.min(shown.length - 1, i + d));
  if (this.o.select) this.o.select(shown[j]);
};
Props.prototype.render = function (names) {
  var self = this, win = this.win, ds = win.s.ds, b = clear(this.body);
  this.names = names = (names || []).slice();
  if (this.lockB) { this.lockB.textContent = this.locked ? '🔒' : '🔓'; this.lockB.classList.toggle('on', !this.locked); }
  var vs = names.map(function (n) { return ds.vars.filter(function (v) { return v.name === n; })[0]; }).filter(Boolean);
  var one = vs.length === 1, edit = !this.locked && one;
  function same(k) { if (!vs.length) return ''; var x = vs[0][k] || ''; return vs.every(function (v) { return (v[k] || '') === x; }) ? x : '<different values>'; }
  function sec(t) { var r = el('div', 'st-psec', '⊟ ' + t); b.appendChild(r); }
  function row(lbl, val, key) {
    var r = el('div', 'st-prow' + (vs.length || !key ? '' : ' st-off')); r.appendChild(el('span', 'st-pk', lbl));
    if (key && (edit || (key === 'fmt' && !self.locked && vs.length > 1))) {
      var inp = noAuto(el('input', 'st-pin')); inp.type = 'text'; inp.value = val; inp.setAttribute('aria-label', lbl);
      var done = function () {
        var nv = inp.value.trim(); if (nv === val) return;
        var v0 = vs[0], cmd = key === 'name' ? 'rename ' + v0.name + ' ' + nv : key === 'label' ? 'label variable ' + v0.name + ' ' + quoteStr(nv) : 'format ' + vs.map(function (v) { return v.name; }).join(' ') + ' ' + nv;
        if (key === 'name' && !nv) { inp.value = val; return; }
        val = nv;
        var ok = win.uiRun(cmd);
        if (ok && key === 'name' && self.o.renamed) self.o.renamed(v0.name, nv);
      };
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } else if (ev.key === 'Escape') { inp.value = val; inp.blur(); } });
      inp.addEventListener('change', done);
      r.appendChild(inp);
    } else r.appendChild(el('span', 'st-pv', val));
    b.appendChild(r);
  }
  sec('Variables');
  row('Name', one ? vs[0].name : vs.length ? '<' + vs.length + ' selected>' : '', 'name');
  row('Label', same('label'), 'label');
  row('Type', same('type'));
  row('Format', same('fmt'), 'fmt');
  row('Value Label', '');
  row('Notes', '');
  sec('Data');
  var size = ds.N * ds.vars.reduce(function (a, v) { return a + typeBytes(v.type); }, 0);
  row('Filename', win.s.dataName || '');
  row('Label', '');
  row('Notes', '');
  row('Variables', String(ds.vars.length));
  row('Observations', String(ds.N));
  row('Size', size >= 10240 ? (size / 1024).toFixed(2).replace(/\.?0+$/, '') + 'K' : String(size));
  row('Memory', '64M');
  row('Sorted by', (ds.sortedby || []).join(' '));
};

/* ------------------------------------------------------------------ the Data Editor */
Win.prototype.openBrowse = function () { this.openData('browse'); };
Win.prototype.openData = function (mode, varlist) {
  var self = this, ds = this.s.ds;
  if (!this.dataWin) {
    var p = this.dataWin = this.panel('', 'st-dwin', function () { self.dataWin = null; });
    this.de = { mode: mode, show: null, hidden: {}, c: 0, r: 0, sel: { t: 'cell' } };
    this.buildData(p);
  } else { this.front(this.dataWin.root); this.dataWin.root.classList.remove('st-minw'); }
  var de = this.de;
  de.mode = mode || de.mode;
  if (varlist !== undefined) {
    var names = null;
    if (varlist) { try { names = this.s.varlist(varlist).map(function (t) { return t.name; }); } catch (e) { names = null; } }
    de.show = names && names.length ? names : null;
  }
  this.fillData();
  try { this.deGrid.focus({ preventScroll: true }); } catch (e) {}
};
Win.prototype.buildData = function (p) {
  var self = this, b = p.body; b.classList.add('st-debody');
  p.root.insertBefore(this.imenu(['File', 'Edit', 'View', 'Data', 'Tools']), b);
  var tb = el('div', 'st-detool');
  this.deEditB = btn('Edit', 'st-tool st-demode', 'Edit Mode – data can be changed');
  this.deBrB = btn('Browse', 'st-tool st-demode', 'Browse Mode – len prezeranie');
  this.deEditB.addEventListener('click', function () { self.de.mode = 'edit'; self.fillData(); });
  this.deBrB.addEventListener('click', function () { self.de.mode = 'browse'; self.closeCellEd(); self.fillData(); });
  var flt = btn('Filter', 'st-tool', 'Filter Observations – not in the simulator'); flt.disabled = true;
  var vb = btn('Variables', 'st-tool on', 'Show/hide the Variables and Properties panes');
  vb.addEventListener('click', function () { self.de.noSide = !self.de.noSide; vb.classList.toggle('on', !self.de.noSide); self.fillData(); });
  tb.appendChild(this.deEditB); tb.appendChild(this.deBrB); tb.appendChild(flt); tb.appendChild(vb);
  b.appendChild(tb);
  var loc = el('div', 'st-deloc');
  var cl = this.deLoc = noAuto(el('input', 'st-delocin')); cl.type = 'text'; cl.setAttribute('aria-label', 'Cursor Location'); cl.title = 'Cursor Location – type e.g. weight 5 and Enter';
  var vbx = this.deVal = noAuto(el('input', 'st-deval')); vbx.type = 'text'; vbx.setAttribute('aria-label', 'Hodnota bunky');
  loc.appendChild(cl); loc.appendChild(vbx); b.appendChild(loc);
  cl.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return; ev.preventDefault();
    var m = /^\s*([A-Za-z_]\w*)\s*\[?\s*(\d+)\s*\]?\s*$/.exec(cl.value), vis = self.deVars();
    if (m) { var c = vis.map(function (v) { return v.name; }).indexOf(m[1]); if (c >= 0) { self.de.c = c; self.de.r = Math.max(0, +m[2] - 1); self.de.sel = { t: 'cell' }; self.fillData(true); } }
    else self.fillData(true);
  });
  vbx.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); if (self.de.mode === 'edit') { self.commitCell(self.de.c, self.de.r, vbx.value); } }
    else if (ev.key === 'Escape') { self.fillData(true); }
  });
  var main = el('div', 'st-demain');
  var g = this.deGrid = el('div', 'st-degrid'); g.tabIndex = 0; g.setAttribute('role', 'grid'); g.setAttribute('aria-label', 'Data Editor');
  var side = this.deSide = el('div', 'st-deside');
  var dv = el('section', 'st-pane st-vars st-devars');
  var dh = el('h4', 'st-ph', 'Variables'); dv.appendChild(dh);
  var dfi = this.deFilter = noAuto(el('input', 'st-rfi st-defi')); dfi.type = 'text'; dfi.placeholder = 'Filter variables here'; dfi.setAttribute('aria-label', 'Filter variables here');
  dfi.addEventListener('input', function () { self.fillDeVars(); });
  dv.appendChild(dfi);
  var dvh = el('div', 'st-vhead st-vhead3'); dvh.appendChild(el('span', 'st-vpc', '☑')); dvh.appendChild(el('span', null, 'Variable')); dvh.appendChild(el('span', null, 'Label'));
  dv.appendChild(dvh);
  this.deVarList = el('div', 'st-vlist'); dv.appendChild(this.deVarList);
  this.propsDE = new Props(this, { select: function (n) { var c = self.deVars().map(function (v) { return v.name; }).indexOf(n); if (c >= 0) { self.de.c = c; self.de.sel = { t: 'col' }; self.fillData(true); } },
    list: function () { return self.deVars(); } });
  side.appendChild(dv); side.appendChild(this.propsDE.pane);
  main.appendChild(g); main.appendChild(side); b.appendChild(main);
  this.deStatus = el('div', 'st-destatus'); b.appendChild(this.deStatus);
  g.addEventListener('keydown', function (ev) { self.deKey(ev); });
  g.addEventListener('contextmenu', function (ev) { ev.preventDefault(); self.deMenu(ev.clientX, ev.clientY); });
};
Win.prototype.deVars = function () {
  var de = this.de, ds = this.s.ds;
  return ds.vars.filter(function (v) { return !de.hidden[v.name] && (!de.show || de.show.indexOf(v.name) >= 0); });
};
Win.prototype.cellRaw = function (v, i) {
  var x = v.v[i];
  if (S.isStrType(v.type)) return x === undefined || x === null ? '' : String(x);
  return x === null || x === undefined || isNaN(x) ? '.' : String(+(+x).toPrecision(15));
};
Win.prototype.fillData = function (keepScroll) {
  if (!this.dataWin) return;
  var self = this, de = this.de, ds = this.s.ds, vis = this.deVars(), edit = de.mode === 'edit';
  this.dataWin.title.textContent = 'Data Editor (' + (edit ? 'Edit' : 'Browse') + ') - [Untitled]';
  this.deEditB.classList.toggle('on', edit); this.deBrB.classList.toggle('on', !edit);
  this.deSide.hidden = !!de.noSide;
  var nc = vis.length + (edit && !de.show ? 1 : 0), nr = ds.N + (edit && vis.length ? 1 : 0);
  de.c = Math.max(0, Math.min(de.c, Math.max(0, nc - 1))); de.r = Math.max(0, Math.min(de.r, Math.max(0, nr - 1)));
  var g = this.deGrid, sx = g.scrollLeft, sy = g.scrollTop;
  clear(g);
  var t = el('table', 'st-grid st-degridt'), thead = el('thead'), hr = el('tr');
  hr.appendChild(el('th', 'st-obs st-corner', ''));
  for (var c = 0; c < nc; c++) (function (c) {
    var v = vis[c], th = el('th', 'st-dch' + (de.sel.t === 'col' && de.c === c ? ' on' : ''), v ? v.name : '');
    th.addEventListener('click', function () { self.closeCellEd(); de.c = c; de.sel = { t: 'col' }; self.fillData(true); });
    th.addEventListener('contextmenu', function () { if (!(de.sel.t === 'col' && de.c === c)) { de.c = c; de.sel = { t: 'col' }; self.fillData(true); } });
    hr.appendChild(th);
  })(c);
  thead.appendChild(hr); t.appendChild(thead);
  var tb = el('tbody'), shown = Math.min(nr, 5000);
  for (var r = 0; r < shown; r++) (function (r) {
    var tr = el('tr'), rh = el('th', 'st-obs' + (de.sel.t === 'row' && de.r === r ? ' on' : ''), r < ds.N ? String(r + 1) : '');
    rh.addEventListener('click', function () { self.closeCellEd(); de.r = r; de.sel = { t: 'row' }; self.fillData(true); });
    rh.addEventListener('contextmenu', function () { if (!(de.sel.t === 'row' && de.r === r)) { de.r = r; de.sel = { t: 'row' }; self.fillData(true); } });
    tr.appendChild(rh);
    for (var c = 0; c < nc; c++) (function (c) {
      var v = vis[c], str = v && S.isStrType(v.type);
      var txt = v && r < ds.N ? (str ? v.v[r] : (isNaN(v.v[r]) || v.v[r] === null ? '.' : S.cellText(v, r))) : '';
      var cur = de.c === c && de.r === r, inSel = (de.sel.t === 'col' && de.c === c) || (de.sel.t === 'row' && de.r === r);
      var td = el('td', (str ? 'st-s' : 'st-n') + (cur ? ' st-cur' : '') + (inSel ? ' st-insel' : ''), txt);
      td.addEventListener('click', function () { if (self.cellEd && self.cellEd.c === c && self.cellEd.r === r) return; self.closeCellEd(); var again = de.c === c && de.r === r && de.sel.t === 'cell'; de.c = c; de.r = r; de.sel = { t: 'cell' }; self.fillData(true); if (again && edit && 'ontouchstart' in window) self.openCellEd(c, r); });
      td.addEventListener('dblclick', function () { if (edit) self.openCellEd(c, r); });
      tr.appendChild(td);
    })(c);
    tb.appendChild(tr);
  })(r);
  t.appendChild(tb); g.appendChild(t);
  if (!ds.vars.length && !edit) g.appendChild(el('p', 'st-empty', '(no data in memory)'));
  if (keepScroll) { g.scrollLeft = sx; g.scrollTop = sy; }
  var cv = vis[de.c], curName = cv ? cv.name : 'var' + (ds.vars.length + 1);
  this.deLoc.value = curName + '[' + (de.r + 1) + ']';
  this.deVal.value = cv && de.r < ds.N ? this.cellRaw(cv, de.r) : '';
  this.deVal.readOnly = !edit; this.deVal.title = edit ? 'A new value and Enter change the cell' : 'Browse Mode – values cannot be changed';
  var cell = t.querySelector('td.st-cur');
  if (cell && !keepScroll) { try { cell.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
  else if (cell) { var gr = g.getBoundingClientRect(), cr = cell.getBoundingClientRect(); if (cr.bottom > gr.bottom || cr.top < gr.top + 20 || cr.right > gr.right || cr.left < gr.left + 30) { try { cell.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e2) {} } }
  this.fillDeVars();
  this.propsDE.locked = false;
  this.propsDE.render(cv ? [cv.name] : []);
  var st = clear(this.deStatus);
  [['Ready'], ['Vars: ' + ds.vars.length + '  Order: Dataset'], ['Obs: ' + ds.N], ['Filter: Off'], ['Mode: ' + (edit ? 'Edit' : 'Browse')]].forEach(function (x, i) { st.appendChild(el('span', i ? 'st-dst' : 'st-dst st-dready', x[0])); });
};
Win.prototype.fillDeVars = function () {
  var self = this, de = this.de, l = clear(this.deVarList), f = this.deFilter.value.trim().toLowerCase();
  this.s.ds.vars.forEach(function (v) {
    if (f && v.name.toLowerCase().indexOf(f) < 0 && (v.label || '').toLowerCase().indexOf(f) < 0) return;
    var vis = !de.hidden[v.name] && (!de.show || de.show.indexOf(v.name) >= 0);
    var r = el('div', 'st-vrow st-devrow'), cb = el('input'); cb.type = 'checkbox'; cb.checked = vis; cb.setAttribute('aria-label', 'Show ' + v.name);
    cb.addEventListener('change', function () {
      if (de.show && cb.checked) de.show.push(v.name);
      de.hidden[v.name] = !cb.checked; self.fillData(true);
    });
    var cvv = self.deVars()[de.c]; if (cvv && cvv.name === v.name) r.classList.add('on');
    r.appendChild(cb); r.appendChild(el('span', 'st-vn', v.name)); r.appendChild(el('span', 'st-vl', v.label || ''));
    r.addEventListener('click', function (ev) { if (ev.target === cb) return; var c = self.deVars().map(function (x) { return x.name; }).indexOf(v.name); if (c >= 0) { de.c = c; de.sel = { t: 'col' }; self.fillData(true); } });
    l.appendChild(r);
  });
};
Win.prototype.deKey = function (ev) {
  var de = this.de, edit = de.mode === 'edit', k = ev.key;
  if (this.cellEd) return;
  var mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
  if (k === 'Tab') mv = ev.shiftKey ? [-1, 0] : [1, 0];
  if (k === 'Enter') mv = ev.shiftKey ? [0, -1] : [0, 1];
  if (mv) { ev.preventDefault(); de.c = Math.max(0, de.c + mv[0]); de.r = Math.max(0, de.r + mv[1]); de.sel = { t: 'cell' }; this.fillData(true); return; }
  if (k === 'F2' && edit) { ev.preventDefault(); this.openCellEd(de.c, de.r); return; }
  if (k.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
    if (!edit) { this.toast('The Data Editor is in Browse mode – change data in Edit mode.'); return; }
    ev.preventDefault(); this.openCellEd(de.c, de.r, k);
  }
};
Win.prototype.openCellEd = function (c, r, first) {
  var self = this, de = this.de;
  if (de.mode !== 'edit') return;
  this.closeCellEd();
  var td = this.deGrid.querySelectorAll('tbody tr')[r]; td = td && td.children[c + 1];
  if (!td) return;
  var vis = this.deVars(), v = vis[c], inp = noAuto(el('input', 'st-celled')); inp.type = 'text';
  inp.value = first !== undefined ? first : v && r < this.s.ds.N ? this.cellRaw(v, r) : '';
  td.textContent = ''; td.appendChild(inp);
  this.cellEd = { c: c, r: r, inp: inp };
  try { inp.focus(); var n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
  inp.addEventListener('keydown', function (ev) {
    var mv = null;
    if (ev.key === 'Enter') mv = ev.shiftKey ? [0, -1] : [0, 1];
    else if (ev.key === 'Tab') mv = ev.shiftKey ? [-1, 0] : [1, 0];
    else if ((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && first !== undefined) mv = ev.key === 'ArrowUp' ? [0, -1] : [0, 1];
    else if (ev.key === 'Escape') { ev.preventDefault(); self.cellEd = null; self.fillData(true); try { self.deGrid.focus({ preventScroll: true }); } catch (e) {} return; }
    if (!mv) return;
    ev.preventDefault();
    var val = inp.value; self.cellEd = null;
    self.commitCell(c, r, val, mv);
  });
  inp.addEventListener('blur', function () { if (self.cellEd && self.cellEd.inp === inp) { self.cellEd = null; self.fillData(true); } });
};
Win.prototype.closeCellEd = function () { if (this.cellEd) { this.cellEd = null; } };
/* a typed value → the command Stata's Data Editor issues */
Win.prototype.commitCell = function (c, r, text, mv) {
  var de = this.de, ds = this.s.ds, vis = this.deVars(), v = vis[c], t = String(text);
  var after = function (self) { if (mv) { de.c = Math.max(0, c + mv[0]); de.r = Math.max(0, r + mv[1]); } de.sel = { t: 'cell' }; self.fillData(true); try { self.deGrid.focus({ preventScroll: true }); } catch (e) {} };
  if (de.mode !== 'edit') return after(this);
  var isNum = NUMRE.test(t) || /^\s*\.[a-z]?\s*$/.test(t);
  if (v && r < ds.N && this.cellRaw(v, r) === (S.isStrType(v.type) ? t : t.trim())) return after(this);
  if (!t.trim() && !(v && S.isStrType(v.type))) return after(this);
  var cmds = [];
  if (r >= ds.N) cmds.push('set obs ' + (r + 1));
  if (!v) {
    if (c > vis.length || de.show) return after(this);
    var k = ds.vars.length + 1, has = function (n) { return ds.vars.some(function (x) { return x.name === n; }); };
    while (has('var' + k)) k++;
    cmds.push('generate var' + k + ' = ' + (isNum ? t.trim() : quoteStr(t)) + ' in ' + (r + 1));
  } else if (S.isStrType(v.type)) cmds.push('replace ' + v.name + ' = ' + quoteStr(t) + ' in ' + (r + 1));
  else {
    if (!isNum) { this.toast('Text cannot be written into the numeric variable ' + v.name + ' (the Data Editor does not turn a numeric variable into a string).'); return after(this); }
    cmds.push('replace ' + v.name + ' = ' + t.trim() + ' in ' + (r + 1));
  }
  this.uiRun(cmds);
  after(this);
};
Win.prototype.deMenu = function (x, y) {
  var self = this, de = this.de, vis = this.deVars(), v = vis[de.c], edit = de.mode === 'edit', ds = this.s.ds;
  var col = de.sel.t === 'col' && v, row = de.sel.t === 'row' && de.r < ds.N;
  this.ctxMenu(x, y, [
    ['Copy', !!v, function () { self.copyText(col ? v.v.map(function (_, i) { return self.cellRaw(v, i); }).join('\n') : v && de.r < ds.N ? self.cellRaw(v, de.r) : ''); self.toast('Copied to the clipboard.'); }],
    ['Paste', false], ['Paste Special...', false], ['Select All', false],
    null, { head: 'Data' },
    ['Add Variable at End of Dataset...', ds.vars.length > 0, function () { self.openDialog('generate'); }],
    ['Replace Contents of Variable...', !!v, function () { self.openDialog('replace', null, { 'var': v.name }); }],
    ['Sort Data...', !!v, function () { self.openDialog('sort', null, { vars: v.name }); }],
    ['Keep Only Selected Data', edit && (col || row), function () { self.uiRun(col ? 'keep ' + v.name : 'keep in ' + (de.r + 1)); }],
    ['Drop Selected Data', edit && (col || row), function () {
      self.askBox(col ? 'Drop Variables' : 'Drop Observations', col ? 'Are you sure you want to drop this variable?' : 'Are you sure you want to drop this observation?',
        function () { self.uiRun(col ? 'drop ' + v.name : 'drop in ' + (de.r + 1)); });
    }],
    null,
    ['Hide Selected Variables', !!v, function () { de.hidden[v.name] = true; self.fillData(true); }],
    ['Show Only Selected Variables', !!v, function () { de.show = [v.name]; de.hidden = {}; de.c = 0; self.fillData(true); }],
    ['Show Entire Dataset', true, function () { de.show = null; de.hidden = {}; self.fillData(true); }],
    null,
    ['Preferences...', false], ['Font...', false]
  ]);
};

/* ------------------------------------------------------------------ the Variables Manager */
Win.prototype.openVM = function () {
  var self = this;
  if (!this.vmWin) {
    var p = this.vmWin = this.panel('Variables Manager', 'st-dwin st-vmwin', function () { self.vmWin = null; });
    var b = p.body; b.classList.add('st-debody');
    var main = el('div', 'st-demain st-vmmain');
    var left = el('div', 'st-vmleft');
    var fi = this.vmFilter = noAuto(el('input', 'st-rfi st-vmfi')); fi.type = 'text'; fi.placeholder = 'Enter filter text here'; fi.setAttribute('aria-label', 'Enter filter text here');
    fi.addEventListener('input', function () { self.fillVM(); });
    left.appendChild(fi);
    left.appendChild(el('div', 'st-vmgroup', 'Drag a column header here to group by that column.'));
    this.vmList = el('div', 'st-vmlist'); left.appendChild(this.vmList);
    this.vmList.addEventListener('contextmenu', function (ev) { ev.preventDefault(); self.vmMenu(ev.clientX, ev.clientY); });
    var right = this.vmProps = el('section', 'st-pane st-vmprops');
    main.appendChild(left); main.appendChild(right); b.appendChild(main);
    this.vmStatus = el('div', 'st-destatus'); b.appendChild(this.vmStatus);
    this.vmSel = []; this.vmSort = { col: null, dir: 0 };
  } else { this.front(this.vmWin.root); this.vmWin.root.classList.remove('st-minw'); }
  this.fillVM();
};
Win.prototype.vmShown = function () {
  var f = this.vmFilter.value.trim().toLowerCase(), st = this.vmSort, list = this.s.ds.vars.filter(function (v) {
    return !f || [v.name, v.label, v.type, v.fmt].some(function (x) { return String(x || '').toLowerCase().indexOf(f) >= 0; });
  });
  if (st.col) list = list.slice().sort(function (a, b) { var x = String(a[st.col] || '').toLowerCase(), y = String(b[st.col] || '').toLowerCase(); return x < y ? -st.dir : x > y ? st.dir : 0; });
  return list;
};
Win.prototype.fillVM = function () {
  if (!this.vmWin) return;
  var self = this, ds = this.s.ds, names = ds.vars.map(function (v) { return v.name; });
  this.vmSel = this.vmSel.filter(function (n) { return names.indexOf(n) >= 0; });
  var shown = this.vmShown(), t = el('table', 'st-grid st-vmt'), hr = el('tr');
  [['#', null], ['Variable', 'name'], ['Label', 'label'], ['Type', 'type'], ['Format', 'fmt'], ['Value Label', null], ['Notes', null]].forEach(function (h) {
    var th = el('th', null, h[0]);
    th.addEventListener('click', function () { var st = self.vmSort; if (!h[1]) { st.col = null; st.dir = 0; } else if (st.col !== h[1]) { st.col = h[1]; st.dir = 1; } else st.dir = -st.dir; self.fillVM(); });
    hr.appendChild(th);
  });
  var th0 = el('thead'); th0.appendChild(hr); t.appendChild(th0);
  var tb = el('tbody');
  shown.forEach(function (v) {
    var tr = el('tr', self.vmSel.indexOf(v.name) >= 0 ? 'on' : null);
    [String(ds.vars.indexOf(v) + 1), v.name, v.label || '', v.type, v.fmt, '', ''].forEach(function (x, i) { tr.appendChild(el('td', i ? null : 'st-obs', x)); });
    tr.addEventListener('click', function (ev) {
      if (ev.ctrlKey || ev.metaKey) { var i = self.vmSel.indexOf(v.name); if (i >= 0) self.vmSel.splice(i, 1); else self.vmSel.push(v.name); }
      else if (ev.shiftKey && self.vmSel.length) { var ns = shown.map(function (x) { return x.name; }), a = ns.indexOf(self.vmSel[self.vmSel.length - 1]), b = ns.indexOf(v.name); self.vmSel = ns.slice(Math.min(a, b), Math.max(a, b) + 1); }
      else self.vmSel = [v.name];
      self.vmEdit = null; self.fillVM();
    });
    tr.addEventListener('contextmenu', function () { if (self.vmSel.indexOf(v.name) < 0) { self.vmSel = [v.name]; self.fillVM(); } });
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  var l = clear(this.vmList); l.appendChild(t);
  if (!ds.vars.length) l.appendChild(el('p', 'st-empty', 'There are no items to show.'));
  this.fillVMProps();
  var st = clear(this.vmStatus); st.appendChild(el('span', 'st-dst st-dready', 'Ready')); st.appendChild(el('span', 'st-dst', 'Vars: ' + ds.vars.length));
};
Win.prototype.fillVMProps = function () {
  var self = this, ds = this.s.ds, p = clear(this.vmProps), sel = this.vmSel;
  var vs = sel.map(function (n) { return ds.vars.filter(function (v) { return v.name === n; })[0]; }).filter(Boolean), one = vs.length === 1;
  p.appendChild(el('h4', 'st-ph', 'Variable Properties'));
  var form = el('div', 'st-vmform'), f = this.vmEdit || {};
  function same(k) { if (!vs.length) return ''; var x = vs[0][k] || ''; return vs.every(function (v) { return (v[k] || '') === x; }) ? x : ''; }
  function field(lbl, key, val, on, extra) {
    var r = el('div', 'st-f'), id = 'stvm' + (++uid);
    var L = el('label', 'st-fl', lbl); L.htmlFor = id; r.appendChild(L);
    var line = el('div', 'st-fline'), inp = noAuto(el('input', 'st-fi')); inp.type = 'text'; inp.id = id;
    inp.value = f[key] !== undefined ? f[key] : val; inp.disabled = !on;
    inp.addEventListener('input', function () { (self.vmEdit = self.vmEdit || {})[key] = inp.value; });
    line.appendChild(inp);
    if (extra) { var bx = btn(extra, 'st-create'); bx.disabled = true; bx.title = 'Not in the simulator.'; line.appendChild(bx); }
    r.appendChild(line); form.appendChild(r);
  }
  field('Name', 'name', one ? vs[0].name : '', one);
  field('Label', 'label', same('label'), one);
  field('Type', 'type', same('type'), false);
  field('Format', 'fmt', same('fmt'), vs.length > 0, 'Create...');
  field('Value Label', 'vl', '', false, 'Manage...');
  field('Notes', 'notes', vs.length ? 'No notes' : '', false, 'Manage...');
  var nav = el('div', 'st-vmbtns'), pv = btn('<'), nx = btn('>'), rs = btn('Reset'), ap = btn('Apply', 'st-dok');
  var shown = function () { return self.vmShown().map(function (v) { return v.name; }); };
  pv.addEventListener('click', function () { var s = shown(), i = s.indexOf(sel[0]); if (i > 0) { self.vmSel = [s[i - 1]]; self.vmEdit = null; self.fillVM(); } });
  nx.addEventListener('click', function () { var s = shown(), i = s.indexOf(sel[0]); if (i >= 0 && i < s.length - 1) { self.vmSel = [s[i + 1]]; self.vmEdit = null; self.fillVM(); } });
  rs.addEventListener('click', function () { self.vmEdit = null; self.fillVMProps(); });
  ap.addEventListener('click', function () {
    var e = self.vmEdit || {}, cmds = [], v0 = vs[0];
    if (!vs.length) return;
    var name = one ? v0.name : null;
    if (one && e.name !== undefined && e.name.trim() && e.name.trim() !== v0.name) { cmds.push('rename ' + v0.name + ' ' + e.name.trim()); name = e.name.trim(); }
    if (one && e.label !== undefined && e.label !== (v0.label || '')) cmds.push('label variable ' + name + ' ' + quoteStr(e.label));
    if (e.fmt !== undefined && e.fmt.trim() && e.fmt.trim() !== same('fmt')) cmds.push('format ' + (one ? name : vs.map(function (v) { return v.name; }).join(' ')) + ' ' + e.fmt.trim());
    self.vmEdit = null;
    if (cmds.length) { self.uiRun(cmds); if (one) self.vmSel = [name]; }
    self.fillVM();
  });
  pv.disabled = nx.disabled = !one; ap.disabled = rs.disabled = !vs.length;
  nav.appendChild(pv); nav.appendChild(nx); nav.appendChild(el('span', 'st-sp')); nav.appendChild(rs); nav.appendChild(ap);
  form.appendChild(nav); p.appendChild(form);
};
Win.prototype.vmMenu = function (x, y) {
  var self = this, sel = this.vmSel.slice(), has = sel.length > 0;
  this.ctxMenu(x, y, [
    ['Edit Variable Properties', has, function () { var i = self.vmProps.querySelector('input:not([disabled])'); if (i) i.focus(); }],
    null,
    ['Keep Only Selected Variables', has, function () { self.askKeepDrop('keep', sel); }],
    ['Drop Selected Variables', has, function () { self.askKeepDrop('drop', sel); }],
    null,
    ['Manage Notes for Selected Variable...', false], ['Manage Notes for Dataset...', false],
    null,
    ['Copy Varlist', has, function () { self.copyText(sel.join(' ')); self.toast('Copied to the clipboard.'); }],
    ['Select All', true, function () { self.vmSel = self.vmShown().map(function (v) { return v.name; }); self.fillVM(); }],
    ['Send Varlist to Command Window', has, function () { self.insert(sel.join(' ')); }]
  ]);
};
/* ---- src/ui-tasks.js ---- */
/* ------------------------------------------------------------------ task panel in full screen (1.5.0)
   In full screen the exercise's own parts (step chips,
   the task with Check / Hint / Solution / Continue from here / Reset, the Interpretation) are MOVED into a
   panel inside the Stata window and moved back when full screen ends, so nothing is built twice and every state stays.
   - a round button (FAB) with a progress ring, the open step and a dot for a new message; drag it anywhere (tap = open
     or close), its place is remembered; F2 opens and closes the panel, Esc closes it;
   - wide window: a floating card (move by its header, size by its edges and corners) or pinned as a column on the
     right ("Pin to the right"), where the Stata windows make room for it and nothing is covered;
   - narrow window (phone, iPad in portrait): a sheet under the toolbar over Results, its height set by the bar under it;
     the Command line stays free. */
function TaskDock(ex) {
  this.ex = ex; this.win = ex.win; this.w = ex.win.w;
  this.open = false; this.built = false;
  this.g = store.get('tdock') || {};          /* {x, y, w, h} floating card, {sw} side width, {nh} narrow height, mode */
  this.f = store.get('tfab') || null;          /* {fx, fy} centre of the button as a share of the window */
}
var TD_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 3h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2V4a1 1 0 0 1 1-1Zm0 2v1h6V5H9Z" fill="currentColor" opacity=".95"/><path d="m8.2 13.2 2.4 2.4 5.2-5.2" fill="none" stroke="var(--st-acc)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var TD_X = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
var TD_SIDE = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9.5" y="3" width="4.5" height="10" fill="currentColor"/></svg>';
var TD_FLOAT = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="7" y="5" width="6" height="6" rx="1" fill="currentColor"/></svg>';
TaskDock.prototype.build = function () {
  if (this.built) return;
  this.built = true;
  var self = this, w = this.w;
  /* the round button */
  var fab = this.fab = btn('', 'st-fab', 'Tasks, solutions and interpretation (F2) – drag to move');
  fab.setAttribute('aria-label', 'Tasks'); fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = '<svg class="st-fring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="25" class="st-fr0"/><circle cx="28" cy="28" r="25" class="st-fr1"/></svg>' +
    '<span class="st-fico st-fico-o">' + TD_ICON + '</span><span class="st-fico st-fico-x">' + TD_X + '</span>' +
    '<span class="st-fstep" aria-hidden="true"></span><span class="st-fdot" aria-hidden="true"></span>';
  this.fStep = fab.querySelector('.st-fstep'); this.fRing = fab.querySelector('.st-fr1');
  this.dragFab();
  /* the panel */
  var p = this.pan = el('section', 'st-tdock'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Tasks');
  var h = this.head = el('div', 'st-tdh');
  h.appendChild(el('span', 'st-tdgrip')).setAttribute('aria-hidden', 'true');
  var tt = el('div', 'st-tdtt');
  this.tStep = tt.appendChild(el('span', 'st-tdstep'));
  this.tEx = tt.appendChild(el('span', 'st-tdex', this.ex.ex.title));
  h.appendChild(tt);
  this.tProg = h.appendChild(el('span', 'st-tdprog'));
  var bPrev = this.bPrev = btn('‹', 'st-tdb', 'Previous task'), bNext = this.bNext = btn('›', 'st-tdb', 'Next task');
  var bMode = this.bMode = btn('', 'st-tdb st-tdmode');
  var bX = btn('', 'st-tdb st-tdx', 'Hide (F2 or Esc)'); bX.innerHTML = TD_X; bX.setAttribute('aria-label', 'Hide the task panel');
  [bPrev, bNext, bMode, bX].forEach(function (b) { h.appendChild(b); });
  bPrev.addEventListener('click', function () { if (self.ex.cur > 0) self.ex.show(self.ex.cur - 1); });
  bNext.addEventListener('click', function () { if (self.ex.cur < self.ex.ex.steps.length - 1) self.ex.show(self.ex.cur + 1); });
  bMode.addEventListener('click', function () { self.setMode(self.mode() === 'side' ? 'float' : 'side'); });
  bX.addEventListener('click', function () { self.toggle(false); try { self.fab.focus({ preventScroll: true }); } catch (e) {} });
  p.appendChild(h);
  this.body = p.appendChild(el('div', 'st-tdbody'));
  ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (d) {
    var g = el('div', 'st-tdrz st-tdrz-' + d); g.dataset.d = d; p.appendChild(g); self.resizer(g, d);
  });
  var nb = this.nbar = el('div', 'st-tdnbar'); nb.title = 'Drag to change the panel height';
  nb.setAttribute('role', 'separator'); nb.setAttribute('aria-label', 'Task panel height'); p.appendChild(nb); this.resizer(nb, 's');
  this.dragHead();
  /* the window: F2 opens and closes; a size change keeps the button and the panel inside */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'F2' && !ev.ctrlKey && !ev.altKey && !ev.metaKey && w.classList.contains('st-full') && w.classList.contains('st-hastd')) { ev.preventDefault(); self.toggle(); }
  });
  this.onResize = function () { if (w.classList.contains('st-full')) self.layout(); };
  window.addEventListener('resize', this.onResize);
};
/* -------- full screen on / off: move the exercise's parts in and out */
TaskDock.prototype.full = function (on) {
  var E = this.ex;
  if (on) {
    this.build();
    this.w.appendChild(this.pan); this.w.appendChild(this.fab);
    this.body.appendChild(E.nav); this.body.appendChild(E.stepEl); this.body.appendChild(E.intEl);
    this.w.classList.add('st-hastd');
    this.update();
    var was = store.get('tdock-open');
    this.toggle(was === null || was === undefined ? true : !!was, true);
    if (!store.get('tdock-seen')) { store.set('tdock-seen', 1); this.fab.classList.add('st-fpulse'); var f = this.fab; setTimeout(function () { f.classList.remove('st-fpulse'); }, 4200); }
  } else if (this.built) {
    var wh = E.win.host;
    E.sim.insertBefore(E.nav, wh); E.sim.insertBefore(E.stepEl, wh);
    if (wh.nextSibling !== E.intEl) E.sim.insertBefore(E.intEl, wh.nextSibling);
    if (this.pan.parentNode) this.pan.parentNode.removeChild(this.pan);
    if (this.fab.parentNode) this.fab.parentNode.removeChild(this.fab);
    this.w.classList.remove('st-hastd', 'st-tdside', 'st-tdopen');
    this.w.style.removeProperty('--st-tdw');
    this.win.sideW = 0; this.open = false;
  }
};
TaskDock.prototype.narrow = function () { return (this.w.clientWidth || 800) < 760; };
/* side is offered when the Stata part keeps its wide layout (760 px) beside the column */
TaskDock.prototype.sideFits = function () { return (this.w.clientWidth || 800) - this.sideW() >= 760; };
TaskDock.prototype.sideW = function () { var W = this.w.clientWidth || 800; return Math.round(Math.max(300, Math.min(this.g.sw || 400, W * 0.5))); };
TaskDock.prototype.mode = function () { return this.narrow() ? 'narrow' : (this.g.mode === 'side' && this.sideFits() ? 'side' : 'float'); };
TaskDock.prototype.setMode = function (m) { this.g.mode = m; this.save(); this.layout(); };
TaskDock.prototype.save = function () { store.set('tdock', this.g); };
TaskDock.prototype.toggle = function (on, quiet) {
  on = on === undefined ? !this.open : !!on;
  this.open = on;
  this.pan.hidden = !on;
  this.w.classList.toggle('st-tdopen', on);
  this.fab.setAttribute('aria-expanded', on ? 'true' : 'false');
  this.fab.title = on ? 'Hide the tasks (F2) – drag to move' : 'Tasks, solutions and interpretation (F2) – drag to move';
  if (on) this.fab.classList.remove('st-fnew');
  if (!quiet) store.set('tdock-open', on);
  this.layout();
};
/* the top of the area the panel may use: under the menu bar and the toolbar */
TaskDock.prototype.top = function () {
  var tl = this.w.querySelector('.st-toolbar'); return tl ? tl.offsetTop + tl.offsetHeight : 60;
};
TaskDock.prototype.layout = function () {
  if (!this.built || !this.w.classList.contains('st-full')) return;
  var p = this.pan, W = this.w.clientWidth, H = this.w.clientHeight, top = this.top(), sb = 24, m = this.mode();
  p.classList.toggle('st-tdm-float', m === 'float'); p.classList.toggle('st-tdm-side', m === 'side'); p.classList.toggle('st-tdm-narrow', m === 'narrow');
  var side = this.open && m === 'side';
  this.w.classList.toggle('st-tdside', side);
  this.win.sideW = side ? this.sideW() : 0;
  if (side) this.w.style.setProperty('--st-tdw', this.sideW() + 'px'); else this.w.style.removeProperty('--st-tdw');
  this.bMode.hidden = m === 'narrow';
  this.bMode.disabled = m === 'float' && !this.sideFits();
  this.bMode.innerHTML = m === 'side' ? TD_FLOAT : TD_SIDE;
  this.bMode.title = m === 'side' ? 'Floating window' : (this.bMode.disabled ? 'Pin to the right (the window is too narrow)' : 'Pin to the right – the windows move aside and nothing is covered');
  this.bMode.setAttribute('aria-label', m === 'side' ? 'Floating window' : 'Pin to the right');
  p.style.left = p.style.top = p.style.width = p.style.height = p.style.right = p.style.bottom = '';
  if (m === 'float') {
    var g = this.g, pw = Math.round(Math.max(300, Math.min(g.w || Math.min(420, W * 0.38), W - 16)));
    var ph = Math.round(Math.max(200, Math.min(g.h || (H - top - sb - 24) * 0.82, H - top - sb - 8)));
    var x = g.x === undefined ? W - pw - 14 : g.x, y = g.y === undefined ? top + 10 : g.y;
    x = Math.max(4, Math.min(W - pw - 4, x)); y = Math.max(top, Math.min(H - ph - 4, y));
    p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.width = pw + 'px'; p.style.height = ph + 'px';
  } else if (m === 'side') {
    p.style.top = '0px'; p.style.right = '0px'; p.style.bottom = '0px'; p.style.width = this.sideW() + 'px';
  } else {
    var nh = Math.round(Math.max(120, Math.min(this.g.nh || (H - top) * 0.46, H - top - 110)));
    p.style.left = '0px'; p.style.right = '0px'; p.style.top = top + 'px'; p.style.height = nh + 'px';
  }
  this.placeFab();
  var self = this; if (this.win.fit) { this.win.fit(); }
  setTimeout(function () { if (self.win.res) self.win.res.scrollTop = self.win.res.scrollHeight; }, 0);
};
/* -------- the round button: tap opens or closes, a drag moves it (remembered as a share of the window) */
TaskDock.prototype.placeFab = function () {
  var b = this.fab, W = this.w.clientWidth, H = this.w.clientHeight, s = b.offsetWidth || 56, top = this.top();
  var f = this.f || (this.narrow() ? { fx: 1 - (s / 2 + 12) / W, fy: 0.42 } : { fx: 1 - (s / 2 + 18) / W, fy: 1 - (s / 2 + 40) / H });
  var cx = Math.max(s / 2 + 4, Math.min(W - s / 2 - 4, f.fx * W)), cy = Math.max(top + s / 2 + 4, Math.min(H - s / 2 - 4, f.fy * H));
  b.style.left = Math.round(cx - s / 2) + 'px'; b.style.top = Math.round(cy - s / 2) + 'px';
};
TaskDock.prototype.dragFab = function () {
  var self = this, b = this.fab;
  b.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0) return;
    var x0 = ev.clientX, y0 = ev.clientY, r = b.getBoundingClientRect(), wr = self.w.getBoundingClientRect(), moved = false, id = ev.pointerId;
    var ox = x0 - r.left, oy = y0 - r.top;
    try { b.setPointerCapture(id); } catch (e) {}
    function mv(e) {
      if (!moved && Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) < 7) return;
      if (!moved) { moved = true; b.classList.add('st-fdrag'); }
      var s = b.offsetWidth, top = self.top();
      var x = Math.max(4, Math.min(wr.width - s - 4, e.clientX - wr.left - ox)), y = Math.max(top + 4, Math.min(wr.height - s - 4, e.clientY - wr.top - oy));
      b.style.left = x + 'px'; b.style.top = y + 'px';
    }
    function up() {
      b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
      if (moved) {
        b.classList.remove('st-fdrag'); b.dataset.moved = '1';
        var s = b.offsetWidth; self.f = { fx: (b.offsetLeft + s / 2) / self.w.clientWidth, fy: (b.offsetTop + s / 2) / self.w.clientHeight }; store.set('tfab', self.f);
        setTimeout(function () { delete b.dataset.moved; }, 0);
      }
    }
    b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
  b.addEventListener('click', function (ev) { ev.stopPropagation(); if (b.dataset.moved) return; self.toggle(); });
  b.addEventListener('dblclick', function (ev) { ev.preventDefault(); });
};
/* -------- moving the floating card by its header, sizes by its edges */
TaskDock.prototype.dragHead = function () {
  var self = this, h = this.head;
  h.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 || ev.target.closest('button') || self.mode() !== 'float') return;
    ev.preventDefault();
    var p = self.pan, x0 = ev.clientX, y0 = ev.clientY, l0 = p.offsetLeft, t0 = p.offsetTop, id = ev.pointerId;
    try { h.setPointerCapture(id); } catch (e) {}
    p.classList.add('st-tdmove');
    function mv(e) {
      var W = self.w.clientWidth, H = self.w.clientHeight, top = self.top();
      var x = Math.max(4 - p.offsetWidth + 80, Math.min(W - 80, l0 + e.clientX - x0)), y = Math.max(top, Math.min(H - 40, t0 + e.clientY - y0));
      p.style.left = x + 'px'; p.style.top = y + 'px';
    }
    function up() {
      h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
      p.classList.remove('st-tdmove');
      self.g.x = p.offsetLeft; self.g.y = p.offsetTop; self.save(); self.layout();
    }
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  h.addEventListener('dblclick', function (ev) {
    if (ev.target.closest('button') || self.narrow()) return;
    self.setMode(self.mode() === 'side' ? 'float' : (self.sideFits() ? 'side' : 'float'));
  });
};
TaskDock.prototype.resizer = function (g, d) {
  var self = this;
  g.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0) return;
    var m = self.mode();
    if (m === 'side' && d !== 'w') return;
    if (m === 'narrow' && g !== self.nbar) return;
    ev.preventDefault(); ev.stopPropagation();
    var p = self.pan, x0 = ev.clientX, y0 = ev.clientY, L = p.offsetLeft, T = p.offsetTop, Wd = p.offsetWidth, Ht = p.offsetHeight, id = ev.pointerId;
    try { g.setPointerCapture(id); } catch (e) {}
    p.classList.add('st-tdmove');
    function mv(e) {
      var dx = e.clientX - x0, dy = e.clientY - y0, W = self.w.clientWidth, H = self.w.clientHeight, top = self.top();
      if (m === 'side') { var sw = Math.max(300, Math.min(W * 0.5, Wd - dx)); p.style.width = sw + 'px'; self.g.sw = Math.round(sw); return; }
      if (m === 'narrow') { var nh = Math.max(120, Math.min(H - top - 110, Ht + dy)); p.style.height = nh + 'px'; self.g.nh = Math.round(nh); return; }
      var l = L, t = T, wd = Wd, ht = Ht;
      if (d.indexOf('e') >= 0) wd = Wd + dx;
      if (d.indexOf('s') >= 0) ht = Ht + dy;
      if (d.indexOf('w') >= 0) { wd = Wd - dx; l = L + dx; }
      if (d.indexOf('n') >= 0) { ht = Ht - dy; t = T + dy; }
      if (wd < 300) { if (d.indexOf('w') >= 0) l -= 300 - wd; wd = 300; }
      if (ht < 200) { if (d.indexOf('n') >= 0) t -= 200 - ht; ht = 200; }
      if (t < top) { ht -= top - t; t = top; }
      wd = Math.min(wd, W - 8); ht = Math.min(ht, H - top - 4);
      p.style.left = l + 'px'; p.style.top = t + 'px'; p.style.width = wd + 'px'; p.style.height = ht + 'px';
    }
    function up() {
      g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      p.classList.remove('st-tdmove');
      if (m === 'float') { self.g.x = p.offsetLeft; self.g.y = p.offsetTop; self.g.w = p.offsetWidth; self.g.h = p.offsetHeight; }
      self.save(); self.layout();
    }
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  g.addEventListener('dblclick', function () {
    var m = self.mode();
    if (m === 'side') delete self.g.sw; else if (m === 'narrow') delete self.g.nh; else { delete self.g.w; delete self.g.h; }
    self.save(); self.layout();
  });
};
/* -------- the header and the button follow the exercise */
TaskDock.prototype.update = function (reset) {
  if (!this.built) return;
  var E = this.ex, steps = E.ex.steps, s = steps[E.cur], n = steps.length;
  var d = steps.filter(function (x) { return E.st.done[x.id]; }).length;
  this.tStep.textContent = 'Task ' + s.id + (E.st.done[s.id] ? ' ✓' : '');
  this.tProg.textContent = d + '/' + n;
  this.tProg.title = 'Tasks done: ' + d + ' of ' + n;
  this.bPrev.disabled = E.cur === 0; this.bNext.disabled = E.cur === n - 1;
  this.fStep.textContent = s.id;
  var C = 2 * Math.PI * 25; this.fRing.style.strokeDasharray = (C * d / n).toFixed(1) + ' ' + C.toFixed(1);
  this.fab.classList.toggle('st-fall', d === n);
  this.fab.setAttribute('aria-label', 'Tasks – task ' + s.id + ', done ' + d + ' of ' + n);
  if (reset && this.body) this.body.scrollTop = 0;
};
/* a message the student should see (an explanation of an error) while the panel is closed: a dot on the button */
TaskDock.prototype.ping = function () {
  if (!this.built || this.open || !this.w.classList.contains('st-full')) return;
  this.fab.classList.add('st-fnew');
};
/* Esc: the open panel closes first, then (in Win) full screen ends */
TaskDock.prototype.esc = function () {
  if (this.built && this.open && this.w.classList.contains('st-full')) { this.toggle(false); return true; }
  return false;
};
/* ---- src/ui-mount.js ---- */
/* STSIM: mount every exercise and free Stata window once all parts are loaded */
if (window.addEventListener) window.addEventListener('hashchange', goHash);
S.ui = { Win: Win, Ex: Ex, mountAll: mountAll, waysHtml: waysHtml };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll); else mountAll();
})();
