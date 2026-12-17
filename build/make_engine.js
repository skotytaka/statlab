#!/usr/bin/env node
'use strict';
/* Builds _system/stsim/stsim-engine.js (one file, no DOM) from src/: num.js, core.js, stats.js, graph.js, exercise.js.
   node _system/stsim/build/make_engine.js      (test.js runs it first) */
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..'), SRC = path.join(D, 'src');
const parts = ['num.js', 'core.js', 'stats.js', 'graph.js', 'exercise.js'];
const ver = (/var VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(SRC, 'core.js'), 'utf8')) || [])[1];
let out = '/* STSIM ' + ver + ' — a Stata 13 simulator for the study books: the engine (no DOM).\n' +
  '   Built by build/make_engine.js from src/ (' + parts.join(', ') + '); edit the sources, not this file.\n' +
  '   Node: require(\'./stsim-engine.js\') (loads ./stsim-data.js). Browser: load stsim-data.js first; the engine is window.STSIM.\n' +
  '   The exercise JSON and the API are documented at the top of src/exercise.js. */\n' +
  '(function (G, isNode) {\n  var NS = { STSIM: { data: isNode ? require(\'./stsim-data.js\') : (G.STSIM && G.STSIM.data) || {} } };\n';
for (const p of parts) {
  out += '/* ---- src/' + p + ' ---- */\n(function (module, self) {\n' + fs.readFileSync(path.join(SRC, p), 'utf8').trimEnd() + '\n}).call(NS, undefined, NS);\n';
}
out += '  var api = NS.STSIM;\n  if (isNode) module.exports = api;\n  else { G.STSIM = G.STSIM || {}; for (var k in api) G.STSIM[k] = api[k]; }\n' +
  '})(typeof self !== \'undefined\' ? self : this, typeof module === \'object\' && !!module.exports);\n';
fs.writeFileSync(path.join(D, 'stsim-engine.js'), out);
if (require.main === module) console.log('stsim-engine.js ' + ver + ': ' + out.length + ' bytes');
module.exports = { build: () => true };
