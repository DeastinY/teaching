/* A small presenter for the Getting Started with HPC in Medical Research deck.
 *
 * It reads project/deck.json and project/slides/<id>.html at run time — the
 * same files the published artifact is built from — so there is no build step
 * and no generated copy to go stale. Edit a slide, reload, done.
 *
 * What it reproduces from the real renderer:
 *   - one 1920x1080 slide at a time, scaled to fit the window
 *   - .fragment reveals, stepped one click at a time, in document order
 *   - .anim arrival animations, replayed each time a slide is entered
 *   - data-transition="fade|push" on the slide being LEFT
 *
 * What it cannot: <x-shape> and <x-icon> are custom elements only the
 * published renderer draws. Here they are plain blocks.
 */
'use strict';

const CANVAS_W = 1920;
const CANVAS_H = 1080;
const TRANSITION_MS = 300;

const el = {
  body: document.body,
  stage: document.getElementById('stage'),
  where: document.getElementById('where'),
  part: document.getElementById('part'),
  hint: document.getElementById('hint'),
  fill: document.getElementById('progress-fill'),
  notes: document.getElementById('notes'),
  notesWhere: document.getElementById('notes-where'),
  notesBody: document.getElementById('notes-body'),
  help: document.getElementById('help'),
  jump: document.getElementById('jump'),
  jumpN: document.getElementById('jump-n'),
};

/** @type {{id:string, slot:HTMLElement, section:HTMLElement, frags:HTMLElement[][], notes:string, transition:string}[]} */
const slides = [];
let cur = 0;        // slide index
let step = 0;       // how many fragments are revealed on the current slide

/* The presenter window (presenter.html, opened with P) is a passive mirror:
 * this window owns the position and announces it, and echoes back arrow keys
 * sent from over there. ?preview=1 strips the chrome so the same page can be
 * used as a thumbnail inside it. */
const BUILD = 12;                       // bump when present.js changes materially
const PREVIEW = new URLSearchParams(location.search).has('preview');
if (PREVIEW) document.body.classList.add('preview');
const bus = 'BroadcastChannel' in window ? new BroadcastChannel('hpcmr-deck') : null;
let presenterWin = null;
let jumpBuf = '';

/* ---------------------------------------------------------------- load */

