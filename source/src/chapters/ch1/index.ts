import { circuitActivity, dialActivity, savedWires, type CircuitPuzzle } from '../../board/activity';
import type { ChapterDef, StepDef } from '../../engine/types';
import { disc, rect, text } from '../../engine/pixel';
import { toBits, toNumber } from '../../sim/circuit';
import * as c from './circuits';
import { CAST, drawShop, drawLoaf } from './shop';

const wire = (puzzle: CircuitPuzzle): StepDef['create'] => (context) => circuitActivity(context, puzzle);

/** Loaves appear in rows of 1, 2, 4 and 8, one row for each switch. */
const count: StepDef['create'] = (context) => {
  const seen = new Set<string>();
  return dialActivity(context, {
    circuit: c.countBoard,
    targets: [3, 6, 11].map((n) => ({ label: `${n} loaves`, set: toBits(c.COUNT_BITS, n) })),
    read: (on) => {
      const n = toNumber(c.COUNT_BITS, on);
      return `${n} ${n === 1 ? 'loaf' : 'loaves'}`;
    },
    paint: (ctx, board) => {
      const { on } = board.reading;
      const { dark, mid, metal, light } = c.THEME;
      rect(ctx, metal, 158, 22, 150, 118);
      rect(ctx, mid, 160, 24, 146, 114);
      rect(ctx, dark, 163, 27, 140, 108);
      c.COUNT_BITS.forEach((id, place) => {
        if (on[id]) seen.add(id);
        const label = seen.has(id) ? String(2 ** place) : '?';
        text(ctx, light, label, c.countBoard.parts[place * 2]!.x + 9, 126, { align: 'center' });
        for (let i = 0; i < 2 ** place; i++) {
          const [x, y] = [167 + i * 17, 32 + place * 26];
          if (on[id]) drawLoaf(ctx, x, y);
          else if (seen.has(id)) disc(ctx, mid, x + 6, y + 9, 1);
        }
      });
      text(ctx, light, String(toNumber(c.COUNT_BITS, on)), 233, 146, { scale: 3, align: 'center' });
    },
  });
};

const order: StepDef['create'] = (context) => {
  const built = savedWires(c.chain.circuit, context.store.data.creations['1.chain']);
  const { rolls, loaves } = c.PENN_ORDER;
  const own = context.store.data.puzzles['1.chain']?.solved && built.length;
  return dialActivity(context, {
    circuit: c.chain.circuit,
    wires: own ? built : c.chain.solution,
    targets: [
      { label: `A: ${rolls} rolls`, set: toBits(c.A8, rolls), reply: `That's the rolls. Now set B to the ${loaves} loaves.` },
      { label: `B: ${loaves} loaves`, set: { ...toBits(c.A8, rolls), ...toBits(c.B8, loaves) } },
    ],
    read: (on) => `${toNumber(c.A8, on)} + ${toNumber(c.B8, on)} = ${toNumber(c.S8, on)}`,
    workshop: c.WORKSHOP,
    paint: c.margin8,
  });
};

