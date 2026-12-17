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
