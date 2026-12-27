import type { ChapterDef } from '../../engine/types';
import * as a from './activities';
import { CAST, drawShop } from './shop';

export const interlude1: ChapterDef = {
  id: 'interlude',
  title: 'The machine on the desk',
  year: '1984',
  idea: 'How a room-sized machine became one chip on a counter, and what happens when you click.',
  theme: a.THEME,
  cast: CAST,
  mentor: 'relay',
  scene: drawShop,
  beats: [
    { id: 'title', kind: 'title' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'penn', text: 'I want one of you on my counter. My staff will point and press. They will not type commands.' },
        { who: 'relay', text: 'I am two rooms of switches.' },
        { who: 'ida', text: 'Change what the switches are made of. The logic you built can stay exactly as it is.' },
      ],
    },
    { id: 'smaller', kind: 'puzzle', puzzle: 'smaller' },
    {
      id: 'shrunk',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Same gates, same orders, same answers. I fit in a bread bin.' },
        { who: 'penn', text: 'Then why do my bakers press the keys and lose half their letters?' },
      ],
    },
    { id: 'click', kind: 'puzzle', puzzle: 'click' },
    {
      id: 'served',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Every press is kept in order and taken to the right window.' },
        { who: 'penn', text: 'Rose types the orders. Albert looks at the oven. Neither had a single lesson.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'It is small enough and quick enough to live out front. Carry it through.' }, label: 'Put it on the counter' },
      lines: [
        { who: 'relay', text: 'One chip, one queue, and a screen full of windows.' },
        { who: 'penn', text: "My daughter has moved to the next town. She wants to send orders to you from there." },
        { who: 'relay', text: 'There is a wire in the wall. I do not know what is on the other end.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'smaller',
      title: 'Smaller, smaller',
      steps: [
        {
          id: 'interlude.swap',
          title: 'Swap the switches',
          goal: 'Rebuild your NAND from transistors. Choose which kind goes in each pair, and how the two are joined.',
          line: { who: 'relay', text: 'A transistor is a switch that nothing moves. Two pairs will do.' },
          hints: [
            'When must OUT reach power, and when must it reach ground? Read the four rows.',
            'OUT is 0 only when A and B are both 1. So both bottom switches must be closed to reach ground.',
            'Top: close on a 0, side by side. Bottom: close on a 1, one after another.',
          ],
          done: { title: 'The same logic', text: 'Four transistors, and the table is unchanged. This pairing, called CMOS, is what today’s chips are made of.' },
          create: a.transistors,
        },
        {
          id: 'interlude.chip',
          title: 'Make it fit',
          goal: 'Your CPU must go on the bakery counter. Choose what to build it from and how, then switch it on and watch the sum.',
          line: { who: 'relay', text: 'Try each. The parts change. See whether the answer does.' },
          testLabel: 'Switch it on',
          hints: [
            'Look at SIZE and POWER as you change each choice.',
            'Relays need moving metal. Transistors can be made side by side on one piece of silicon.',
            'Transistors, as one chip.',
          ],
          done: { title: 'A microprocessor', text: 'A whole CPU on one chip. Smaller parts are nearer and need less power, so they can also run faster.' },
          parts: ['chip'],
          create: a.shrinking,
        },
        {
          id: 'interlude.zoom',
          title: 'Find your first gate',
          goal: 'Look closer and closer, following where the adding is done, until you reach the transistors.',
          line: { who: 'relay', text: 'It all looks new. Look inside.' },
          testLabel: 'I found it',
          hints: [
            'Which part of the machine does the work, rather than showing or keeping it?',
            'Processor, then the adder, then the column that adds the first bits.',
            'Case, processor, adder, 1s column, any NAND.',
          ],
          done: { title: 'All the way down', text: 'Desk, chip, CPU, adder, gate, transistor. Each level is built only from the one below.' },
          create: a.zooming,
        },
      ],
    },
    {
      id: 'click',
      title: 'Answer the click',
      steps: [
        {
          id: 'interlude.interrupt',
          title: 'Hear every press',
          goal: 'The machine is busy adding wages while bakers type and click. Lose none of it, and answer in order.',
          line: { who: 'relay', text: 'You taught me to be interrupted by a timer. A key could do the same.' },
          testLabel: 'Play the morning',
          hints: [
            'What happens to a press the keyboard is still holding when the next arrives?',
            'Collect each press at once, but do not stop to deal with it then. Put it somewhere that holds many.',
            'It interrupts, and the press is added to a queue.',
          ],
          done: { title: 'An event queue', text: 'The interrupt only notes what happened. The program takes events from the line, oldest first.' },
          parts: ['events'],
          create: a.listening,
        },
        {
          id: 'interlude.windows',
          title: 'Reach the right window',
          goal: 'Three windows overlap. Write the rules so that every click and every letter lands where the baker meant it.',
          line: { who: 'relay', text: 'A click comes with a place. A letter does not. Who should get it?' },
          testLabel: 'Play the morning',
          hints: [
            'Watch which window the baker can see under the pointer.',
            'A baker presses what they see, expects it to come forward, and types into what they last chose.',
            'The front window there. It comes to the front. Typing goes to the window last clicked.',
          ],
          done: { title: 'Focus', text: 'The click picks a window and brings it forward. That window has focus, and the keys go to it.' },
          create: a.windowing,
        },
      ],
    },
  ],
  challenges: [],
  recap: [
    {
      id: 'what-changed',
      style: 'Explain',
      ask: 'A customer asks: "What changed when the processor moved onto one chip?"',
      options: [
        { text: 'The logic was redesigned from the start to do a different kind of arithmetic.', why: 'The table stayed the same, and so did the sum.' },
        { text: 'Size, cost, power and speed. The logic it carries out stayed the same.', right: true, why: 'Your NAND was still there, made of four transistors.' },
        { text: 'Only the size. It runs and draws power as before.', why: 'Smaller parts that are closer together also use less power and can switch faster.' },
      ],
    },
    {
      id: 'why-queue',
      style: 'Choose',
      ask: 'A screen freezes its typing while it saves a large file. What design would you ask about?',
      options: [
        { text: 'Note each press in a queue at once, and do slow work separately from answering events.', right: true, why: 'Presses lined up safely, however busy the machine was.' },
        { text: 'Check the keyboard after each slow job finishes.', why: 'Presses that arrive meanwhile can wipe one another.' },
        { text: 'Ask people to type more slowly.', why: 'The machine should keep up with people, not the reverse.' },
      ],
    },
    {
      id: 'click-path',
      style: 'Challenge',
      ask: 'Someone says: "A click just runs the button’s code." What is missing?',
      options: [
        { text: 'Nothing. The mouse is wired to each button.', why: 'One mouse serves every window, so something must choose.' },
        { text: 'The program keeps checking every button in turn, all the time, so that it never misses a single one.', why: 'That wastes the machine and can still miss presses.' },
        { text: 'The press interrupts the machine, joins a queue, and goes to the window under the pointer.', right: true, why: 'You built each link of that chain.' },
      ],
    },
  ],
  codex: {
    real: [
      'Bardeen and Brattain first made a transistor work in December 1947. Atalla and Kahng showed the MOS kind in 1959, and CMOS followed in 1963.',
      'Kilby in 1958 and Noyce in 1959 led to the integrated circuit: many parts made together on one piece.',
      "Intel's first processor on one chip, the 4004 of 1971, held about 2,300 transistors.",
      'In 1965 Gordon Moore predicted that the number of parts on a chip would keep doubling, and in 1975 said about every two years.',
      "Xerox's Alto of 1973 had a mouse and windows on screen. The IBM PC arrived in 1981, and Apple's Macintosh in January 1984.",
    ],
    simplified: [
      'The counts are worked out from our CPU: about 10,500 NANDs, at two relays or four transistors each. Sizes, power and times are rough.',
      'Our memory is made of gates. Real memory uses far fewer transistors for each bit.',
      'A real chip is designed in many layers and stages. Our zoom shows only the logical levels.',
      'A real click passes through drivers and the operating system before any window sees it.',
      'One queue and three rules. Real window systems have many more, and can let you type without bringing a window forward.',
    ],
    today: [
      'Web pages and phone apps still take events from a queue and handle one at a time. A slow handler makes the whole page feel stuck.',
      'Chips are still built from transistor switches, now in vast numbers, and the logic at the bottom is what you wired.',
      'When smaller parts stopped bringing much faster clocks, makers turned to several processors on one chip.',
    ],
  },
  sayIt: {
    ask: 'What happens, from the machine’s side, when you click a button?',
    model:
      'The mouse interrupts the processor, which notes the event in a queue. The program takes events in order, works out which window and button are under the pointer, and runs the code for it. Underneath it is the same logic, now as transistors on a chip.',
    points: ['The press interrupts the processor', 'It waits in a queue until the program takes it', 'It is delivered to the right window, which decides what to do'],
  },
  parts: {
    chip: 'Your CPU on one chip',
    events: 'Event queue',
  },
};
