import { circuitActivity, dialActivity, type CircuitPuzzle } from '../../board/activity';
import { el } from '../../engine/dom';
import type { ChapterDef, StepDef } from '../../engine/types';
import { toBits } from '../../sim/circuit';
import { encode } from '../../sim/cpu';
import * as c from './circuits';
import * as m from './machine';
import * as p from './programs';
import { CAST, drawShop } from './shop';

const wire = (puzzle: CircuitPuzzle): StepDef['create'] => (context) => circuitActivity(context, puzzle);

/** Three instructions, spelled as numbers with eight switches. */
const code: StepDef['create'] = (context) => {
  const activity = dialActivity(context, {
    circuit: c.codeBoard,
    targets: m.BY_HAND.program.slice(0, 3).map((written) => {
      const [op, box] = written.split(' ') as ['LOAD' | 'ADD' | 'STORE', string];
      return { label: `${op} box ${box}`, set: toBits(c.CODE, encode(op, Number(box))) };
    }),
    read: m.readCode,
    paint: m.paintCode,
  });
  return { ...activity, panel: el('div', { className: 'stacked' }, activity.panel!, m.codePanel()) };
};

export const chapter2: ChapterDef = {
  id: '2',
  title: 'The machine that remembers',
  year: '1948',
  idea: 'How a loop of gates holds a number, and how stored numbers can run a machine.',
  theme: c.THEME,
  cast: CAST,
  mentor: 'relay',
  scene: drawShop,
  beats: [
    { id: 'title', kind: 'title' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'penn', text: 'Payday! Hours times rate, for every baker. And your machine forgets each number the moment I let go of the switches.' },
        { who: 'relay', text: 'What was the first number?' },
        { who: 'ida', text: 'Gone to Manchester, to see a machine that keeps its own instructions. The shop is yours. Start small: teach Relay to keep one yes.' },
      ],
    },
    { id: 'hold', kind: 'puzzle', puzzle: 'hold' },
    {
      id: 'kept',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Yes.' },
        { who: 'penn', text: 'Yes what?' },
        { who: 'relay', text: 'You asked me something, earlier. The answer was yes. I kept it.' },
      ],
    },
    { id: 'beat', kind: 'puzzle', puzzle: 'beat' },
    {
      id: 'gone',
      kind: 'scene',
      lines: [
        { who: 'relay', text: '172.' },
        { who: 'penn', text: 'Splendid! And what was the 57?' },
        { who: 'relay', text: 'Gone. I can hold one number. The next one took its place.' },
      ],
    },
    { id: 'boxes', kind: 'puzzle', puzzle: 'boxes' },
    {
      id: 'who',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Box 5 is 42. Box 12 is 5. Box 5 is still 42.' },
        { who: 'penn', text: 'Lovely. But somebody has to stand here and tell it what to do next.' },
        { who: 'relay', text: 'Write it down. I have boxes.' },
      ],
    },
    { id: 'cpu', kind: 'puzzle', puzzle: 'cpu' },
    {
      id: 'alone',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'I read a list and did what it said. You only turned the crank.' },
        { who: 'penn', text: "Then it can do Friday's wages!" },
        { who: 'relay', text: 'If somebody writes the list.' },
      ],
    },
    { id: 'program', kind: 'puzzle', puzzle: 'program' },
    {
      id: 'payday',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Tom, 126. Rose, 150. Albert, 0.' },
        { who: 'penn', text: 'Albert was in bed all week. Quite right! Now, can it do the whole year?' },
        { who: 'relay', text: 'That needs many more boxes. They would be further away, and I would wait for each one.' },
      ],
    },
    { id: 'near', kind: 'puzzle', puzzle: 'near' },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: "If it works, the steel cabinet is Relay's. Leave the first switch outside. You know why." }, label: 'Fit the memory' },
      lines: [
        { who: 'relay', text: 'I remember the first number. It was 57.' },
        { who: 'penn', text: 'Marvellous. From next week, Sundays pay double. Just tell it, will you?' },
        { who: 'relay', text: 'I only read numbers. You are the only one here who can write them.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'hold',
      title: 'A loop that holds',
      steps: [
        {
          id: '2.keep',
          title: 'Keep the lamp lit',
          goal: 'Press the button and the lamp lights. Let go, and it should stay lit.',
          line: { who: 'ida', text: 'This button springs back when you let go. The lamp must not. So far, all your wires have run forwards.' },
          meet: { parts: ['P'] },
          hints: [
            'When you let go, the button sends 0. What else could still be sending a 1?',
            'The OR gate has two inputs, and only one is taken by the button. Its own output is a 1.',
            "Button to OR's top input. OR's output to the lamp, and also back to OR's bottom input.",
          ],
          done: { title: 'Feedback', text: 'The output feeds its own input, so the 1 keeps itself alive. But now nothing can switch it off.' },
          create: wire(c.keep),
        },
        {
          id: '2.latch',
          title: 'Set it and clear it',
          goal: 'Two buttons, one lamp. SET lights it, CLEAR puts it out, and it stays that way when you let go.',
          line: { who: 'ida', text: 'Two of your NANDs this time. These buttons work the other way round: they send 0 only while you hold them.' },
          meet: { parts: ['SET', 'CLEAR'] },
          hints: [
            'A NAND gives 1 whenever either input is 0. So a press on SET can force NAND 1 to 1.',
            'After you let go, each NAND needs a reason to stay as it is. The only thing left to listen to is the other NAND.',
            'SET into NAND 1, CLEAR into NAND 2. Cross each output to the free input of the other. NAND 1 to the lamp.',
          ],
          done: { title: 'A latch', text: 'Each NAND holds the other in place. Two steady states, so it remembers one bit: 1 or 0.' },
          parts: ['latch'],
          create: wire(c.latch),
        },
        {
          id: '2.bit',
          title: 'Copy on command',
          goal: 'While COPY is held, the lamp copies switch D. When you let go it keeps what it had, whatever D does.',
          line: { who: 'ida', text: 'Your latch, in a box. SET and CLR still want a 0 to act. Now one switch says what, and one button says when.' },
          meet: { parts: ['latch', 'D', 'COPY'] },
          hints: [
            'When D is 1, COPY should set the latch. When D is 0, COPY should clear it. That is two separate jobs.',
            'A NAND sends a 0 only when both its inputs are 1. So "D and COPY" makes one signal, "not D and COPY" the other.',
            'D and COPY into NAND 1, then to SET. D through NOT, with COPY, into NAND 2, then to CLR.',
          ],
          done: { title: 'One bit of memory', text: 'One wire carries the value, another says when to take it. Engineers call this a D latch: D for data.' },
          parts: ['bit'],
          create: wire(c.bit),
        },
      ],
    },
    {
      id: 'beat',
      title: 'On the beat',
      steps: [
        {
          id: '2.register',
          title: 'Hold a whole number',
          goal: 'Eight cells, one crank. When the crank turns, all eight take the number on the switches. Until then they hold.',
          line: { who: 'relay', text: 'Each cell holds one digit. It takes a new one only when it feels a beat. The crank makes beats.' },
          meet: { parts: ['crank', 'c5'] },
          hints: [
            'Every cell already has its digit from above and its lamp below. Which screw is still bare?',
            'All eight must change at the same moment, so all eight must feel the same beat.',
            "The crank's screw to the left screw of every cell. Do three and I will do the rest.",
          ],
          done: { title: 'A register', text: 'Eight bits that change together, on one beat. The beat is called the clock. Every processor has one.' },
          parts: ['register'],
          create: wire(c.register),
        },
        {
          id: '2.total',
          title: 'Add as you go',
          goal: 'Three order slips, one screen. Each turn of the crank should add the next slip to what is already there.',
          line: { who: 'relay', text: 'A thick wire is eight wires side by side, so it carries a whole number. My adder and my register are boxed.' },
          meet: { parts: ['cards', 'adder', 'reg', 'screen'] },
          hints: [
            'The adder needs two numbers. One is the slip. What should the slip be added to?',
            'The total so far is in the register. So the register has to feed the adder, and the adder the register.',
            "Slips and register's output into the adder. Adder's output into the register. Register's output also to the screen.",
          ],
          done: { title: 'A running total', text: 'Another loop, but it only goes round once per beat. Without the clock, the sum would race away.' },
          create: wire(c.total),
        },
      ],
    },
    {
      id: 'boxes',
      title: 'Numbered boxes',
      steps: [
        {
          id: '2.pick',
          title: 'One lamp per number',
          goal: 'Two switches make a number from 0 to 3. Light the lamp with that number, and no other.',
          line: { who: 'relay', text: 'If I am to keep many numbers, I must be able to open one box and leave the rest shut.' },
          meet: { parts: ['twos', 'b0'] },
          hints: [
            'Take lamp 3 first. Which switches must be on for the number 3?',
            'Each AND listens for one number. Where that number has a 0, it should listen to the NOT instead.',
            'AND 3: 2s and 1s. AND 2: 2s and NOT 1s. AND 1: NOT 2s and 1s. AND 0: both NOTs.',
          ],
          done: { title: 'An address', text: 'A number that picks a place is an address. This circuit is a decoder. Five digits can pick one box of 32.' },
          parts: ['picker'],
          create: wire(c.pick),
        },
        {
          id: '2.boxes',
          title: 'Store three, ask back',
          goal: 'Put 42 in box 5 and 5 in box 12. Then bring the 42 back. A box takes the number when WRITE is on and the crank turns.',
          line: { who: 'relay', text: '32 boxes on a glass tube. The top row of switches picks a box. The bottom row is the number to put in it.' },
          meet: { parts: ['tube', 'WRITE'] },
          testLabel: 'Is that it?',
          hints: [
            'Two different numbers are on the switches: which box, and what goes in it. Check the BOX and NUMBER readouts.',
            'To store: pick the box, set the number, WRITE on, turn the crank. To look, just pick the box, with WRITE off.',
            'Box 5 is 4 and 1. The number 42 is 32, 8 and 2. Box 12 is 8 and 4.',
          ],
          done: { title: 'Memory', text: 'Any box, in any order, in the same time: random access memory, or RAM. An address and a value are both just numbers.' },
          parts: ['memory'],
          create: m.boxes,
        },
      ],
    },
    {
      id: 'cpu',
      title: 'Fetch, decode, do',
      steps: [
        {
          id: '2.code',
          title: 'Spell out three orders',
          goal: 'Set the switches to spell each order as one number: three digits for what to do, five for which box.',
          line: { who: 'relay', text: 'My boxes hold only numbers. So an order must be a number too. The card says which digits mean what.' },
          testLabel: 'Read it',
          hints: [
            'Do the two halves separately. The left three switches are what to do, the right five are the box.',
            'Copy the three digits from the card. Then build the box number from 16, 8, 4, 2 and 1.',
            'Box 28 is 16, 8 and 4. LOAD is 001, ADD is 011, STORE is 010.',
          ],
          done: { title: 'An instruction', text: 'An order is a number, so it can sit in a box beside the numbers it works on. A program is data.' },
          create: code,
        },
        {
          id: '2.byhand',
          title: 'Be the one in charge',
          goal: 'Run the program in boxes 0 to 3. On each turn, open one path. Fetch an instruction, then do what its digits say.',
          line: { who: 'relay', text: 'My adder, my registers, my boxes, joined up. LINE holds which box to fetch next. You decide what moves.' },
          meet: { parts: ['lineCounter', 'instruction', 'accumulator', 'adderBox'] },
          testLabel: 'Turn the crank',
          hints: [
            'Every instruction takes two turns. The first turn always brings it out of the boxes.',
            'After a fetch, read the first three digits under INSTRUCTION and find them on the card. The card says what should move.',
            'Fetch, box to A. Fetch, A plus box. Fetch, A to box. Fetch, stop.',
          ],
          done: { title: 'Fetch, decode, execute', text: 'Bring the next instruction, read its digits, do it, repeat. That is all a processor ever does.' },
          create: m.byHand,
        },
        {
          id: '2.control',
          title: 'Let the digits decide',
          goal: 'Wire my control lines, so the instruction opens the right paths by itself. The table says which lamps each one needs.',
          line: { who: 'relay', text: 'You did this part by hand. The code reader turns on one line per instruction. Each lamp opens a path.' },
          meet: { parts: ['codes', 'aTakes', 'fromAdder', 'minus', 'boxTakes'] },
          hints: [
            'Work down the lamps, not the instructions. For each lamp, which rows of the table have a 1?',
            'One row: a plain wire. Several rows: any of them will do, so join them with an OR.',
            'STORE to BOX TAKES. SUB to MINUS. ADD, SUB into OR 1, then ADDER. LOAD and OR 1 into OR 2, then A TAKES.',
          ],
          done: { title: 'A control unit', text: 'Digits in, paths open. Now nobody has to decide. Together, these parts are a CPU, and you wired what steers it.' },
          parts: ['control', 'cpu'],
          create: wire(c.control),
        },
      ],
    },
    {
      id: 'program',
      title: 'Your own program',
      steps: [
        {
          id: '2.sum',
          title: 'Add up three days',
          goal: "Write a program that adds MON, TUE and WED and prints the total. The same program must work for both bakers.",
          line: { who: 'relay', text: 'Fill my lines from the top. Every sum happens in A. Run it whenever you like. I do not mind mistakes.' },
          meet: { parts: ['tape'] },
          testLabel: 'Test it',
          hints: [
            'It is the program you ran by hand, with one more number. What came first there?',
            'Bring the first number into A. Add the others to it. Then print A, and stop.',
            'LOAD MON, ADD TUE, ADD WED, OUT, HALT.',
          ],
          done: { title: 'A program', text: 'You wrote a list, and the machine you built followed it. Change the numbers and the list still works.' },
          create: m.programming(p.sum, { teach: true }),
        },
        {
          id: '2.countdown',
          title: 'Count down, then stop',
          goal: 'Print START, then one less each time, down to 1. Then stop. The first three lines are written.',
          line: { who: 'relay', text: 'Two new orders. JUMP moves my place in the list. JUMP IF 0 does that only when A is 0.' },
          hints: [
            'After line 2, A holds the next number to print. Which line already prints A?',
            'Go back to the OUT line to print again. But first check whether A has reached 0, and leave if it has.',
            'Line 3: JUMP IF 0 to line 5. Line 4: JUMP to line 1. Line 5: HALT.',
          ],
          done: { title: 'A loop with a way out', text: 'Jumping back repeats the work. Jumping on a condition ends it. Every program you use is made of these two.' },
          create: m.programming(p.countdown),
        },
        {
          id: '2.wages',
          title: 'Work out the wages',
          goal: 'Print hours times rate for each baker. I can only add, so add RATE to PAY once for every hour.',
          line: { who: 'relay', text: 'Lines 0 to 3 count the hours down to 0. Lines 8 to 10 print PAY. The middle is yours.' },
          hints: [
            'Each trip round the loop is one hour. What should happen to PAY on each trip?',
            'PAY lives in a box, but sums happen in A. Bring it to A, change it, put it back. Then go round again.',
            'LOAD PAY, ADD RATE, STORE PAY, then JUMP to line 0.',
          ],
          done: { title: 'Payday', text: 'Multiplying, by a machine that can only add. All it needed was a loop, and somewhere to keep things.' },
          parts: ['wages'],
          create: m.programming(p.wages),
        },
      ],
    },
    {
      id: 'near',
      title: 'Near and far',
      steps: [
        {
          id: '2.near',
          title: 'Choose four to keep close',
          goal: "Tom's wages again. The big tube is now ten beats away. Pick four boxes to keep near, and make the wait as short as you can.",
          line: { who: 'relay', text: 'Every instruction is a trip to a box, and so is every number. Watch where I go most.' },
          meet: { parts: ['near', 'tube'] },
          testLabel: 'Run it',
          hints: [
            'Run it once and look at the trips beside each box. They are far from equal.',
            'Some boxes are used once. Some are used on every trip round the loop. Near boxes only help if I go there often.',
            'HOURS and PAY are both visited more than any line. Add any two lines from inside the loop, 0 to 7.',
          ],
          done: { title: 'A cache', text: 'Four near boxes, filled with what is used most, saved over a third of the waiting. Every fast computer relies on this.' },
          create: m.nearAndFar,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'shorten',
      title: 'Say it in eight',
      steps: [
        {
          id: '2.shorter',
          title: 'Shorten the program',
          goal: 'This prints TRAYS times 8 in ten lines. Do it in eight lines or fewer. SPARE is free to use.',
          line: { who: 'relay', text: 'It works. But every line takes a box, and every line takes time.' },
          hints: [
            'The program adds the same small number seven times. Could it add something bigger instead?',
            'Double a number and you have 2 of it. Double that and you have 4. How many doublings make 8?',
            'LOAD TRAYS, ADD TRAYS, STORE SPARE, ADD SPARE, STORE SPARE, ADD SPARE, OUT, HALT.',
          ],
          done: { title: 'Doubling', text: 'Three doublings beat seven additions, and the lead grows with the number. A better method beats a faster machine.' },
          create: m.programming(p.shorter),
        },
      ],
    },
    {
      id: 'endless',
      title: 'The one that never stops',
      steps: [
        {
          id: '2.endless',
          title: 'Find the mistake',
          goal: 'This should print how many bags of SIZE can be filled from BUNS. It never stops. Change as little as you can.',
          line: { who: 'relay', text: 'I have been going round this list all morning. I did exactly what it says. Please check what it says.' },
          hints: [
            'It can only stop from line 1, when A is 0. Use One turn and watch BUNS as it goes round.',
            'BUNS never gets smaller. Line 2 takes the buns away correctly, so where does the answer go?',
            'Line 3 writes over SIZE. It should be STORE BUNS.',
          ],
          done: { title: 'A bug', text: 'One wrong box, and the way out is never reached. The machine did what was written, not what was meant.' },
          create: m.programming(p.endless),
        },
      ],
    },
  ],
  recap: [
    {
      id: 'program-is-data',
      style: 'Explain',
      ask: 'A customer asks: "To make it do something new, do we have to rewire it?" What do you say?',
      options: [
        { text: 'Yes, but only the control unit. The rest of the machine can stay as it is.', why: 'The control unit stays too. It only says what each kind of instruction does.' },
        { text: 'No. It has a separate circuit for every job it may ever do, and the program chooses between them.', why: 'There is no wages circuit in there. There is one adder, used in a different order.' },
        { text: 'No. Its instructions are numbers in memory. Put in new ones and it does new work.', right: true, why: 'You did wages and a countdown on the same wiring.' },
      ],
    },
    {
      id: 'fast-memory',
      style: 'Choose',
      ask: 'Fast memory is ten times quicker. Why not make all of it fast?',
      options: [
        { text: 'Fast memory costs more and must be small. A little, holding what is used most, gets much of the gain.', right: true, why: 'Four near boxes out of 32 saved more than a third of the waiting.' },
        { text: 'Fast memory makes more mistakes, so the numbers that really matter, such as pay, belong in the slow kind.', why: 'Both kinds give back exactly what was stored. They differ in speed, size and cost.' },
        { text: 'There is no reason. A well-designed machine only has fast memory.', why: 'A bigger memory is further away and takes longer to search. Size itself costs speed.' },
      ],
    },
    {
      id: 'it-did-as-told',
      style: 'Challenge',
      ask: 'A program paid someone twice. A sceptic says: "So the computer made a mistake." Your reply?',
      options: [
        { text: 'Probably. Adding is exact, but a long program is bound to slip now and then.', why: 'Hardware faults exist, but they are rare. This is the least likely cause.' },
        { text: 'Almost certainly it did exactly what was written. The question is who wrote and checked those instructions.', right: true, why: 'The machine follows the list, not the wish behind it. Keep this one for chapter 9.' },
        { text: 'It must have misread what the programmer wanted.', why: 'It never had a view of what anyone wanted. It only has the next instruction.' },
      ],
    },
  ],
  codex: {
    real: [
      'William Eccles and Frank Jordan applied for a patent on a circuit that holds one of two states in June 1918. It is now called a flip-flop.',
      'In 1936 Alan Turing described, on paper, a machine that keeps its program in its memory.',
      'The Manchester "Baby" was the first electronic stored-program computer to run, on 21 June 1948. It had 32 boxes, like Relay, but each held 32 digits.',
      "The Baby's instructions used three digits to say what to do. It could subtract but not add. Its memory showed as bright and dim spots on a glass tube.",
    ],
    simplified: [
      'The Switchyard, its people and its machine are made up. Relay has its own instructions, not those of the Baby.',
      "Relay's boxes are built from latches. The Baby kept each digit as a patch of charge on the tube, which leaked away and had to be rewritten all the time.",
      'Our latches start at 0. A real one can wake up as either, so real machines clear theirs first.',
      'Relay does one thing at a time, in two beats. Modern processors overlap many instructions.',
      'You wired the control lines for four instructions. The other four came ready-made.',
      'Look all the way in and you still find relays: about ten thousand NANDs in all. A real machine this size would be built with far fewer parts.',
      'Numbers stop at 255 and start again from 0.',
      'You see BUNS and PAY. The machine sees only box numbers.',
      'You chose the near boxes yourself, and ten beats is our figure. Real processors choose for themselves as they go.',
    ],
    today: [
      'In 1953 Whirlwind was the first computer to use magnetic core memory. By 1970 a memory chip, the Intel 1103, could compete with core on price.',
      "Intel's first processor on a single chip, the 4004, came in 1971.",
      'Every phone and server still fetches, decodes and executes. Data is still a number at an address.',
      'Because programs are data, they can be copied, sent and changed. So can harmful ones.',
    ],
  },
  sayIt: {
    ask: 'What does a processor actually do, all day?',
    model:
      'It fetches the next instruction from memory, works out what the number means, does that one small thing, and moves on to the next. Instructions and data are both just numbers in memory, so changing the program changes what the machine does.',
    points: ['Fetch, decode, execute, repeat', 'Each instruction is one small step', 'Instructions are stored in memory as numbers, like data'],
  },
  parts: {
    latch: 'Latch',
    bit: 'One bit of memory',
    register: 'Register',
    picker: 'Box picker',
    memory: 'Memory with 32 boxes',
    control: 'Control unit',
    cpu: 'The CPU',
    wages: 'The wages program',
  },
};
