#!/usr/bin/env node
'use strict';
/* Builds docs/index.html — the public demo page (GitHub Pages serves the docs/ folder):
 *   node build/build_demo.js
 * One assignment (demo/ex_apartments.js) on made-up data (demo/data/apartments_demo.xlsx) and a free window.
 * Everything is inlined: the page works offline as one file. */
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..');
require('./make_engine.js'); require('./make_ui.js');
const S = require('../stsim-engine.js'), B = require('../book.js'), L = require('./exlib.js'), E = require('../demo/ex_apartments.js');
const css = fs.readFileSync(path.join(D, 'demo', 'book.css'), 'utf8');
const ex = L.autoRoutes(L.withOutputs(JSON.parse(JSON.stringify(E.ex)), S, ''));
const html = `<!DOCTYPE html>
<html lang="en" data-pal="indigo">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="StatLab – practise statistics commands in the browser: a command window, menus, dialogs and output, with tasks and interpretation.">
<title>StatLab · statistics exercises in the browser · demo</title>
<style>${css}</style>
</head>
<body>
<header class="cover">
  <div class="cover-in">
    <p class="kicker">StatLab ${S.VERSION} · open source</p>
    <h1>Statistics exercises in the browser</h1>
    <p class="sub">A linear regression on made-up data about apartments</p>
    <p class="meta"><a href="https://github.com/skotytaka/statlab">Source code on GitHub</a> · <a href="https://skotytaka.github.io/sheetlab/">SheetLab, the spreadsheet companion</a></p>
  </div>
</header>
<main>
<section id="how">
<h2>How to use the window</h2>
<p>The window below works like the statistics package taught in many economics courses: type commands in the <b>Command</b> window (Enter runs them, ↑ or PgUp brings back the previous command), or click them through the menus <b>File · Data · Graphics · Statistics</b> – after <b>OK</b> a dialog writes its command into the <b>Results</b> window and runs it. Double-clicking a variable in the <b>Variables</b> window puts its name into the command.</p>
<p>The assignment is above the window. Solve a task and press <b>Check</b> – it checks the result (the data, the model, new variables, the graph, the computed value), not the exact wording of the command. <b>Hint</b> helps step by step, <b>Solution</b> shows the menu path, the command and the output, <b>Continue from here</b> runs the model solution of the earlier tasks and <b>Reset</b> starts again. Under each output there are questions on its <b>interpretation</b> and a model interpretation.</p>
</section>
<section id="assignment">
<h2>Assignment · Apartment prices</h2>
${B.exerciseHtml(ex)}
</section>
<section id="free-window">
<h2>Free window</h2>
<p>No task: load the data (<code>import excel "apartments_demo.xlsx", sheet("data") firstrow clear</code> or File › Import › Excel spreadsheet) and try what you know. You can <a href="https://github.com/skotytaka/statlab/raw/main/demo/data/apartments_demo.xlsx">download the workbook</a> and compare the results with the real program.</p>
<div class="st-free" id="free" data-files="apartments_demo.xlsx"></div>
</section>
<p class="muted">StatLab is an independent, open-source teaching tool. It is not affiliated with, endorsed by or sponsored by StataCorp LLC and contains no StataCorp software or documentation. Stata is a registered trademark of StataCorp LLC; it is named only to say which commands the exercises practise.</p>
</main>
<footer class="foot"><span>StatLab ${S.VERSION} · MIT License</span><span>The data are made up (CC0)</span></footer>
${B.stsimBlock()}
</body>
</html>
`;
fs.mkdirSync(path.join(D, 'docs'), { recursive: true });
fs.writeFileSync(path.join(D, 'docs', 'index.html'), html, 'utf8');
console.log('docs/index.html: ' + Math.round(html.length / 1024) + ' KB; steps: ' + ex.steps.length);