async function load() {
  // no-cache: revalidate every load, so editing a slide and hitting reload
  // actually shows the edit instead of a cached copy.
  const deck = await fetch('project/deck.json', { cache: 'no-cache' }).then(r => r.json());
  document.title = deck.title || 'Deck';

  const htmls = await Promise.all(
    deck.order.map(id =>
      fetch(`project/slides/${id}.html`, { cache: 'no-cache' }).then(r => {
        if (!r.ok) throw new Error(`${id}.html — ${r.status}`);
        return r.text();
      })
    )
  );

  // Images are artifact assets, addressed as /_blob/<id> so the published
  // deck resolves them. Locally that path means nothing, so map it back to
  // the copy in project/assets/.
  const blobs = await fetch('project/assets/blobmap.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({}));

  deck.order.forEach((id, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.n = String(i + 1);
    // Each slide sits in its own wrapper, which puts the section's
    // `counter-increment: page` in a fresh scope. Seed the counter per slot,
    // or every slide's footer renders its page number as 1.
    slot.style.counterReset = `page ${i}`;
    slot.innerHTML = htmls[i];

    const section = slot.querySelector('section');
    if (!section) throw new Error(`${id}.html has no <section>`);

    const aside = section.querySelector('aside');
    slides.push({
      id,
      slot,
      section,
      frags: groupFragments(section),
      notes: aside ? aside.textContent.trim() : '',
      transition: section.dataset.transition || 'fade',
    });
    slot.addEventListener('click', () => {
      if (el.body.dataset.mode === 'overview') show(i, 0, { mode: 'present' });
    });
    slot.querySelectorAll('img[src^="/_blob/"]').forEach(img => {
      const name = blobs[img.getAttribute('src').slice(7)];
      if (name) img.setAttribute('src', `project/assets/${name}`);
    });

    el.stage.appendChild(slot);
    matchRenderer(section);
  });

  el.body.dataset.mode = 'present';
  fit();
  show(slideFromHash(), 0, { instant: true });
}

/* Two corrections the published renderer applies that a plain browser does
 * not. Without them a slide can measure taller here than it really is.
 *   - a pinned child listed before the first flow child paints behind it
 *   - a flex-grow child of a column needs min-height:0 or it cannot shrink */
function matchRenderer(section) {
  const first = [...section.children]
    .find(c => getComputedStyle(c).position !== 'absolute');
  for (const c of section.children) {
    if (c === first) break;
    if (getComputedStyle(c).position === 'absolute') c.style.zIndex = '-1';
  }
  const boxes = [section, ...section.querySelectorAll('div, section')];
  for (const box of boxes) {
    const cs = getComputedStyle(box);
    if (cs.display !== 'flex' || cs.flexDirection !== 'column') continue;
    for (const child of box.children) {
      if (getComputedStyle(child).flexGrow !== '0') child.style.minHeight = '0';
    }
  }
}

/* ---------------------------------------------------------------- layout */

function fit() {
  if (el.body.dataset.mode === 'overview') {
    const slot = slides[0] && slides[0].slot;
    if (slot) {
      const w = slot.getBoundingClientRect().width;
      if (w) el.stage.style.setProperty('--pv-ov', w / CANVAS_W);
    }
    return;
  }
  const pad = 24;
  const vw = el.stage.parentElement.clientWidth - pad;
  const vh = el.stage.parentElement.clientHeight - pad;
  el.stage.style.setProperty('--pv-s', Math.min(vw / CANVAS_W, vh / CANVAS_H));
}

/* ------------------------------------------------------------ navigation */

function show(i, atStep, opts = {}) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  const from = slides[cur];
  const to = slides[i];
  const forward = i >= cur;
  const changed = i !== cur || opts.instant;

  if (opts.mode) el.body.dataset.mode = opts.mode;

  if (changed && from && from !== to && !opts.instant) {
    runTransition(from, to, forward);
  } else if (!to.slot.classList.contains('active')) {
    slides.forEach(s => s.slot.classList.remove('active', 'leaving'));
    to.slot.classList.add('active');
  }

  cur = i;
  step = Math.max(0, Math.min(to.frags.length, atStep));
  applyFragments(to, step, changed);
  if (changed) replayArrival(to);
  paint();
  announce();
}

function runTransition(from, to, forward) {
  const style = from.transition === 'push' ? 'push' : 'fade';

  from.slot.classList.remove('active');
  from.slot.classList.add('leaving', 'anim-move');
  to.slot.classList.add('active');

  if (style === 'push') {
    // Place the incoming slide off to one side, then let it settle.
    to.slot.classList.remove('anim-move');
    to.slot.classList.add(forward ? 'push-from-right' : 'push-from-left');
    void to.slot.offsetWidth;                       // commit the start state
    to.slot.classList.add('anim-move');
    to.slot.classList.remove('push-from-right', 'push-from-left');
    from.slot.classList.add(forward ? 'push-to-left' : 'push-to-right');
  }

  window.setTimeout(() => {
    from.slot.classList.remove(
      'leaving', 'anim-move', 'push-to-left', 'push-to-right'
    );
    to.slot.classList.remove('anim-move');
  }, TRANSITION_MS + 20);
}

/** Re-run the slide's CSS animations, which otherwise only play once, on load,
 * while the slide is still hidden. Every animation restarts from its start:
 * arrivals (.anim), drawn lines, staggered bars, and the looping ones. */
function replayArrival(slide) {
  const running = slide.section.getAnimations
    ? slide.section.getAnimations({ subtree: true }) : [];
  if (running.length) {
    running.forEach(a => { a.currentTime = 0; a.play(); });
    return;
  }
  slide.section.querySelectorAll('.anim').forEach(node => {
    node.style.animation = 'none';
    void node.offsetWidth;
    node.style.animation = '';
  });
}

/** One click per step. Fragments that share a data-fragment-index form one
 * step and appear together, so a code block and the note beside it arrive on
 * the same click; any other fragment is a step of its own, in document order. */
