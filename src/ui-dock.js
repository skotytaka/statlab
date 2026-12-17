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
