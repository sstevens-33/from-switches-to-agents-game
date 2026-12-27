// Makes src/sim/readyNet.ts: the network a player gets if they have not trained their own.
// Run with: node scripts/ready-net.ts
import { writeFileSync } from 'node:fs';
import { Net, dice, lessons, pack, tickets } from '../src/sim/letters.ts';

const roll = dice(2020);
const net = new Net(roll);
const data = lessons(tickets(1500, 5, 0).map((t) => t.meant));
for (const [count, step] of [[8000, 0.3], [8000, 0.1], [6000, 0.03]] as const) for (let i = 0; i < count; i++) net.lesson(data, roll, step);
writeFileSync(
  new URL('../src/sim/readyNet.ts', import.meta.url),
  `// Made by scripts/ready-net.ts: the same small network, trained for longer on 1,500 tidy tickets.\nexport const READY_NET =\n  '${pack(net)}';\n`,
);
