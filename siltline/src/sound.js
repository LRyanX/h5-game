const tune = [45, 52, 55, 57, 52, 60, 50, 55, 57, 62, 55, 52];
const frequency = note => 440 * 2 ** ((note - 69) / 12);
const phrases = {
  band: [61], drive: [43, 51], brake: [50, 43], window: [71, 78], warning: [53, 48],
  hit: [35, 30], passed: [62, 66], arrival: [52], scan: [74, 77],
  stored: [57, 64, 69, 73], docked: [45, 52, 57, 61, 64, 69],
};

export function soundtrack(muted) {
  let context;
  let master;
  let music;
  let motor;
  let motorSpeed;
  let next = 0;
  let noteIndex = 0;
  let mutedNow = muted;
  let alternatePitch = 0;

  function wake() {
    if (mutedNow) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      music = context.createGain();
      master.gain.value = 0.73;
      music.gain.value = 0.62;
      music.connect(master).connect(context.destination);

      const water = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const data = water.getChannelData(0);
      let random = 48591;
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
        brown = brown * 0.965 + (random / 2147483648 - 1) * 0.11;
        data[i] = brown;
      }
      const ocean = context.createBufferSource();
      ocean.buffer = water;
      ocean.loop = true;
      const current = context.createBiquadFilter();
      current.type = 'lowpass';
      current.frequency.value = 212;
      const currentGain = context.createGain();
      currentGain.gain.value = 0.22;
      ocean.connect(current).connect(currentGain).connect(master);
      ocean.start();
      const screw = context.createOscillator();
      screw.type = 'triangle';
      motorSpeed = screw.frequency;
      motorSpeed.value = 36;
      motor = context.createGain();
      motor.gain.value = 0.001;
      screw.connect(motor).connect(master);
      screw.start();
      next = context.currentTime + 0.1;
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  }

  function tone(target, note, time, volume, length, waveform = 'sine') {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = frequency(note);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.05);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    oscillator.connect(envelope).connect(target);
    oscillator.start(time);
    oscillator.stop(time + length + 0.025);
  }

  function cue(name, pan = 0, low = false) {
    if (mutedNow || !context) return;
    const t = context.currentTime + 0.013;
    const lane = context.createStereoPanner();
    lane.pan.value = Math.max(-1, Math.min(1, pan));
    lane.connect(master);
    const lowWindow = low && name === 'window' ? -12 : 0;
    const bass = name === 'hit' || name === 'warning';
    const finale = name === 'docked';
    phrases[name].forEach((note, i) => tone(lane, note + lowWindow, t + i * (finale ? 0.12 : 0.075), name === 'band' ? 0.06 : 0.135, finale ? 1.3 : 0.38, bass ? 'triangle' : 'sine'));
    setTimeout(() => lane.disconnect(), 2500);
    if (['hit', 'warning', 'window', 'scan', 'stored'].includes(name)) {
      music.gain.cancelScheduledValues(t);
      music.gain.setTargetAtTime(0.26, t, 0.027);
      music.gain.setTargetAtTime(0.62, t + 0.32, 0.12);
    }
    if (name === 'stored') alternatePitch += 2;
  }

  function update(speed) {
    if (mutedNow || context?.state !== 'running') return;
    const t = context.currentTime;
    motor.gain.setTargetAtTime(0.002 + speed * 0.014, t, 0.075);
    motorSpeed.setTargetAtTime(36 + speed * 14, t, 0.075);
    if (next < t - 0.25) next = t + 0.12;
    if (next > t + 0.11) return;
    const midi = tune[noteIndex % tune.length] + alternatePitch;
    tone(music, midi, next, 0.085, 1.6, noteIndex % 3 === 0 ? 'triangle' : 'sine');
    if (noteIndex % 4 === 0) tone(music, midi - 12, next, 0.076, 2.6);
    next += 0.71;
    noteIndex++;
  }

  function setMuted(nextMuted) {
    mutedNow = nextMuted;
    wake();
    if (master) master.gain.setTargetAtTime(mutedNow ? 0 : 0.73, context.currentTime, 0.04);
  }
  return { wake, cue, update, setMuted };
}
