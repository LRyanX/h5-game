import { bands, course, advance, changeBand, fits, newDive, slotY, toggleDrive } from './dive.js';
import { openScene } from './scene.js';
import { soundtrack } from './sound.js';

const byId = id => document.getElementById(id);
const ui = Object.fromEntries([
  'game', 'view', 'section', 'depth', 'samples', 'sound', 'profile', 'marker', 'caption',
  'drive', 'drive-text', 'drive-icon', 'result', 'result-state', 'result-title', 'result-body', 'retry',
].map(id => [id, byId(id)]));
const bandButtons = [...document.querySelectorAll('[data-band]')];
const sections = ['Wreck approach', 'Pump gallery', 'Recovery lock'];
const storage = 'siltline:v1';

function loadSave() {
  try { return JSON.parse(localStorage.getItem(storage)) || {}; } catch { return {}; }
}
const saved = loadSave();
const restored = [0, 1, 2].includes(saved.checkpoint) ? saved.checkpoint : 0;
let state = newDive(restored);
let muted = saved.muted === true;
let profile = false;
let readyForInput = false;
let scene;
let flash = 0;
const sound = soundtrack(muted);

function saveDive() {
  const record = { checkpoint: state.checkpoint, finished: state.mode === 'won', muted };
  try { localStorage.setItem(storage, JSON.stringify(record)); } catch { /* Embedded previews can disable storage. */ }
}

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function resetDive(checkpoint) {
  state = newDive(checkpoint);
  ui.result.hidden = true;
  ui.game.classList.remove('finished');
  flash = 0;
  saveDive();
  refresh();
}

function choose(band) {
  if (!readyForInput || state.band === band || state.mode === 'lost' || state.mode === 'won') return;
  sound.wake();
  changeBand(state, band);
  sound.cue('band');
  refresh();
}

function run() {
  if (!readyForInput || state.mode !== 'ready') return;
  sound.wake();
  toggleDrive(state);
  sound.cue(state.drive ? 'drive' : 'brake');
  refresh();
}

function onEvent(name) {
  const pan = scene.pan(state, name === 'scan' || name === 'arrival' ? (state.checkpoint === 0 ? -3.55 : 3.55) : 0);
  sound.cue(name, pan, state.lastWindow === 'low');
  if (name === 'warning') flash = 1.0;
  if (name === 'stored') saveDive();
  if (name === 'hit' || name === 'docked') showResult();
}

function showResult() {
  const won = state.mode === 'won';
  ui.result.hidden = false;
  ui.game.classList.add('finished');
  text(ui['result-state'], won ? 'DIVE COMPLETE · 2 RECORDERS' : 'HULL CONTACT');
  text(ui['result-title'], won ? 'Signal recovered' : 'Bulkhead impact');
  const gate = course[state.event];
  const tip = gate.sliding ? 'Brake before the shutter. Wait for the opening to reach your band before driving.'
    : 'Choose Upper and let the sub reach its new depth before crossing.';
  text(ui['result-body'], won ? 'Both recorders are on deck. The recovery station has your signal.' : tip);
  text(ui.retry, won ? 'Dive again' : (state.checkpoint ? 'Retry from recorder' : 'Retry dive'));
  if (won) saveDive();
  ui.retry.focus({ preventScroll: true });
}

function refresh() {
  const objective = course[state.event];
  const label = state.mode === 'lost' || state.mode === 'won' ? '' : instruction(objective);
  text(ui.section, sections[state.checkpoint]);
  text(ui.depth, (27.5 - state.y).toFixed(1) + ' m');
  text(ui.samples, state.checkpoint + ' / 2');
  text(ui.caption, label);
  ui.caption.hidden = !label;
  ui.caption.dataset.tone = flash > 0 ? 'warning' : state.mode === 'scan' && state.scan > 0 ? 'good' : 'normal';
  const locked = state.mode !== 'ready' || !readyForInput;
  ui.drive.disabled = locked;
  ui.drive.dataset.running = String(state.drive);
  text(ui['drive-text'], state.mode === 'scan' ? 'Station keeping' : state.drive ? 'Brake' : 'Drive forward');
  text(ui['drive-icon'], state.drive ? 'Ⅱ' : '›');
  for (const button of bandButtons) {
    button.disabled = !readyForInput || state.mode === 'won' || state.mode === 'lost';
    button.setAttribute('aria-pressed', button.dataset.band === state.band);
  }
}

