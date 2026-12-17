/* STSIM tests:  node test/test.js [--logs DIR] [--verbose]
   1. Statistics on the demo data against independent values (numpy/scipy, test/expected.json made by tools/expected.py).
   2. Axis scaling (_natscale) against values read from Stata 13, echo wrapping.
   3. The demo exercise validates and its model solution passes; every graph renders.
   4. Optional, --logs DIR: replay your own Stata 13 logs. Put the workbooks the do-files import into stsim-data.js
      (build/make_data.py), run the do-files in Stata 13 with `log using name.log, text replace`, and pass the folder:
      every command's output must match the log character for character. */
'use strict';
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..');
require('../build/make_engine.js');
var S = require('../stsim-engine.js');
var args = process.argv.slice(2);
var verbose = args.indexOf('--verbose') >= 0;
var fails = [], n = 0;
function ok(cond, msg) { n++; if (!cond) fails.push(msg); else if (verbose) console.log('ok  ' + msg); }

/* ---------- 1. statistics vs numpy/scipy ---------- */
var EXP = JSON.parse(fs.readFileSync(path.join(__dirname, 'expected.json'), 'utf8'));
function num(s, cmd) {
  var r = s.run('display %24.14g ' + cmd);
  var t = r.out.map(function (o) { return o.s; }).join(' ').trim();
  return parseFloat(t);
}
function near(a, b, rel) { return Math.abs(a - b) <= (rel || 1e-9) * Math.max(1, Math.abs(b)); }
var s = new S.Session(); s.exFiles = ['apartments_demo.xlsx'];
s.run('import excel "apartments_demo.xlsx", sheet("data") firstrow clear');
['price', 'area', 'dist'].forEach(function (v) {
  s.run('quietly summarize ' + v);
  ['mean', 'sd', 'min', 'max'].forEach(function (k) {
    var key = 'r(' + k + ') ' + v, got = num(s, 'r(' + k + ')');
    ok(near(got, EXP[key]), key + ': ' + got + ' vs ' + EXP[key]);
  });
});
s.run('quietly correlate price area'); ok(near(num(s, 'r(rho)'), EXP['r(rho) price area']), 'r(rho) price area');
s.run('quietly correlate price dist'); ok(near(num(s, 'r(rho)'), EXP['r(rho) price dist']), 'r(rho) price dist');
s.run('quietly regress price area dist balcony');
Object.keys(EXP).filter(function (k) { return /^(_b|_se|e\()/.test(k); }).forEach(function (k) {
  var got = num(s, k); ok(near(got, EXP[k], 1e-8), k + ': ' + got + ' vs ' + EXP[k]);
});
s.run('quietly ttest price, by(balcony)');
ok(near(num(s, 'r(t)'), EXP['r(t) ttest by balcony'], 1e-8), 'ttest r(t)');
ok(near(num(s, 'r(p)'), EXP['r(p) ttest by balcony'], 1e-8), 'ttest r(p)');
['invttail(46,0.025)', 'invFtail(3,46,0.05)', 'ttail(46,2)', 'normal(1.96)', 'invnormal(0.975)', 'chi2tail(5,11.07)', 'Ftail(3,46,4)',
 'tden(22,1)', 'Fden(1,22,2)', 'normalden(0.5)'].forEach(function (f) {
  var got = num(s, f); ok(near(got, EXP[f], 1e-8), f + ': ' + got + ' vs ' + EXP[f]);
});
s.run('quietly regress price area dist balcony'); s.run('predict ehat, resid'); s.run('quietly summarize ehat');
ok(Math.abs(num(s, 'r(mean)')) < 1e-6, 'OLS residuals have mean 0');
var bad = s.run('regress price nosuchvar');
ok(bad.rc === 111, 'unknown variable gives r(111), got r(' + bad.rc + ')');

/* ---------- 2. axis scaling and echo wrapping ---------- */
/* _natscale: [min, max] of the data → axis min, max, step as Stata 13 chose them */
var NATS = [[5.7, 12.8, 6, 14, 2], [6.708508, 13.45159, 6, 14, 2], [1.244453, 6.410798, 1, 6, 1], [-.137581, .121427, -.15, .1, .05], [650, 1800, 500, 2000, 500],
  [18394, 45723, 20000, 45000, 5000], [-4.0447764, 2.576, -4, 4, 2], [1960, 2005, 1960, 2010, 10], [0, 2.1, 0, 2, .5], [0, .3944, 0, .4, .1], [-5, 5, -5, 5, 5],
  [0, 20, 0, 20, 5], [1, 44.5, 0, 50, 10], [2, 18, 0, 20, 5], [0, 15.05, 0, 15, 5], [-4.7, 4, -4, 4, 2], [0, 59.4, 0, 60, 20], [1617, 3177, 1500, 3500, 500],
  [160, 183, 160, 185, 5], [0, 86000000, 0, 80000000, 20000000]];
NATS.forEach(function (c) { var r = S.num.natscale(c[0], c[1], 5); ok(r.min === c[2] && r.max === c[3] && r.delta === c[4], 'natscale ' + c[0] + ' ' + c[1] + ' -> ' + r.min + ' ' + r.max + ' ' + r.delta); });
var echo = S.echoLines('twoway (line return_A week if week >= yw(2018,1)) (line return_B week if week >= yw(2018,1)) (line c week)', 80);
ok(echo.length === 2 && /^> /.test(echo[1]), 'long commands wrap with "> " like Stata');

/* ---------- 3. demo exercise ---------- */
var L = require('../build/exlib.js'), E = require('../demo/ex_apartments.js');
var ex = L.autoRoutes(L.withOutputs(JSON.parse(JSON.stringify(E.ex)), S, ''));
var errs = S.verifyModel(JSON.parse(JSON.stringify(ex)));
ok(!errs.length, 'demo exercise: verifyModel ' + errs.join('; '));
var g = new S.Session(); g.exFiles = ['apartments_demo.xlsx']; g.run('import excel "apartments_demo.xlsx", sheet("data") firstrow clear');
['histogram price, normal', 'twoway (scatter price area) (lfit price area)', 'graph box price, over(balcony)', 'twoway function y = tden(46, x), range(-4 4)'].forEach(function (c) {
  var r = g.run(c); var svg = r.graph ? S.graph.render(r.graph) : '';
  ok(/^<svg[\s\S]*<\/svg>\s*$/.test(svg), 'graph renders: ' + c);
});

/* ---------- 4. optional: your own Stata 13 logs ---------- */
var li = args.indexOf('--logs');
if (li >= 0) {
  var dir = path.resolve(args[li + 1]), total = 0, same = 0;
  fs.readdirSync(dir).filter(function (f) { return /\.log$/i.test(f); }).sort().forEach(function (f) {
    var blocks = L.logBlocks(fs.readFileSync(path.join(dir, f), 'utf8')), ss = new S.Session();
    blocks.forEach(function (b) {
      if (/^(log |about|do |\* |display c\()/.test(b.cmd)) { ss.run(b.cmd); return; }
      var got = ss.run(b.cmd).out.map(function (o) { return o.s; }); total++;
      if (got.length === b.out.length && got.every(function (l, k) { return l === b.out[k]; })) same++;
      else fails.push(f + ': ' + b.cmd + '\n    expected: ' + b.out.slice(0, 4).join('\n              ') + '\n    got:      ' + got.slice(0, 4).join('\n              '));
    });
  });
  console.log('Stata logs: ' + same + '/' + total + ' commands identical');
}

console.log('STSIM ' + S.VERSION + ': ' + (n - fails.length) + '/' + n + ' tests passed');
if (fails.length) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
