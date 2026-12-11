const melody = [48, 55, 60, 62, 60, 55, 53, 57, 62, 64, 62, 57];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

export function createSound(enabled) {
  let on = enabled;
  let context;
  let bus;
  let music;
  let effects;
  let water;
  let noise;
  let nextNote = 0;
  let beat = 0;
  let rushing = false;

  function tone(target, midi, time, volume, length, waveform = 'sine') {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = hz(midi);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.03);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    oscillator.connect(envelope).connect(target);
    oscillator.start(time);
    oscillator.stop(time + length + 0.04);
  }

  function wake() {
    if (!on) return;
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      bus = context.createGain();
      bus.gain.value = 0.72;
      bus.connect(context.destination);
      music = context.createGain();
      effects = context.createGain();
      music.gain.value = 0.61;
      effects.gain.value = 0.86;
      music.connect(bus);
      effects.connect(bus);
      noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const samples = noise.getChannelData(0);
      let seed = 889;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
      const brook = context.createBufferSource();
      const filter = context.createBiquadFilter();
      water = context.createGain();
      brook.buffer = noise;
      brook.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 560;
      filter.Q.value = 0.72;
      water.gain.value = rushing ? 0.18 : 0.052;
      brook.connect(filter).connect(water).connect(bus);
      brook.start();
      nextNote = context.currentTime + 0.16;
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function tick() {
    if (!on || context?.state !== 'running') return;
    const current = context.currentTime;
    if (nextNote < current - 0.25) nextNote = current + 0.1;
    if (nextNote > current + 0.14) return;
    const note = melody[beat % melody.length];
    tone(music, note, nextNote, 0.071, 1.17, 'triangle');
    if (beat % 6 === 0) tone(music, note - 12, nextNote, 0.051, 2.25);
    beat++;
    nextNote += 0.83;
  }

  function cue(name) {
    if (!on || !context) return;
    const time = context.currentTime + 0.012;
    const phrases = {
      select: [71], gate: [57, 66], release: [50, 57, 62], block: [49, 43],
      leak: [61, 54], grow: [67, 71, 74], fail: [60, 55], win: [62, 66, 69, 74], finale: [55, 62, 67, 71, 74, 79],
    };
    const notes = phrases[name];
    notes.forEach((note, index) => tone(effects, note, time + index * (name === 'finale' ? 0.14 : 0.085), name === 'select' ? 0.095 : 0.15, name === 'finale' ? 1.35 : 0.43, name === 'block' ? 'triangle' : 'sine'));
  }

  return {
    wake, tick, cue,
    setNoise(active) {
      rushing = active;
      if (water) water.gain.setTargetAtTime(active ? 0.19 : 0.052, context.currentTime, 0.12);
    },
    toggle() {
      on = !on;
      if (on) wake();
      if (bus) bus.gain.setTargetAtTime(on ? 0.72 : 0, context.currentTime, 0.035);
      return on;
    },
  };
}