export const chapter1: ChapterDef = {
  id: '1',
  title: 'The switch that switches',
  year: '1937',
  idea: 'How switches make decisions, and how decisions make arithmetic.',
  theme: c.THEME,
  cast: CAST,
  mentor: 'ida',
  scene: drawShop,
  beats: [
    { id: 'title', kind: 'title' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'penn', text: "Ida! 57 rolls and 75 loaves for the school. I made it 122. They're ten short, and they're furious." },
        { who: 'ida', text: "Your oven is fine, Penn. It's your sums that are burnt." },
        { who: 'ida', text: 'This is my new apprentice. Between us, I think we can build something that adds.' },
      ],
    },
    { id: 'lamp', kind: 'puzzle', puzzle: 'lamp' },
    {
      id: 'awake',
      kind: 'scene',
      lines: [
        { who: 'ida', text: 'Lamp on means yes. Lamp off means no. Go on, ask it something.' },
        { who: 'penn', text: 'Can it add?' },
        { who: 'relay', text: 'No.' },
      ],
    },
    { id: 'gates', kind: 'puzzle', puzzle: 'gates' },
    {
      id: 'decide',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Both. Either. Not.' },
        { who: 'penn', text: "Lovely. But my order isn't a yes or a no. It's a number." },
        { who: 'ida', text: 'Patience. First I want one part we can make by the hundred.' },
      ],
    },
    { id: 'nand', kind: 'puzzle', puzzle: 'nand' },
    {
      id: 'numbers',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'One part. Every decision.' },
        { who: 'ida', text: 'Now, numbers. You count on ten fingers. Relay only has on and off.' },
      ],
    },
    { id: 'count', kind: 'puzzle', puzzle: 'count' },
    {
      id: 'carry-why',
      kind: 'scene',
      lines: [
        { who: 'penn', text: "One and one is two. Splendid. That's 130 short of my order." },
        { who: 'ida', text: 'Where did you go wrong on paper, Penn?' },
        { who: 'penn', text: 'Seven and five is twelve. Write the 2 and... ah. I never carried the one.' },
      ],
    },
    { id: 'carry', kind: 'puzzle', puzzle: 'carry' },
    {
      id: 'use',
      kind: 'scene',
      lines: [
        { who: 'relay', text: '132.' },
        { who: 'penn', text: 'Not 122! Ten more in the oven, then. And what about Thursday?' },
        { who: 'ida', text: 'Write this one down first. Touch those switches and the answer is gone.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'Relay has earned a proper case. Will you do the honours?' }, label: 'Fit the adder' },
      lines: [
        { who: 'relay', text: 'I can add. What was the first number?' },
        { who: 'ida', text: "It can't remember. That's a job for the next apprentice." },
        { who: 'ida', text: 'Your first switch stays outside the case. Whatever Relay becomes, a hand can always reach it.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'lamp',
      title: 'One switch, one lamp',
      steps: [
        {
          id: '1.loop',
          title: 'Light the lamp',
          goal: 'Light the lamp with the switch. Drag from one brass screw to another to add a wire.',
          line: { who: 'ida', text: 'A battery, a switch and a lamp. Wires go on the brass screws. Point at anything to see what it is.' },
          meet: { parts: ['battery', 'S', 'lamp'] },
          hints: [
            "Look at the lamp's two screws. Each one needs a path to the battery.",
            'Current only flows in a full circle: out of plus, through everything, back into minus.',
            'Join battery plus to the switch, the switch to the lamp, and the lamp to battery minus.',
          ],
          done: { title: 'A circuit', text: 'Current flows only when the loop is closed. A switch is a gap you control.' },
          parts: ['switch'],
          create: wire(c.loop),
        },
        {
          id: '1.relay',
          title: 'Light the big sign',
          goal: "Light the big sign with the small switch. The sign takes more current than that switch can carry.",
          line: { who: 'ida', text: 'Now the sign. It needs far more current than your little switch can take.' },
          meet: {
            parts: ['R'],
            demo: {
              ask: { who: 'ida', text: 'This is new. At the bottom is a coil of wire. Above it is a springy arm. Send some current through the coil.' },
              label: 'Send current',
              shows: { who: 'ida', text: 'Current makes the coil a magnet, so it pulls the arm onto ON. Stop the current, and the arm springs back.' },
            },
          },
          hints: [
            'There are two separate jobs here: moving the arm, and feeding the sign.',
            "Let the small switch power only the coil. The sign's current can go through the arm instead.",
            'Plus to the switch, switch to the coil. Then plus to ARM, and ON to the sign.',
          ],
          done: { title: 'A relay', text: 'A small current moves a switch that carries a bigger one. A switch, switching a switch.' },
          parts: ['relay'],
          create: wire(c.relay),
        },
      ],
    },
    {
      id: 'gates',
      title: 'Both, either, not',
      steps: [
        {
          id: '1.and',
          title: 'Door shut, timer running',
          goal: "Light Penn's oven lamp only when the oven door is shut (A) and the timer is running (B).",
          line: { who: 'ida', text: "These posts are the battery's plus and minus ends. I've wired each switch to its coil. The arms are up to you." },
          meet: { parts: ['plus', 'minus'] },
          hints: [
            'Follow one path from plus to the lamp. Where could it be blocked twice?',
            'If the current must pass through both relays, one after the other, either one can stop it.',
            "Plus to A's ARM. A's ON to B's ARM. B's ON to the lamp.",
          ],
          done: { title: 'Both: AND', text: 'One after the other, both must agree. This is called an AND gate.' },
          create: wire(c.and),
        },
        {
          id: '1.or',
          title: 'Front door or back door',
          goal: 'Light the lamp when the front door (A) or the back door (B) is open, or both.',
          line: { who: 'ida', text: 'Now a lamp in the kitchen, so Penn knows when a customer walks in.' },
          hints: [
            'One path to the lamp is not enough here. How many ways in does the current need?',
            'Give each relay its own path to the lamp, so that neither can block the other.',
            "Plus to both ARMs. Then both ONs to the lamp's left screw.",
          ],
          done: { title: 'Either: OR', text: 'Side by side, one is enough. This is called an OR gate.' },
          create: wire(c.or),
        },
        {
          id: '1.not',
          title: 'Safe to leave',
          goal: 'Make a "safe to leave" lamp: lit when the oven (A) is off, dark when it is on.',
          line: { who: 'ida', text: 'This relay has a second contact, called OFF. Look where the arm rests when nothing is happening.' },
          meet: { parts: ['relayA'] },
          hints: [
            'Which contact is the arm touching right now, with the switch off?',
            'The arm rests on OFF until the coil pulls it away. So OFF is live only while A is off.',
            'Plus to ARM, then OFF to the lamp.',
          ],
          done: { title: 'Not: NOT', text: 'The resting contact turns a yes into a no. This is called a NOT gate.' },
          create: wire(c.not),
        },
      ],
    },
    {
      id: 'nand',
      title: 'One part to build them all',
      steps: [
        {
          id: '1.nand',
          title: 'Dark only for both',
          goal: 'Make a lamp that goes dark only when A and B are both on. Otherwise it stays lit.',
          line: { who: 'ida', text: 'Three kinds of part means three kinds of mistake. I want one part that can become any of them.' },
          hints: [
            'It should light in three rows out of four. That sounds like more than one path.',
            'The lamp needs a path while A is off, and another path while B is off.',
            'Plus to both ARMs. Then both OFFs to the lamp.',
          ],
          done: { title: 'NAND', text: "Not both: NOT AND, or NAND for short. Let's box it up and use it whole." },
          parts: ['nand'],
          create: wire(c.nand),
        },
        {
          id: '1.nand-not',
          title: 'Build NOT',
          goal: 'Use NAND boxes to make NOT: the lamp shows the opposite of A. You may not need them all.',
          line: { who: 'ida', text: 'Your relays are inside these boxes. Inputs on the left, output on the right. Click one to look. 1 is on, 0 is off.' },
          meet: { parts: ['n1', 'n2'] },
          hints: [
            'A NAND listens to two things, but you only have one switch. What could feed the other input?',
            'If both inputs always match, only two cases are left: both off, or both on.',
            'Run A into both inputs of one NAND. Run its output to the lamp.',
          ],
          done: { title: 'NOT, from NAND', text: '"Not both of A and A" is just "not A". One NAND makes a NOT.' },
          parts: ['not'],
          create: wire(c.nandNot),
        },
        {
          id: '1.nand-and',
          title: 'Build AND',
          goal: 'Now make AND: the lamp lights only when A and B are both on.',
          hints: [
            'Try one NAND with A and B, and compare its answers with the ones you want.',
            'Every answer is exactly backwards. You already know how to turn an answer around.',
            'A and B into NAND 1. Its output into both inputs of NAND 2. Then the lamp.',
          ],
          done: { title: 'AND, from NAND', text: 'Turn a NAND upside down and you have AND. Two NANDs.' },
          parts: ['and'],
          create: wire(c.nandAnd),
        },
        {
          id: '1.nand-or',
          title: 'Build OR',
          goal: 'Last one. Make OR: the lamp lights when A or B is on, or both.',
          hints: [
            'OR is dark in only one row: both off. When is a NAND dark?',
            'A NAND is dark when both its inputs are on. So feed it "not A" and "not B".',
            'NAND 1 turns A around, NAND 2 turns B around. Both go into NAND 3, then the lamp.',
          ],
          done: { title: 'OR, from NAND', text: 'NOT, AND and OR, all from one part. Every other decision is made of those.' },
          parts: ['or'],
          create: wire(c.nandOr),
        },
      ],
    },
    {
      id: 'count',
      title: 'Counting on two fingers',
      steps: [
        {
          id: '1.count',
          title: 'Count the loaves',
          goal: 'Each switch puts some loaves on the tray. Set the tray to match each order.',
          line: { who: 'ida', text: 'Flip them one at a time first. Find out what each switch is worth.' },
          testLabel: 'Serve it',
          hints: [
            'Turn on just one switch, count the loaves, then turn it off and try the next.',
            'They are worth 8, 4, 2 and 1. Start with the biggest that fits, then make up the rest.',
            '3 is 2 and 1. 6 is 4 and 2. 11 is 8, 2 and 1.',
          ],
          done: { title: 'Binary', text: 'Each place is worth double the one to its right. With on and off alone you can write any number.' },
          create: count,
        },
        {
          id: '1.half',
          title: 'Add two digits',
          goal: 'Add A and B with the gates you built. The 2s lamp and the 1s lamp together show the answer: 0, 1 or 2.',
          line: { who: 'ida', text: "One and one is two, but there's no digit for two. So the 1s lamp goes out and the 2s lamp comes on." },
          hints: [
            'Take one lamp at a time. The 2s lamp matches a gate you already know.',
            'The 1s lamp wants "A or B, but not both". OR says the first half. NAND says the second.',
            'AND 2 drives the 2s lamp. Feed A and B to OR and to NAND, join those in AND 1, then the 1s lamp.',
          ],
          done: { title: 'A half adder', text: '"One or the other, but not both" is called XOR. With AND beside it, you can add.' },
          parts: ['half'],
          create: wire(c.half),
        },
      ],
    },
    {
      id: 'carry',
      title: 'Carry the one',
      steps: [
        {
          id: '1.full',
          title: 'Add three digits',
          goal: 'Add three things: A, B, and a carry (C) from the column to the right. The answer runs from 0 to 3.',
          line: { who: 'ida', text: 'Two of your half adders, boxed. 1S and 2S are their answers. C is whatever the last column passed along.' },
          meet: { parts: ['half1', 'half2', 'C'] },
          hints: [
            'You have two half adders. One can add A and B. What is left to add?',
            "Add C to the first adder's 1S answer. Then ask when either adder makes a 2.",
            'A, B into adder 1. Its 1S and C into adder 2. 1S to the 1s lamp. Both 2S through OR to the 2s lamp.',
          ],
          done: { title: 'A full adder', text: 'It adds one column and passes the carry on. One of these for each digit is all you need.' },
          parts: ['full'],
          create: wire(c.full),
        },
        {
          id: '1.chain',
          title: 'Join eight adders',
          goal: 'Eight adders, one per column, but none passes its carry. Join them so that the sums come out right.',
          line: { who: 'ida', text: "Each ADD box is your full adder. 57 and 75 should make 132, but it says 114. That's Penn's mistake." },
          meet: { parts: ['add0'] },
          hints: [
            'Each adder has a loose screw on each side. The right one listens. The left one speaks.',
            'On paper you carry to the left. Do the same here, starting with the 1s column on the far right.',
            "Join the left screw of the 1s adder to the right screw of the 2s adder. Then carry on along the row.",
          ],
          done: { title: 'An adding machine', text: "Eight columns, each waiting for its neighbour's carry. It can add any two numbers up to 255 in total." },
          parts: ['adder8'],
          create: wire(c.chain),
        },
        {
          id: '1.order',
          title: "Work out Penn's order",
          goal: "Set Penn's order on the switches: 57 rolls on row A, 75 loaves on row B. The machine does the rest.",
          testLabel: 'Hand it over',
          hints: [
            'The number above each column is what its switches are worth.',
            'Start with the biggest that fits. For 57 that is 32, which leaves 25.',
            '57 is 32, 16, 8 and 1. 75 is 64, 8, 2 and 1.',
          ],
          done: { title: "Penn's order", text: '132. No pencil, no fingers. Just switches switching switches.' },
          create: order,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'xor',
      title: 'Four NANDs, no more',
      steps: [
        {
          id: '1.xor',
          title: 'Build XOR',
          goal: 'Make XOR: lit when A or B is on, but not both. You have exactly four NANDs.',
          line: { who: 'ida', text: 'The 1s lamp in our half adder uses six NANDs for this. Every relay costs me money.' },
          hints: [
            "Start with the row that breaks OR: both on. One NAND already spots it. Use its answer twice.",
            'NAND 1 says "not both". Combine that with A in one NAND, and with B in another.',
            'A, B into 1. A and 1 into 2. 1 and B into 3. Then 2 and 3 into 4, and the lamp.',
          ],
          done: { title: 'XOR in four', text: 'One shared part does two jobs. Fewer parts means cheaper, smaller and faster, then and now.' },
          parts: ['xor'],
          create: wire(c.xor),
        },
      ],
    },
    {
      id: 'subtract',
      title: 'The adder that subtracts',
      steps: [
        {
          id: '1.subtract',
          title: 'Add and subtract',
          goal: 'Make one machine do both. With SUB off it adds. With SUB on it takes B away from A.',
          line: { who: 'ida', text: 'No new machine, please. Trick the adder. An XOR flips a digit when its other input is on.' },
          meet: { parts: ['x0', 'SUB'] },
          hints: [
            'Get plain adding to work first: B has to reach the adders through the XORs.',
            'Flip every digit of B and add 1, and adding it takes B away. The last carry falls off the end.',
            "Each XOR's output to the adder below. SUB to every XOR's right input, and to the 1s adder's carry in.",
          ],
          done: { title: "Two's complement", text: 'Flip the digits and add one: that is how nearly every computer today writes a negative number.' },
          parts: ['subtractor'],
          create: wire(c.subtract),
        },
      ],
    },
  ],
  recap: [
    {
      id: 'one-gate',
      style: 'Explain',
      ask: 'A customer asks how one kind of part could be enough to build a whole computer. What do you say?',
      options: [
        { text: 'NAND is the fastest part there is, so one of them can do the work of all the others in time.', why: 'Speed is not the reason. A slow NAND would still be enough.' },
        { text: 'Wired in different ways, NAND acts as NOT, AND and OR. Those make all the rest.', right: true, why: 'You did it with one, two and three NANDs.' },
        { text: 'Each NAND holds a small copy of every other gate, and picks the one it needs.', why: 'It only ever does one thing. The variety comes from the wiring between them.' },
      ],
    },
    {
      id: 'carry-cost',
      style: 'Choose',
      ask: 'Your adder is a chain: each column waits for the carry before it. A rival uses extra parts to work out the carries early. Which is better?',
      options: [
        { text: 'It depends: the chain is cheaper, the rival answers sooner on long numbers.', right: true, why: 'More parts for less waiting is one of the oldest trades in chip design.' },
        { text: 'The chain, because working out a carry early can now and then give the wrong answer.', why: 'Both are always right. They differ in cost and speed.' },
        { text: 'The rival, because a machine with more parts is always the faster one.', why: 'More parts only help if they remove waiting. They also cost space, power and money.' },
      ],
    },
    {
      id: 'only-bits',
      style: 'Challenge',
      ask: 'A sceptic says: "It only knows on and off. It can\'t really be doing arithmetic." Your reply?',
      options: [
        { text: 'True. The machine looks up the answers in a list that somebody wrote earlier.', why: 'There is no list. Your adder gets sums right that nobody ever stored.' },
        { text: 'True, but it is close enough for most business uses.', why: 'Within its eight columns it is exact, not close.' },
        { text: 'On and off are digits. It adds each column and carries when one is full, just as you do on paper.', right: true, why: 'A carry means "this column is full, so add one to the next". It works in any base.' },
      ],
    },
  ],
  codex: {
    real: [
      'Around 1937, George Stibitz of Bell Labs built a small adder from relays on his kitchen table.',
      'In a thesis from the same year, Claude Shannon showed that switching circuits follow the yes-or-no algebra George Boole published in 1854.',
      'NAND really is enough to build all the logic in a computer.',
    ],
    simplified: [
      'The Switchyard, Ida, Penn and Relay are made up.',
      'Our switches act at once. Real relays need time to move, so a carry takes time to travel down the chain.',
      'Boxed parts hide the battery and return wires. An input with no wire counts as off.',
      'Eight columns stop at 255. A bigger sum loses its last carry.',
      'We chose NAND early for teaching. Relay engineers wired contacts directly, whichever way saved parts.',
    ],
    today: [
      'Transistors do the relay\'s job now: one small signal controls another. The first worked in 1947. The type in most chips today, CMOS, dates from 1963.',
      'A modern chip holds billions of them, still wired into gates like yours.',
    ],
  },
  sayIt: {
    ask: 'How can a pile of switches do arithmetic?',
    model:
      'A switch that controls another switch can make a small decision: both, either, or not. Combine enough of those and you can add two digits, pass the carry along, and repeat for every column.',
    points: ['One switch can control another', 'Together they make decisions (gates)', 'Gates add a column and pass on a carry'],
  },
  parts: {
    switch: 'The first switch',
    relay: 'Relay',
    nand: 'NAND',
    not: 'NOT',
    and: 'AND',
    or: 'OR',
    half: 'Half adder',
    full: 'Full adder',
    adder8: 'The 8-bit adder',
    xor: 'XOR from four NANDs',
    subtractor: 'The adder that subtracts',
  },
};
