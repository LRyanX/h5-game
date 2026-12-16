// 5 个任务。敌人 [x, z, 标记]：s = 冰盾（只有雷击能破）、d = 会躲召回线、b = 冰巨人王。
// hammers = 可扔次数；par = 三星所需次数。
export const LEVELS = [
  { name: 'Bridge Line', hammers: 3, par: 2, tip: null, pillars: [],
    enemies: [[0, -5.6], [0.05, -7.1], [-0.05, -8.6], [-1.7, -7.4], [-1.2, -9.6]] },
  { name: 'Ice Pillars', hammers: 4, par: 2, tip: 'Pillars stop the hammer. Go around!', pillars: [[-0.75, -5.4], [0.75, -5.4]],
    enemies: [[0, -8.0], [0, -10.2], [-1.85, -8.4], [1.85, -8.6], [1.2, -10.8]] },
  { name: 'Thunder Shields', hammers: 3, par: 2, tip: 'Every hit charges the bolt. Full = Thunder!', pillars: [],
    enemies: [[-1.4, -5.8], [-0.7, -7.2], [0.0, -8.6], [1.5, -6.4], [1.9, -8.2], [-0.3, -11.0, 's'], [0.5, -11.4, 's']] },
  { name: 'Wary Giants', hammers: 4, par: 3, tip: 'They dodge the recall line. Be quick!', pillars: [],
    enemies: [[-1.6, -6.0, 'd'], [1.6, -6.2, 'd'], [-0.7, -8.0, 'd'], [0.8, -8.4, 'd'], [0, -10.4, 'd'], [1.8, -10.2, 'd']] },
  { name: 'Frost Giant King', hammers: 5, par: 4, tip: 'Thunder hits the King hardest!', bossHp: 6, pillars: [[-1.3, -5.2], [1.3, -5.2]],
    enemies: [[0, -11.0, 'b'], [-1.6, -7.2], [1.6, -7.2], [-0.6, -8.4], [0.6, -8.4], [1.9, -9.8, 's']] }
];
