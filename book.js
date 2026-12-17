#!/usr/bin/env node
'use strict';
/* STSIM for the books (Node): the HTML of a Stata exercise and the STSIM block.
 *   const B = require('./_system/stsim/book.js');
 *   B.exerciseHtml(ex)   → <div class="st-ex" id=…> with the static version (every step: the task, By menu, By command,
 *                          the output and the graph as in Stata 13, the questions with answers, the interpretation)
 *                          and script.st-data; throws when validateExercise / verifyModel fail
 *   B.stsimBlock()       → the STSIM block (same as _system/xlsim/blocks.js stsimBlock())
 *   node _system/stsim/book.js --check <book.html>   validates and verifies every st-ex of a book
 * Markup: see _system/design/README.md ("Stata task (STSIM)"). */
const fs = require('fs'), path = require('path');
const D = __dirname;
const S = require('./stsim-engine.js');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function waysStatic(st) {
  let h = '<div class="ways">\n';
  const menu = (st.menu || []).some(m => m);
  if (menu) {
    h += '  <div class="way"><p class="way-t">By menu</p>\n    <ol class="clicks">\n';
    st.menu.forEach((m, i) => {
      if (!m) { h += `      <li><code>${esc(st.cmds[i])}</code> has no menu item – type it in the Command window.</li>\n`; return; }
      let li = m.db ? `dialog <code>db ${esc(m.db)}</code> (this command opens it; in the simulator also the toolbar button <span class="ui">db ${esc(m.db)}</span>)`
        : '<span class="path">' + m.path.map(p => '<span>' + esc(p) + '</span>').join('') + '</span>';
      if (m.tab) li += ', tab <span class="ui">' + esc(m.tab) + '</span>';
      if (m.fields && m.fields.length) li += ': ' + m.fields.map(f => '<span class="ui">' + esc(f[0]) + '</span> ' + (f[1] === true ? '✓' : '<b>' + esc(f[1]) + '</b>')).join(', ');
      if (m.note) li += '; ' + m.note.replace(/st-ui/g, 'ui');
      li += m.noOK ? '.' : '; <span class="ui">OK</span>.';
      h += '      <li>' + li + '</li>\n';
    });
    h += '    </ol><p class="muted">A dialog remembers how it was last filled in – the <span class="ui">R</span> (Reset) button clears it.</p></div>\n';
  }
  h += '  <div class="way"><p class="way-t">By command</p><pre class="code">' + esc(st.cmds.join('\n')) + '</pre>\n';
  if (st.explain) h += '    <ul>' + st.explain.map((e, i) => e ? `<li><code>${esc(st.cmds[i].split(/[ ,]/)[0])}</code> – ${e}</li>` : '').join('') + '</ul>\n';
  h += '  </div>\n</div>\n';
  return h;
}
function numAns(q) {
  const m = /(\d+)\s*desatinn/.exec(q.q || '');
  if (m) return q.value.toFixed(+m[1]);
  if (/whole number/.test(q.q || '')) return q.value.toFixed(0);
  return String(q.value);
}
function questionsStatic(st) {
  if (!st.questions || !st.questions.length) return '';
  return '<ol class="st-sq">' + st.questions.map(q => {
    const a = q.type === 'choice' ? q.opts[q.correct] : numAns(q).replace('.', ',') + (q.unit ? ' ' + q.unit : '');
    return `<li>${q.q} <b>Answer:</b> ${a}${q.why ? ' – ' + q.why : ''}</li>`;
  }).join('') + '</ol>\n';
}
function exerciseHtml(ex, opts) {
  opts = opts || {};
  const copy = JSON.parse(JSON.stringify(ex));
  const errs = S.verifyModel(copy);
  if (errs.length) throw new Error('Stata exercise ' + ex.id + ':\n  ' + errs.join('\n  '));
  const M = new S.Session();
  let h = `<div class="st-ex" id="${esc(ex.id)}"${opts.solution ? ` data-solution="${esc(opts.solution)}"` : ''}>\n<div class="st-static">\n`;
  h += `<p class="st-shead"><span class="st-tag">Stata</span> ${esc(ex.title)}</p>\n`;
  if (ex.intro) h += `<p class="st-intro">${ex.intro}</p>\n`;
  (ex.start || []).forEach(c => M.run(c));
  ex.steps.forEach(st => {
    h += `<div class="st-sstep"${st.anchor ? ` id="${esc(st.anchor)}"` : ''}>\n<p class="st-stask"><span class="st-tn">Task ${esc(st.id)}</span> ${st.task}</p>\n`;
    let g = null;
    st.cmds.forEach(c => { const r = M.run(c); if (r.graph) g = r.graph; });
    if (st.cmds.length) {
      h += waysStatic(st);
      h += '<pre class="echo">' + esc(st.out.join('\n')) + '</pre>\n';
      if (g) h += '<div class="st-graph">' + S.graph.render(g) + '</div>\n';
    }
    h += '<div class="interp"><p class="sol-t">Interpretation</p>\n' + questionsStatic(st) + st.interp + '\n';
    if (st.wrong && st.wrong.length) h += '<p><b>Watch out:</b></p><ul>' + st.wrong.map(w => '<li>' + w + '</li>').join('') + '</ul>\n';
    h += '</div>\n</div>\n';
  });
  h += '</div>\n';
  h += '<script type="application/json" class="st-data">' + JSON.stringify(ex).replace(/</g, '\\u003c') + '</script>\n</div>';
  return h;
}
function stsimBlock() {
  const rs = f => fs.readFileSync(path.join(D, f), 'utf8');
  return '<!-- BEGIN STSIM -->\n' +
    `<div id="stsim" hidden data-stsim-version="${S.VERSION}"></div>\n` +
    `<style>/* STSIM ${S.VERSION} */\n${rs('stsim.css')}</style>\n` +
    `<script>/* STSIM data */\n${rs('stsim-data.js')}</script>\n` +
    `<script>/* STSIM engine ${S.VERSION} */\n${rs('stsim-engine.js')}</script>\n` +
    `<script>/* STSIM window UI ${S.VERSION} */\n${rs('stsim-ui.js')}</script>\n` +
    '<!-- END STSIM -->';
}
function checkBook(file) {
  const html = fs.readFileSync(file, 'utf8'), out = [];
  const re = /<div class="st-ex"[^>]*\sid="([^"]+)"[\s\S]*?<script type="application\/json" class="st-data">([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    let ex; try { ex = JSON.parse(m[2]); } catch (e) { out.push(m[1] + ': invalid JSON'); continue; }
    S.verifyModel(ex).forEach(e => out.push(m[1] + ': ' + e));
  }
  return out;
}
module.exports = { exerciseHtml, stsimBlock, checkBook, VERSION: S.VERSION };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--check' && a[1]) { const e = checkBook(a[1]); e.forEach(x => console.log(x)); console.log(e.length ? 'FAIL' : 'OK'); process.exitCode = e.length ? 1 : 0; }
  else console.log('usage: node _system/stsim/book.js --check <book.html>');
}
