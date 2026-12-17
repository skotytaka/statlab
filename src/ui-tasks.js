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