function instruction(objective) {
  const distance = objective.distance - state.distance;
  const displayBand = name => ({ high: 'Upper', mid: 'Middle', low: 'Lower' }[name]);
  if (state.mode === 'scan') {
    if (state.scan > 0) return objective.kind === 'dock' ? 'Docking. Hold your depth.' : 'Reading the recorder. Hold your depth.';
    return 'Match the ring. Select ' + displayBand(objective.band) + '.';
  }
  if (objective.sliding) {
    if (distance > 6.5) return 'Brake at the orange marks. Watch the moving opening.';
    const upper = fits(bands.high, slotY(objective, state.time), objective.opening);
    const lower = fits(bands.low, slotY(objective, state.time), objective.opening);
    if (!upper && !lower) return 'The shutter is moving. Wait behind it.';
    if (flash > 0 && state.drive) return 'Brake. The opening is at ' + (upper ? 'Upper' : 'Lower') + '.';
    return (upper ? 'Upper' : 'Lower') + ' window. Cross before it moves.';
  }
  if (objective.kind === 'dock') return 'Enter the recovery cradle at Middle depth.';
  if (objective.kind === 'scan') return objective.label + ' is in the ' + displayBand(objective.band) + ' band.';
  if (flash > 0) return 'Brake or rise to clear the bulkhead.';
  return state.band === 'high' ? 'Line up with the lit opening.' : 'Select Upper to reach the lit opening.';
}

for (const button of bandButtons) button.addEventListener('click', () => choose(button.dataset.band));
ui.drive.addEventListener('click', run);
ui.profile.addEventListener('click', () => {
  sound.wake();
  profile = !profile;
  ui.profile.setAttribute('aria-pressed', profile);
  text(ui.profile, profile ? 'Chase view' : 'Side view');
});
ui.sound.addEventListener('click', () => {
  muted = !muted;
  ui.sound.setAttribute('aria-pressed', muted);
  ui.sound.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  sound.setMuted(muted);
  saveDive();
});
ui.sound.setAttribute('aria-pressed', muted);
ui.sound.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
ui.retry.addEventListener('click', () => resetDive(state.mode === 'lost' ? state.checkpoint : 0));
window.addEventListener('keydown', event => {
  if (event.repeat || event.target instanceof HTMLButtonElement) return;
  if (event.code === 'Space') { event.preventDefault(); run(); }
  const band = { Digit1: 'high', Digit2: 'mid', Digit3: 'low' }[event.code];
  if (band) choose(band);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.drive) {
    state.drive = false;
    state.speed = 0;
  }
});

try {
  scene = await openScene(ui.view);
  readyForInput = true;
  if (saved.finished === true && restored === 2) {
    state = { ...state, distance: course.at(-1).distance, event: course.length - 1, y: bands.mid, band: 'mid', mode: 'won' };
    showResult();
  }
  ui.game.dataset.ready = 'true';
  refresh();
  let last = performance.now();
  const start = last;
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.045);
    last = now;
    if (!document.hidden) advance(state, dt, onEvent);
    flash = Math.max(0, flash - dt);
    scene.render(state, (now - start) / 1000, dt, profile);
    const position = scene.objectiveLabel(state);
    ui.marker.hidden = !position;
    if (position) {
      ui.marker.style.left = `${position.x.toFixed(1)}px`;
      ui.marker.style.top = `${position.y.toFixed(1)}px`;
      ui.marker.dataset.tint = position.warning ? 'warning' : 'normal';
      text(ui.marker.lastElementChild, position.text);
    }
    sound.update(state.speed);
    refresh();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
} catch (error) {
  text(ui.caption, 'The 3D dive could not load. Reopen in a WebGL 2 browser.');
  console.error(error);
}
