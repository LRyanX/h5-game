export const bands = { high: 5.68, mid: 3.48, low: 1.53 };
export const floor = -0.15;
export const roof = 8.2;
export const hull = { length: 1.06, height: 0.62 };
export const course = [
  { id: 'reef', kind: 'gate', distance: 13, band: 'high', opening: 2.22, label: 'Upper clearance' },
  { id: 'recorder-a', kind: 'scan', distance: 25, band: 'mid', label: 'Recorder A' },
  { id: 'pump', kind: 'gate', distance: 41, band: 'low', sliding: true, opening: 2.3, label: 'Pump shutter' },
  { id: 'recorder-b', kind: 'scan', distance: 51, band: 'low', label: 'Recorder B' },
  { id: 'lock', kind: 'gate', distance: 64, band: 'high', opening: 2.12, label: 'Upper clearance' },
  { id: 'dock', kind: 'dock', distance: 76, band: 'mid', label: 'Recovery dock' },
];
const fullDrive = 3.5;
const scanDuration = 1.2;
const toward = (value, target, step) => value + Math.sign(target - value) * Math.min(step, Math.abs(target - value));

export function slotY(gate, elapsed) {
  if (!gate.sliding) return bands[gate.band];
  // The shutter rests at each band long enough for the whole hull to pass.
  const phase = ((elapsed + 0.8) % 8.6) / 8.6;
  const factor = phase < 0.32 ? 0 : phase < 0.5 ? (phase - 0.32) / 0.18 : phase < 0.82 ? 1 : (1 - phase) / 0.18;
  const eased = factor * factor * (3 - 2 * factor);
  return bands.low + (bands.high - bands.low) * eased;
}

export function fits(y, center, opening) {
  return Math.abs(y - center) + hull.height <= opening / 2;
}

export function newDive(checkpoint = 0) {
  const spawn = checkpoint === 2 ? { distance: 51.85, event: 4, band: 'low' }
    : checkpoint === 1 ? { distance: 25.85, event: 2, band: 'mid' }
    : { distance: 1.3, event: 0, band: 'mid' };
  return { ...spawn, checkpoint, time: 0, y: bands[spawn.band], speed: 0, drive: false, mode: 'ready', scan: 0, lastWindow: '', warned: false };
}

export function toggleDrive(state) {
  if (state.mode === 'ready') state.drive = !state.drive;
}

export function changeBand(state, band) {
  if (state.mode === 'ready' || state.mode === 'scan') state.band = band;
}

export function advance(state, dt, emit) {
  if (state.mode === 'lost' || state.mode === 'won') return;
  state.time += dt;
  const objective = course[state.event];
  state.y = toward(state.y, bands[state.band], 2.65 * dt);
  const remaining = objective.distance - state.distance;
  if (objective.sliding && remaining < 11) {
    const center = slotY(objective, state.time);
    const openBand = ['high', 'low'].find(key => fits(bands[key], center, objective.opening)) || 'between';
    if (openBand !== state.lastWindow) {
      state.lastWindow = openBand;
      if (openBand !== 'between') emit('window');
    }
  }

  if (state.mode === 'scan') {
    if (Math.abs(state.y - bands[objective.band]) > 0.24) {
      state.scan = 0;
      return;
    }
    if (state.scan === 0) emit('scan');
    state.scan += dt;
    if (state.scan < scanDuration) return;
    if (objective.kind === 'dock') {
      state.mode = 'won';
      emit('docked');
    } else {
      state.checkpoint++;
      state.distance = objective.distance + 0.85;
      state.event++;
      state.scan = 0;
      state.warned = false;
      state.mode = 'ready';
      emit('stored');
    }
    return;
  }

  state.speed = toward(state.speed, state.drive ? fullDrive : 0, (state.drive ? 4.9 : 9) * dt);
  const next = state.distance + state.speed * dt;
  if (objective.kind !== 'gate') {
    if (next >= objective.distance) {
      state.distance = objective.distance;
      state.speed = 0;
      state.drive = false;
      state.mode = 'scan';
      emit('arrival');
      return;
    }
  } else {
    const enter = objective.distance - hull.length;
    const exit = objective.distance + hull.length;
    const clear = fits(state.y, slotY(objective, state.time), objective.opening);
    if (state.drive && !clear && remaining < 5.1 && !state.warned) {
      state.warned = true;
      emit('warning');
    }
    if (next >= enter && state.distance <= exit && !clear) {
      state.distance = Math.max(state.distance, enter);
      state.speed = 0;
      state.drive = false;
      state.mode = 'lost';
      emit('hit');
      return;
    }
    if (next > exit) {
      state.event++;
      state.warned = false;
      emit('passed');
    }
  }
  state.distance = next;
}
