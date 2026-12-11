import { levels, slope, traceWater } from './levels.js';
import { createScene } from './scene.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id);
const key = 'mistwater-works:v1';
function readSave() {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}
const save = readSave();
let index = Number.isInteger(save.stage) && levels[save.stage] ? save.stage : 0;
let soundOn = save.sound !== false;
let level;
let selections;
let selected;
let markers;
let mode;
let simulation;
let feedbackUntil = 0;
let drag;
const game = $('game');
const sound = createSound(soundOn);

function remember() {
  const finished = mode === 'ending';
  const stage = mode === 'passed' ? index + 1 : index;
  try {
    localStorage.setItem(key, JSON.stringify({ stage, finished, sound: soundOn, gates: finished ? selections : undefined }));
  } catch { /* Private hosts can block storage. */ }
}

function updateSoundButton() {
  $('sound').setAttribute('aria-pressed', soundOn);
  $('sound').setAttribute('aria-label', soundOn ? 'Mute sound' : 'Unmute sound');
}

let view;
try {
  view = createScene($('canvas'), loaded => {
    if (loaded) $('viewport').dataset.assets = 'ready';
  });
} catch (error) {
  $('feedback').textContent = 'The 3D scene could not start. Reopen the game in a browser with WebGL 2.';
  $('feedback').hidden = false;
  $('release').disabled = true;
  throw error;
}

function begin(stage, restoreEnding = false) {
  index = stage;
  level = levels[index];
  mode = 'planning';
  simulation = null;
  sound.setNoise(false);
  const gates = Object.entries(level.nodes).filter(([, node]) => node.options);
  selections = Object.fromEntries(gates.map(([id, node]) => {
    const savedChoice = restoreEnding ? save.gates?.[id] : 0;
    return [id, Number.isInteger(savedChoice) && node.options[savedChoice] ? savedChoice : 0];
  }));
  selected = gates[0][0];
  view.showLevel(level);
  view.clearWater();
  createMarkers();
  $('stage-index').textContent = String(index + 1).padStart(2, '0');
  $('stage-name').textContent = level.name;
  $('water').textContent = level.supply;
  $('ending').hidden = true;
  game.classList.remove('finished');
  $('feedback').hidden = true;
  $('angle').innerHTML = 'Side view <span aria-hidden="true">↗</span>';
  render();
  if (restoreEnding) {
    for (const [id, node] of Object.entries(level.nodes)) if (node.needs) feedGarden(id, node.needs);
    view.waterAt('S', 0);
    showEnding(false);
  }
  remember();
}

function createMarkers() {
  const elements = document.createDocumentFragment();
  markers = {};
  for (const [id, node] of Object.entries(level.nodes)) {
    const marker = document.createElement(node.options ? 'button' : 'div');
    marker.className = 'marker';
    marker.dataset.node = id;
    const inside = document.createElement('span');
    inside.textContent = node.name;
    const status = document.createElement('small');
    if (node.needs) {
      marker.classList.add('garden');
      status.textContent = '0/' + node.needs;
      inside.append(status);
    } else if (node.options) {
      if (node.loss) {
        status.textContent = '−1';
        inside.append(status);
      }
      marker.type = 'button';
      marker.setAttribute('aria-label', node.name);
      marker.addEventListener('click', () => focusGate(id));
    } else if (node.drain) {
      marker.classList.add('drain');
    }
    marker.append(inside);
    elements.append(marker);
    markers[id] = { marker, status };
  }
  $('markers').replaceChildren(elements);
}

function focusGate(id) {
  if (mode !== 'planning' && mode !== 'failed') return;
  prepareRetry();
  sound.wake();
  sound.cue('select');
  selected = id;
  render();
}

function prepareRetry() {
  if (mode !== 'failed') return;
  mode = 'planning';
  $('release').innerHTML = 'Release water <span aria-hidden="true">↓</span>';
  $('water').textContent = level.supply;
  $('feedback').hidden = true;
  view.clearWater();
  for (const [id, node] of Object.entries(level.nodes)) if (node.needs) feedGarden(id, 0);
}

function setDirection(optionIndex) {
  prepareRetry();
  if (mode !== 'planning') return;
  sound.wake();
  sound.cue('gate');
  selections[selected] = optionIndex;
  renderGates();
}

function renderGates() {
  view.showGates(selections, selected);
  for (const id of Object.keys(selections)) {
    markers[id].marker.setAttribute('aria-pressed', id === selected);
    markers[id].marker.disabled = mode === 'running' || mode === 'passed' || mode === 'ending';
  }
  for (const [i, button] of Array.from($('options').children).entries()) {
    button.setAttribute('aria-pressed', selections[selected] === i);
    button.disabled = mode === 'running' || mode === 'passed' || mode === 'ending';
  }
}

function render() {
  const node = level.nodes[selected];
  $('panel-label').textContent = mode === 'passed' ? 'Waterway restored' : node.loss ? 'Leaking gate' : 'Gate';
  $('panel-title').textContent = mode === 'passed' ? level.name : node.name;
  $('instruction').textContent = mode === 'passed' ? 'The beds are watered. Continue to the next terrace.' : level.hint;
  $('options').replaceChildren(...node.options.map((option, i) => {
    const button = document.createElement('button');
    button.className = 'option';
    button.type = 'button';
    button.textContent = option.label;
    const detail = document.createElement('small');
    const drops = option.to.map(id => slope(level, selected, id));
    const uphill = drops.some(drop => drop <= 0);
    if (uphill) button.classList.add('uphill');
    detail.textContent = option.to.length > 1 ? 'Half to each side' : `${drops[0] > 0 ? '↓ Drop' : '↑ Rise'} ${Math.abs(drops[0]).toFixed(1)} m`;
    button.append(detail);
    button.addEventListener('click', () => setDirection(i));
    return button;
  }));
  document.querySelectorAll('.steps li').forEach((step, i) => {
    step.classList.toggle('active', i === index && mode !== 'ending');
    step.classList.toggle('complete', i < index || (i === index && ['passed', 'ending'].includes(mode)));
  });
  $('release').disabled = mode === 'running';
  $('release').innerHTML = ({
    running: 'Water is flowing <span aria-hidden="true">↓</span>',
    passed: 'Next terrace <span aria-hidden="true">→</span>',
    failed: 'Release again <span aria-hidden="true">↓</span>',
  }[mode] || 'Release water <span aria-hidden="true">↓</span>');
  $('reset').disabled = mode === 'running';
  renderGates();
}