function groupFragments(section) {
  const steps = [];
  const byIndex = new Map();
  section.querySelectorAll('.fragment').forEach(f => {
    const key = f.dataset.fragmentIndex;
    if (key === undefined) { steps.push([f]); return; }
    if (!byIndex.has(key)) { byIndex.set(key, []); steps.push(byIndex.get(key)); }
    byIndex.get(key).push(f);
  });
  return steps;
}

/* `instant` is for a slide change. Without it, arriving on a slide that was
 * left fully built plays the .fragment transition in reverse, so the whole
 * slide shows for 380ms and then fades back to its first step. Suppressing the
 * transition for one frame makes the new slide arrive already at its step. */
function applyFragments(slide, n, instant) {
  if (instant) slide.section.classList.add('no-fx');
  slide.frags.forEach((group, idx) =>
    group.forEach(f => f.classList.toggle('visible', idx < n)));
  if (instant) {
    void slide.section.offsetWidth;
    slide.section.classList.remove('no-fx');
  }
}

function openPresenter() {
  if (PREVIEW) return;
  if (presenterWin && !presenterWin.closed) { presenterWin.focus(); return; }
  // The build goes in the url so the presenter page itself cannot be served
  // from a cache that predates the no-store headers.
  presenterWin = window.open(`presenter.html?b=${BUILD}`, 'hpcmr-presenter',
    'width=1280,height=800');
  window.setTimeout(announce, 600);
}

if (bus) {
  bus.onmessage = e => {
    if (!e.data || PREVIEW) return;
    if (e.data.type === 'hello') announce();
    if (e.data.type === 'key') {
      const k = e.data.key;
      if (k === 'ArrowRight' || k === 'PageDown') next();
      else if (k === 'ArrowLeft' || k === 'PageUp') prev();
      else if (k === 'Home') show(0, 0);
      else if (k === 'End') show(slides.length - 1, 0);
    }
  };
}

function next() {
  const s = slides[cur];
  if (step < s.frags.length) {
    step += 1;
    applyFragments(s, step);
    paint();
    announce();
  } else if (cur < slides.length - 1) {
    show(cur + 1, 0);
  }
}

function prev() {
  if (step > 0) {
    step -= 1;
    applyFragments(slides[cur], step);
    paint();
  } else if (cur > 0) {
    // Step back into the previous slide with all of its reveals already shown.
    show(cur - 1, slides[cur - 1].frags.length);
  }
}

const nextSlide = () => show(Math.min(cur + 1, slides.length - 1), 0);
const prevSlide = () => show(Math.max(cur - 1, 0), 0);

/* ---------------------------------------------------------------- chrome */

window.__deckAnnounce = () => announce();

/* The presenter reads this straight out of the opener window. Same origin, a
 * plain function call — no channel, no storage, no event to be delivered. */
window.__deckState = () => stateMsg();

function stateMsg() {
  if (!slides.length) return null;
  const s = slides[cur];
  const h = s.section.querySelector('h1, h2');
  return {
    type: 'state', slide: cur + 1, total: slides.length, id: s.id,
    title: h ? h.textContent.trim() : s.id,
    step, steps: s.frags.length, notes: s.notes,
  };
}

function announce() {
  if (PREVIEW) return;
  const msg = stateMsg();
  if (!msg) return;
  try { localStorage.setItem('hpcmr-state', JSON.stringify(msg)); } catch { /* private mode */ }
  if (bus) bus.postMessage(msg);
  if (presenterWin && !presenterWin.closed) {
    try { presenterWin.postMessage(msg, location.origin); } catch { /* closed */ }
  }
}

/* Keys sent back from the presenter arrive the same way. */
addEventListener('storage', e => {
  if (PREVIEW || e.key !== 'hpcmr-key' || !e.newValue) return;
  let k;
  try { k = JSON.parse(e.newValue).key; } catch { return; }
  if (k === 'ArrowRight' || k === 'PageDown') next();
  else if (k === 'ArrowLeft' || k === 'PageUp') prev();
  else if (k === 'Home') show(0, 0);
  else if (k === 'End') show(slides.length - 1, 0);
});

