// Coordinates are x, elevation, z. A weir must be strictly below its inlet.
export const levels = [
  {
    name: '初露台', supply: 3,
    hint: '拨动初露闸，把水送给低处的松苗。',
    nodes: {
      S: { name: '蓄水池', at: [-0.7, 5.6, -4.75], outlet: 'A' },
      A: { name: '初露闸', at: [0, 4.05, -0.7], options: [
        { label: '岩脊', to: ['D'] }, { label: '松苗', to: ['L'] },
      ] },
      D: { name: '岩脊', at: [-2.25, 5.05, 2.55], drain: true },
      L: { name: '松苗', at: [2.05, 1.95, 4.35], needs: 3 },
    },
  },
  {
    name: '双生阶', supply: 6,
    hint: '两片苗圃各需 3 滴。点场景里的闸门调整水路。',
    nodes: {
      S: { name: '蓄水池', at: [0.15, 6.2, -5.3], outlet: 'A' },
      A: { name: '分水闸', at: [0.05, 5.05, -2.75], options: [
        { label: '西渠', to: ['B'] }, { label: '均分', to: ['B', 'C'] }, { label: '东渠', to: ['C'] },
      ] },
      B: { name: '西闸', at: [-2.35, 3.55, 0.7], options: [
        { label: '泄口', to: ['D'] }, { label: '岩松', to: ['L'] },
      ] },
      C: { name: '东闸', at: [2.15, 4.25, 0.8], options: [
        { label: '雾杉', to: ['R'] }, { label: '泄口', to: ['D'] },
      ] },
      D: { name: '泄口', at: [0, 2.85, 2.8], drain: true },
      L: { name: '岩松', at: [-2.55, 1.7, 5], needs: 3 },
      R: { name: '雾杉', at: [2.45, 1.9, 5.2], needs: 3 },
    },
  },
  {
    name: '回声峡', supply: 8,
    hint: '两片苗圃各需 3 滴。低渠会渗掉 1 滴，侧视可看清交错的水道。',
    nodes: {
      S: { name: '蓄水池', at: [0, 7.1, -5.2], outlet: 'A' },
      A: { name: '顶闸', at: [0, 6.35, -2.85], options: [
        { label: '西渠', to: ['B'] }, { label: '均分', to: ['B', 'C'] }, { label: '东渠', to: ['C'] },
      ] },
      B: { name: '西闸', at: [-2.1, 4.3, 0.1], options: [
        { label: '高圃', to: ['L'] }, { label: '低渠', to: ['M'] },
      ] },
      C: { name: '东闸', at: [2.25, 5.7, 0.45], options: [
        { label: '低圃', to: ['R'] }, { label: '高圃', to: ['L'] },
      ] },
      M: { name: '低渠', at: [0, 3.3, 2.75], loss: 1, options: [
        { label: '泄口', to: ['D'] }, { label: '低圃', to: ['R'] },
      ] },
      D: { name: '泄口', at: [-0.1, 2.5, 5.6], drain: true },
      L: { name: '高圃', at: [-2.35, 4.9, 4.3], needs: 3 },
      R: { name: '低圃', at: [2.45, 1.85, 5.55], needs: 3 },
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
