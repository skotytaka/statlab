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