function announce(message, tone = 'normal', duration = 3) {
  $('feedback').textContent = message;
  $('feedback').dataset.tone = tone;
  $('feedback').hidden = false;
  feedbackUntil = performance.now() + duration * 1000;
}

function feedGarden(id, amount) {
  const node = level.nodes[id];
  markers[id].marker.classList.toggle('wet', amount >= node.needs);
  markers[id].status.textContent = Math.min(amount, node.needs) + '/' + node.needs;
  view.waterAt(id, amount);
}

function releaseWater() {
  if (mode === 'passed') { begin(index + 1); return; }
  if (mode === 'running' || mode === 'ending') return;
  prepareRetry();
  sound.wake();
  sound.cue('release');
  sound.setNoise(true);
  view.waterAt('S', 0);
  $('water').textContent = 0;
  mode = 'running';
  simulation = { ...traceWater(level, selections), start: performance.now(), triggered: new Set(), rejected: null, loss: false };
  render();
}

function updateWater(now) {
  const elapsed = (now - simulation.start) / 1000;
  view.drawWater(simulation.paths, elapsed);
  for (const path of simulation.paths) {
    if (!path.blocked || elapsed < path.end || simulation.triggered.has(path)) continue;
    simulation.triggered.add(path);
    simulation.rejected = path;
    announce(`Water backed up at ${level.nodes[path.from].name}. ${level.nodes[path.to].name} is uphill.`, 'warning');
    sound.cue('block');
  }
  for (const event of simulation.events) {
    if (elapsed < event.time || simulation.triggered.has(event)) continue;
    simulation.triggered.add(event);
    const node = level.nodes[event.id];
    if (node.needs) {
      feedGarden(event.id, event.amount);
      sound.cue(event.amount >= node.needs ? 'grow' : 'select');
    } else if (node.drain || node.loss) {
      simulation.loss = true;
      announce(node.loss ? 'The Lower Run lost 1 drop through a crack.' : `${event.amount} ${event.amount === 1 ? 'drop drained' : 'drops drained'} through the spillway.`, 'warning');
      sound.cue('leak');
    }
  }
  if (elapsed < simulation.duration) return;
  sound.setNoise(false);
  if (!simulation.won) {
    mode = 'failed';
    const reason = simulation.rejected;
    const why = reason ? `${level.nodes[reason.to].name} is uphill. Water could not reach it.` : simulation.loss ? 'Some water was lost before the beds could fill.' : 'One or more beds still need water.';
    announce(why + ' Adjust the gates and try again.', 'warning', 7);
    sound.cue('fail');
    render();
  } else if (index === levels.length - 1) {
    showEnding(true);
  } else {
    mode = 'passed';
    announce('The beds are full.');
    sound.cue('win');
    render();
    remember();
  }
  simulation = null;
}

function showEnding(withSound) {
  mode = 'ending';
  view.finish();
  $('feedback').hidden = true;
  $('ending').hidden = false;
  game.classList.add('finished');
  if (withSound) sound.cue('finale');
  render();
  remember();
}

function angleLabel(value) {
  const side = Math.abs(value - 0.14) > 0.35;
  $('angle').innerHTML = side ? 'Front view <span aria-hidden="true">↙</span>' : 'Side view <span aria-hidden="true">↗</span>';
}

$('viewport').addEventListener('pointerdown', event => {
  if (event.target.closest('button') || drag) return;
  sound.wake();
  drag = { pointer: event.pointerId, previous: event.clientX };
  event.target.setPointerCapture(event.pointerId);
});
$('viewport').addEventListener('pointermove', event => {
  if (drag?.pointer !== event.pointerId) return;
  angleLabel(view.rotate((event.clientX - drag.previous) * 0.012));
  drag.previous = event.clientX;
});
for (const type of ['lostpointercapture', 'pointerup', 'pointercancel']) {
  $('viewport').addEventListener(type, event => { if (drag?.pointer === event.pointerId) drag = null; });
}
$('angle').addEventListener('click', () => {
  sound.wake();
  sound.cue('select');
  angleLabel(view.sideView());
});
$('sound').addEventListener('click', () => {
  soundOn = sound.toggle();
  updateSoundButton();
  remember();
});
$('release').addEventListener('click', releaseWater);
$('reset').addEventListener('click', () => {
  sound.wake();
  sound.cue('select');
  begin(index);
});
$('replay').addEventListener('click', () => {
  sound.wake();
  sound.cue('gate');
  begin(0);
});
updateSoundButton();
begin(index, save.finished === true && index === levels.length - 1);

let lastTime = performance.now();
function frame(now) {
  if (simulation) updateWater(now);
  if (!$('feedback').hidden && now >= feedbackUntil) $('feedback').hidden = true;
  const delta = Math.min((now - lastTime) / 1000, 0.09);
  lastTime = now;
  view.frame(now / 1000, delta, (id, x, y) => {
    const element = markers[id].marker;
    element.style.left = x.toFixed(1) + 'px';
    element.style.top = y.toFixed(1) + 'px';
  });
  sound.tick();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
