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