function paint() {
  const s = slides[cur];
  const total = slides.length;
  const steps = s.frags.length ? `  ·  ${step}/${s.frags.length}` : '';
  el.where.textContent = `${cur + 1} / ${total}${steps}`;

  const foot = s.section.querySelector('.foot');
  el.part.textContent = foot ? foot.textContent.trim() : '';

  el.fill.style.width = `${((cur + 1) / total) * 100}%`;

  if (!el.hint.dataset.build) {
    el.hint.dataset.build = String(BUILD);
    el.hint.textContent += ` \u00b7 b${BUILD}`;   // so a stale script is obvious
  }
  el.notesWhere.textContent = `${cur + 1} · ${s.id}`;
  el.notesBody.textContent = s.notes || 'No speaker notes on this slide.';

  const hash = `#${cur + 1}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
}

function slideFromHash() {
  const n = parseInt(location.hash.replace('#', ''), 10);
  return Number.isFinite(n) ? n - 1 : 0;
}

function setMode(mode) {
  el.body.dataset.mode = mode;
  fit();
  if (mode === 'present') {
    slides.forEach((s, i) => s.slot.classList.toggle('active', i === cur));
    applyFragments(slides[cur], step);
  }
}

function toggleOverview() {
  setMode(el.body.dataset.mode === 'overview' ? 'present' : 'overview');
  if (el.body.dataset.mode === 'overview') {
    slides[cur].slot.scrollIntoView({ block: 'center' });
  }
}

function showJump() {
  if (!jumpBuf) { el.jump.hidden = true; return; }
  el.jump.hidden = false;
  el.jump.textContent = `go to ${jumpBuf}`;
}

/* ---------------------------------------------------------------- events */

const KEY_NEXT = new Set(['ArrowRight', ' ', 'Spacebar', 'PageDown', 'j', 'n']);
const KEY_PREV = new Set(['ArrowLeft', 'PageUp', 'k']);   // 'p' opens the presenter

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (/^[0-9]$/.test(e.key)) {
    jumpBuf = (jumpBuf + e.key).slice(0, 3);
    showJump();
    e.preventDefault();
    return;
  }
  if (e.key === 'Enter' && jumpBuf) {
    const n = parseInt(jumpBuf, 10);
    jumpBuf = ''; showJump();
    show(n - 1, 0, { mode: 'present' });
    e.preventDefault();
    return;
  }
  if (jumpBuf && e.key !== 'Enter') { jumpBuf = ''; showJump(); }

  if (KEY_NEXT.has(e.key)) { next(); e.preventDefault(); return; }
  if (KEY_PREV.has(e.key)) { prev(); e.preventDefault(); return; }

  switch (e.key) {
    case 'ArrowDown': nextSlide(); e.preventDefault(); break;
    case 'ArrowUp': prevSlide(); e.preventDefault(); break;
    case 'Home': show(0, 0); e.preventDefault(); break;
    case 'End': show(slides.length - 1, 0); e.preventDefault(); break;
    case 'o': case 'O': toggleOverview(); break;
    case 's': case 'S': el.notes.hidden = !el.notes.hidden; break;
    case 'p': case 'P': openPresenter(); break;
    case 'f': case 'F':
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
      break;
    case '?': el.help.hidden = !el.help.hidden; break;
    case 'Escape':
      if (!el.help.hidden) el.help.hidden = true;
      else if (el.body.dataset.mode === 'overview') setMode('present');
      else if (!el.notes.hidden) el.notes.hidden = true;
      break;
  }
});

document.getElementById('edge-next').addEventListener('click', next);
document.getElementById('edge-prev').addEventListener('click', prev);
el.help.addEventListener('click', () => { el.help.hidden = true; });

window.addEventListener('resize', fit);
window.addEventListener('hashchange', () => {
  const n = slideFromHash();
  if (n !== cur) show(n, 0);
});

load().catch(err => {
  document.getElementById('loading').textContent =
    `Could not load the deck: ${err.message}. Serve this folder over http — ` +
    `opening index.html straight from disk will not work.`;
  el.body.dataset.mode = 'loading';
});
