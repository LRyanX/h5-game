// Coordinates are x, elevation, z. A weir must be strictly below its inlet.
export const levels = [
  {
    name: 'Dew Terrace', supply: 3,
    hint: 'Turn the Dew Gate to send water down to the pine seedlings.',
    nodes: {
      S: { name: 'Reservoir', at: [-0.7, 5.6, -4.75], outlet: 'A' },
      A: { name: 'Dew Gate', at: [0, 4.05, -0.7], options: [
        { label: 'Ridge', to: ['D'] }, { label: 'Pine Bed', to: ['L'] },
      ] },
      D: { name: 'Ridge', at: [-2.25, 5.05, 2.55], drain: true },
      L: { name: 'Pine Bed', at: [2.05, 1.95, 4.35], needs: 3 },
    },
  },
  {
    name: 'Twin Terraces', supply: 6,
    hint: 'Each bed needs 3 drops. Tap a gate in the gorge to change its outlet.',
    nodes: {
      S: { name: 'Reservoir', at: [0.15, 6.2, -5.3], outlet: 'A' },
      A: { name: 'Split Gate', at: [0.05, 5.05, -2.75], options: [
        { label: 'West Run', to: ['B'] }, { label: 'Split Evenly', to: ['B', 'C'] }, { label: 'East Run', to: ['C'] },
      ] },
      B: { name: 'West Gate', at: [-2.35, 3.55, 0.7], options: [
        { label: 'Spillway', to: ['D'] }, { label: 'Rock Pine', to: ['L'] },
      ] },
      C: { name: 'East Gate', at: [2.15, 4.25, 0.8], options: [
        { label: 'Mist Fir', to: ['R'] }, { label: 'Spillway', to: ['D'] },
      ] },
      D: { name: 'Spillway', at: [0, 2.85, 2.8], drain: true },
      L: { name: 'Rock Pine', at: [-2.55, 1.7, 5], needs: 3 },
      R: { name: 'Mist Fir', at: [2.45, 1.9, 5.2], needs: 3 },
    },
  },
  {
    name: 'Echo Gorge', supply: 8,
    hint: 'Each bed needs 3 drops. The Lower Run loses 1 drop. Use Side view to see the crossing.',
    nodes: {
      S: { name: 'Reservoir', at: [0, 7.1, -5.2], outlet: 'A' },
      A: { name: 'Summit Gate', at: [0, 6.35, -2.85], options: [
        { label: 'West Run', to: ['B'] }, { label: 'Split Evenly', to: ['B', 'C'] }, { label: 'East Run', to: ['C'] },
      ] },
      B: { name: 'West Gate', at: [-2.1, 4.3, 0.1], options: [
        { label: 'Upper Bed', to: ['L'] }, { label: 'Lower Run', to: ['M'] },
      ] },
      C: { name: 'East Gate', at: [2.25, 5.7, 0.45], options: [
        { label: 'Lower Bed', to: ['R'] }, { label: 'Upper Bed', to: ['L'] },
      ] },
      M: { name: 'Lower Run', at: [0, 3.3, 2.75], loss: 1, options: [
        { label: 'Spillway', to: ['D'] }, { label: 'Lower Bed', to: ['R'] },
      ] },
      D: { name: 'Spillway', at: [-0.1, 2.5, 5.6], drain: true },
      L: { name: 'Upper Bed', at: [-2.35, 4.9, 4.3], needs: 3 },
      R: { name: 'Lower Bed', at: [2.45, 1.85, 5.55], needs: 3 },
    },
  },
];

export function slope(level, from, to) {
  return Math.round((level.nodes[from].at[1] - level.nodes[to].at[1]) * 100) / 100;
}

export function traceWater(level, selections) {
  const arrival = { S: level.supply };
  const paths = [];
  const events = [];
  const timing = { S: 0 };
  const descending = Object.keys(level.nodes).sort((a, b) => slope(level, b, a));
  for (const id of descending) {
    const node = level.nodes[id];
    const amount = arrival[id] || 0;
    if (!amount) continue;
    const start = timing[id];
    if (node.needs || node.drain || node.loss) events.push({ id, amount, time: start });
    const targets = node.options?.[selections[id]].to || (node.outlet ? [node.outlet] : []);
    const remaining = Math.max(0, amount - (node.loss || 0));
    targets.forEach((to, index) => {
      const drops = Math.floor(remaining / targets.length) + Number(index < remaining % targets.length);
      if (!drops) return;
      const blocked = slope(level, id, to) <= 0;
      const end = start + (blocked ? 0.75 : 1.05);
      paths.push({ from: id, to, drops, blocked, start, end });
      if (blocked) return;
      arrival[to] = (arrival[to] || 0) + drops;
      timing[to] = Math.max(timing[to] || 0, end);
    });
  }
  const gardens = Object.entries(level.nodes).filter(([, node]) => node.needs);
  return {
    paths, events,
    duration: Math.max(0, ...paths.map(path => path.end)) + 0.75,
    won: gardens.every(([id, node]) => arrival[id] >= node.needs),
  };
}
