/* Presenter view for the Getting Started with HPC in Medical Research deck.
 *
 * It owns nothing. The deck window is the source of truth and broadcasts
 * {slide, step, id, title, steps} on every move; this window echoes arrow
 * keys back so you can drive from either screen. No per-slide target times
 * yet — the clock here is just elapsed, which is what you want before you
 * have run the thing once and know where it actually goes.
 */
const CH = 'hpcmr-deck';
const PBUILD = 10;
window.__PBUILD = PBUILD;
const bus = new BroadcastChannel(CH);

const el = id => document.getElementById(id);
const cuesBox = el('cues'), fullBody = el('full-body'), nextCues = el('next-cues');

let cues = {};
let deck = [];
let seen = false;
let last = null;              // the deck can announce before the cues have loaded

const redraw = () => { if (last) render(last); };
fetch('project/cues.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : {}))
  .then(j => { cues = j; redraw(); })
  .catch(() => {});
fetch('project/deck.json', { cache: 'no-cache' })
  .then(r => r.json())
  .then(j => { deck = j.order || []; redraw(); })
  .catch(() => {});

/* ---------------------------------------------------------------- frames */
/* The previews are the real deck in an iframe, scaled down. ?preview=1 tells
   present.js to drop its chrome. */
function fitFrames() {
  for (const id of ['now', 'next']) {
    const f = el(id), box = f.parentElement.getBoundingClientRect();
    f.style.transform = `scale(${box.width / 1920})`;
  }
}
addEventListener('resize', fitFrames);

function frameTo(id, n) {
  const f = el(id);
  const want = `index.html?preview=1#${n}`;
  if (!f.dataset.ready) { f.src = want; f.dataset.ready = '1'; f.dataset.at = String(n); return; }
  if (f.dataset.at === String(n)) return;
  f.dataset.at = String(n);
  try { f.contentWindow.location.hash = `#${n}`; } catch { f.src = want; }
}

/* ----------------------------------------------------------------- state */
function render(s) {
  seen = true;
  last = s;
  el('offline').hidden = true;
  el('pos').textContent = `${s.slide} / ${s.total}`;
  el('title').textContent = s.title || s.id;
  el('steps').textContent = s.steps ? `step ${s.step} / ${s.steps}` : 'no builds';

  const list = cues[s.id] || [];
  cuesBox.replaceChildren(...list.map((c, i) => {
    const p = document.createElement('p');
    p.textContent = c;
    // dim the cues you have already walked past, when the slide has builds
    if (s.steps && i < Math.floor((s.step / (s.steps + 1)) * list.length)) p.className = 'spent';
    return p;
  }));
  fullBody.textContent = s.notes || 'No speaker notes on this slide.';

  const nextId = deck[s.slide] || null;      // s.slide is 1-based, so this is the next one
  el('next-title').textContent = nextId ? `· ${nextId}` : '· end of deck';
  nextCues.replaceChildren(...((nextId && cues[nextId]) || []).slice(0, 3).map(c => {
    const li = document.createElement('li'); li.textContent = c; return li;
  }));

  frameTo('now', s.slide);
  frameTo('next', Math.min(s.slide + 1, s.total));
  fitFrames();
}

const take = d => { if (d && d.type === 'state') render(d); };
bus.onmessage = e => take(e.data);
addEventListener('message', e => {        // the deck window talking to us directly
  if (e.origin === location.origin) take(e.data);
});

/* Ask the deck straight out, if it opened us. BroadcastChannel should carry
 * the handshake on its own, but a window.open boundary is exactly the kind of
 * place where "should" is not worth betting a talk on. */
/* The deck writes its position to localStorage on every move, so there is a
 * current value to read the moment this window opens — no handshake to miss. */
function readStored() {
  try {
    const raw = localStorage.getItem('hpcmr-state');
    if (raw) take(JSON.parse(raw));
  } catch { /* nothing stored yet */ }
}
addEventListener('storage', e => {
  if (e.key === 'hpcmr-state' && e.newValue) {
    try { take(JSON.parse(e.newValue)); } catch { /* ignore */ }
  }
});

/* Straight out of the window that opened us. Same origin, so this is just a
 * function call — nothing has to be delivered anywhere. Everything else below
 * is a fallback for a presenter opened by hand, with no opener. */
function readOpener() {
  try {
    const o = window.opener;
    if (o && !o.closed && typeof o.__deckState === 'function') {
      const st = o.__deckState();
      if (st) { take(st); return true; }
    }
  } catch { /* gone, or another origin */ }
  return false;
}

function poke() {
  if (readOpener()) return;
  readStored();
  try { if (window.opener && window.opener.__deckAnnounce) window.opener.__deckAnnounce(); }
  catch { /* different origin, nothing to do */ }
  bus.postMessage({ type: 'hello' });
}

/* Keep asking until the deck answers: if it is in a background tab its
 * message handler can take a moment to run. */
let tries = 0;
setInterval(() => {
  if (!readOpener()) readStored();    // opener first, storage as the fallback
  if (seen) return;
  if (tries++ < 10) poke();           // and still nudge the deck, early on
  if (tries > 4) {
    el('offline').hidden = false;
    let opener = 'no opener';
    try {
      const o = window.opener;
      if (!o) opener = 'no opener';
      else if (o.closed) opener = 'opener closed';
      else if (typeof o.__deckState !== 'function') opener = 'opener has no deck (old script?)';
      else opener = 'opener ok but no state';
    } catch (e) { opener = 'opener blocked (' + e.name + ')'; }
    let store;
    try { store = localStorage.getItem('hpcmr-state') ? 'storage has state' : 'storage empty'; }
    catch (e) { store = 'storage blocked (' + e.name + ')'; }
    const verdict = `${opener} · ${store}`;
    el('why').textContent = verdict;
    el('headline').textContent = verdict;        // unmissable, in the big text
    document.title = `b${PBUILD} — ${verdict}`;  // and in the window title
    if (!window.__said) { window.__said = 1; console.warn('[presenter]', 'b' + PBUILD, verdict); }
  }
}, 400);
poke();

/* ----------------------------------------------------------------- clock */
const pad = n => String(n).padStart(2, '0');
setInterval(() => {
  const d = new Date();
  el('clock').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}, 1000);

let running = false, base = 0, from = 0;
function tick() {
  const ms = base + (running ? Date.now() - from : 0);
  const s = Math.floor(ms / 1000);
  el('timer').textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
  el('timer').classList.toggle('paused', !running);
}
setInterval(tick, 250);
tick();
el('pbuild').textContent = `b${PBUILD} ·`;

addEventListener('keydown', e => {
  if (e.key === ' ') {
    e.preventDefault();
    if (running) { base += Date.now() - from; running = false; }
    else { from = Date.now(); running = true; }
    tick();
  } else if (e.key === 'r' || e.key === 'R') {
    base = 0; from = Date.now(); tick();
  } else if (['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    bus.postMessage({ type: 'key', key: e.key });
    try { localStorage.setItem('hpcmr-key', JSON.stringify({ key: e.key, t: Date.now() })); }
    catch { /* private mode */ }
  }
});
