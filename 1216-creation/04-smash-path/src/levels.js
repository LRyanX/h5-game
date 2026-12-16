// 5 missions. Rows listed near -> far; 5 columns (x = -2..2).
// . void  # roof  S start  s cracked start  c cracked roof  G goal  X steel (unbreakable)  2/3 tower (floors above the roof)
export const LEVELS = [
  {
    name: 'First Smash', goal: 'Smash a bridge to the flag', opt: 2, par: 30,
    map: ['..S..', '.##..', '.#2..', '.....', '.....', '..##.', '..#3.', '.....', '.....', '...G.']
  },
  {
    name: 'Order Matters', goal: 'Clear the way, then bridge', opt: 2, par: 42,
    map: ['..S..', '..##.', '..3#.', '...#.', '..2#.', '.....', '..G..']
  },
  {
    name: 'Steel Bones', goal: 'Steel won\'t break - fall around it', opt: 2, par: 40,
    map: ['..S..', '.###.', '.#3X.', '.....', '.....', '..###', '...2#', '.G.X.']
  },
  {
    name: 'Crumbling Roof', goal: 'Move! The roof is collapsing', opt: 2, par: 24,
    map: ['..s..', '.ccc.', '.c3c.', '.....', '.....', '..cc.', '...2.', '.....', '...G.'],
    crumble: { mode: 'start', rows: { 0: 9, 1: 12, 2: 15, 5: 27 } }
  },
  {
    name: 'Final Path', goal: 'Everything at once', opt: 3, par: 58,
    map: ['..S..', '.###.', 'X#3#.', '...#.', '..2#.', '.....', '..cc.', '...3X', '.....', '.....', '...G.'],
    crumble: { mode: 'step', delay: 6.5 }
  }
];
