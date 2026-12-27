import type { ChapterDef } from '../../engine/types';
import * as a from './activities';
import { THEME } from './cards';
import { CAST, drawShop } from './shop';

export const chapter3: ChapterDef = {
  id: '3',
  title: 'Say it in words',
  year: '1957',
  idea: 'How a line of readable writing becomes the numbers a machine can run.',
  theme: THEME,
  cast: CAST,
  mentor: 'relay',
  scene: drawShop,
  beats: [
    { id: 'title', kind: 'title' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'penn', text: 'Sundays pay double now. I went to change your list, and it is all numbers. I bake bread. I cannot read this.' },
        { who: 'relay', text: 'I can only read numbers.' },
        { who: 'ida', text: 'Then somebody must turn his words into your numbers. Make Relay do it. Start by teaching it to read one line.' },
      ],
    },
    { id: 'shape', kind: 'puzzle', puzzle: 'shape' },
    {
      id: 'shaped',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Words, then a shape. The shape says what happens first.' },
        { who: 'penn', text: 'Lovely drawing. Does it pay anyone?' },
        { who: 'relay', text: 'Not yet. A drawing is not something I can run.' },
      ],
    },
    { id: 'steps', kind: 'puzzle', puzzle: 'steps' },
    {
      id: 'orders',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Tom, 174. Rose, 200. Albert, 0. I turned your card into my own orders.' },
        { who: 'penn', text: 'Albert was in bed again! And I only had to write words. Now we are getting somewhere.' },
        { who: 'relay', text: 'There is one choice left: when I do the turning.' },
      ],
    },
    { id: 'when', kind: 'puzzle', puzzle: 'when' },
    {
      id: 'payday',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Everyone paid. I read the whole card before I printed a thing.' },
        { who: 'penn', text: 'So you will catch all my mistakes now?' },
        { who: 'relay', text: 'A word I do not know, yes. A wrong sum, neatly written, no. I will do it exactly.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'The translator is only another program. Give Relay a card reader, so anyone who can write can ask.' }, label: 'Fit the card reader' },
      lines: [
        { who: 'relay', text: 'I read words now. Short ones. In the order you allow.' },
        { who: 'penn', text: 'Splendid. My wife wants a card for the oven. So does Albert. And Rose wants one for the orders.' },
        { who: 'relay', text: 'All at once? There is only one of me.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'shape',
      title: 'Find the shape',
      steps: [
        {
          id: '3.words',
          title: 'Cut the line apart',
          goal: "Penn's line reaches Relay as one long run of letters. Cut it into the pieces that each mean one thing.",
          line: { who: 'relay', text: 'I see letters. I do not see words. Where does one thing end and the next begin?' },
          meet: { parts: ['card', 'words'] },
          hints: [
            'Look at what Relay reads, under the card. Which pieces still hold more than one thing?',
            'A name stays whole. Each sign, and each bracket, is a word on its own.',
            'Cut after PAY, =, (, HOURS, +, SUNDAY, ) and ×.',
          ],
          done: { title: 'Words', text: 'Names, numbers and signs: translators call them tokens. Finding them is always the first job.' },
          parts: ['words'],
          create: a.cuts,
        },
        {
          id: '3.join',
          title: 'Choose what joins first',
          goal: "Penn's rule: add the Sunday hours onto the week's hours, then multiply them all by the rate. Join the words so Relay does that.",
          line: { who: 'relay', text: 'I do one sum at a time, with two things. Tell me which two come first.' },
          hints: [
            'Which two numbers does Penn want added together before anything else happens?',
            'A sign joins the thing on its left to the thing on its right. The result is one thing, ready for the next sign.',
            'Join + first. Then join ×.',
          ],
          done: { title: 'A tree', text: 'The same words make different sums, depending on the shape. Branches are worked out before the sign that joins them.' },
          create: a.joining,
        },
        {
          id: '3.brackets',
          title: 'Make the card say so',
          goal: 'You will not be there to choose next time. Punch brackets into the card, so Relay builds the right shape by itself.',
          line: { who: 'relay', text: 'With no brackets I follow the school rule: × before +. Watch what I build as you punch.' },
          meet: { parts: ['card', 'tree'] },
          hints: [
            'Look at the tree under the card. Which sum is at the bottom, so done first?',
            'Brackets mean: do this part first. Put them round the sum Penn wants done first.',
            'One bracket before HOURS, one after SUNDAY.',
          ],
          done: { title: 'Grammar', text: 'Rules for which shape a line has. Brackets first, then ×, then + and −. This step is called parsing.' },
          parts: ['parser'],
          create: a.brackets,
        },
      ],
    },
    {
      id: 'steps',
      title: 'Tree to steps',
      steps: [
        {
          id: '3.sides',
          title: 'Two sums, one A',
          goal: 'What is left to sell: what was baked, minus what was lost. Give orders, branch by branch. A holds only one number.',
          line: { who: 'relay', text: 'You know my orders from before. Press a sign and I will write the orders for that branch.' },
          meet: { parts: ['tree', 'held', 'orders'] },
          testLabel: 'Run it',
          hints: [
            'The minus at the top takes SPARE away from A. Which side must end up in A?',
            'So the side being taken away must be worked out first and parked, before the other side uses A.',
            'Right side, Put A aside, left side, then the minus at the top.',
          ],
          done: { title: 'A spare box', text: 'Each branch is finished, parked, then used. That is how one working register serves a tree of any size.' },
          create: a.sides,
        },
        {
          id: '3.rules',
          title: 'Give Relay the rules',
          goal: 'Stop writing orders yourself. Fill in what to do for each kind of branch, and Relay will follow that for any card.',
          line: { who: 'relay', text: 'You did it for one tree. Say it once, for all trees, and I will do the rest.' },
          meet: { parts: ['card', 'orders'] },
          testLabel: 'Try all cards',
          hints: [
            'You did this by hand. In the last step, which side did you work out first, and why?',
            'A name is fetched into A. For two sides: finish one, park it, finish the other, then use the parked one.',
            'LOAD. Then: right side, put aside, left side, use what was put aside. NAME = means STORE NAME.',
          ],
          done: { title: 'A compiler', text: 'A program that turns a whole text into machine orders. Yours works on any tree, because branches follow the same rules.' },
          parts: ['compiler'],
          create: a.rulebook,
        },
        {
          id: '3.penn',
          title: "Write Penn's new rule",
          goal: 'Penn now counts Sunday hours three times, not twice. Change the card so that every baker is paid right. Watch the boxes change.',
          line: { who: 'relay', text: 'Type on the card. My orders are rewritten as you go, and put straight into my boxes.' },
          testLabel: 'Run the card',
          hints: [
            'Which part of the card adds up the hours that get paid?',
            'Counting Sunday hours once more means adding SUNDAY once more, inside the brackets.',
            'PAY = (HOURS + SUNDAY + SUNDAY) × RATE, then PRINT PAY on the next line.',
          ],
          done: { title: 'Source code', text: 'You changed words, and the numbers rewrote themselves. What people write is the source. What runs is the machine code.' },
          parts: ['language'],
          create: a.writing,
        },
      ],
    },
    {
      id: 'when',
      title: 'Now or later',
      steps: [
        {
          id: '3.when',
          title: 'Choose when to translate',
          goal: 'Two jobs, two ways of running the same card. For each job, pick the way that gives what is asked.',
          line: { who: 'relay', text: 'Turning words into orders takes me a while. Running the orders is quick.' },
          meet: { parts: ['lane0', 'lane1'] },
          testLabel: 'Race them',
          hints: [
            'Read what each job asks for. One cares about the last slip, one about the first.',
            'Translating first costs a wait at the start, once. Line by line pays for translating every single run.',
            'Ten paydays: translate the whole card first. One try: line by line.',
          ],
          done: { title: 'Compile or interpret', text: 'A compiler translates everything first, then runs it often. An interpreter works through the program as it runs, and starts sooner.' },
          create: a.race,
        },
        {
          id: '3.mistake',
          title: 'Pay everyone or nobody',
          goal: 'This week a name is mistyped somewhere. Nobody may be paid unless everybody is. Get all three slips out.',
          line: { who: 'penn', text: 'If Tom is paid and Albert is not, I will never hear the end of it.' },
          meet: { parts: ['card', 'slips'] },
          testLabel: 'Run the card',
          hints: [
            'Which way reads the whole card before the first slip is printed?',
            'A translator that reads everything first can refuse the card while nothing has happened yet.',
            'Choose "Translate the whole card first", run it, mend the named word, then run again.',
          ],
          done: { title: 'A compile error', text: 'Caught before anything ran, so nothing was half done. It cannot catch a rule that is well written but wrong.' },
          create: a.paydayStep,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'skip',
      title: 'Lazy, but right',
      steps: [
        {
          id: '3.skip',
          title: 'Trim the orders',
          goal: 'Relay writes eight orders for this card. Turn on shortcuts until five will do, without changing what any card prints.',
          line: { who: 'relay', text: 'I write what the rules say, even when it is silly. Choose which silliness to skip.' },
          hints: [
            'Read the eight orders. Which ones leave A exactly as it was, or park a number that already has a box?',
            'A shortcut is only safe if it works for every card, not just this one.',
            'Turn on the plain name shortcut, and the STORE X then LOAD X shortcut.',
          ],
          done: { title: 'Optimisation', text: 'Compilers rewrite your code to do less work. The one rule: it must still do exactly what you said.' },
          create: a.skip,
        },
      ],
    },
    {
      id: 'port',
      title: 'A second machine',
      steps: [
        {
          id: '3.port',
          title: 'Same card, new numbers',
          goal: "Penn's cousin has a different machine. Its numbers for the orders differ. Make the same card run there, unchanged.",
          line: { who: 'relay', text: 'It does the same eight things as I do. It just calls them by other numbers.' },
          hints: [
            'Match each order to the line in the manual that does the same thing.',
            'LOAD fetches into the worker. STORE files the worker away. The worker is what we call A.',
            'LOAD 110, STORE 001, ADD 010, SUB 111, JUMP 011, JUMP IF 0 101, OUT 100, HALT 000.',
          ],
          done: { title: 'Portability', text: "Only the translator's last table changed. The card did not, which is why one program can run on many machines." },
          create: a.port,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'what-comes-out',
      style: 'Explain',
      ask: 'A manager asks: "The developers say they compile the code. What comes out?"',
      options: [
        { text: 'Instructions the machine can run, made from the text people wrote.', right: true, why: 'Your card went in as words and came out as numbered orders.' },
        { text: 'A tidier copy of the same text, with the mistakes found and removed.', why: 'A compiler does not mend your text. It either translates it or says where it is stuck.' },
        { text: 'A recording of what the program did when it ran.', why: 'Translating happens before anything runs.' },
      ],
    },
    {
      id: 'what-not-caught',
      style: 'Challenge',
      ask: 'A sceptic says: "It compiled with no errors, so the pay is correct." Your reply?',
      options: [
        { text: 'Agreed. The compiler checks every line before anything runs.', why: 'It checks that lines can be read, not that they say what Penn meant.' },
        { text: 'No. Compilers often translate lines into the wrong instructions.', why: 'Good compilers are very reliable. The risk is elsewhere.' },
        { text: 'No. It only means the text could be translated. HOURS + SUNDAY × RATE compiles perfectly, and pays wrongly.', right: true, why: 'Only checking results against what was wanted finds that kind of mistake.' },
      ],
    },
    {
      id: 'now-or-later',
      style: 'Choose',
      ask: 'A team writes a short script, changes it many times a day, and runs each version once. What would you suggest?',
      options: [
        { text: 'Compile it fully first, because compiled code always finishes sooner, however often it is changed.', why: 'For a single run, the time spent translating counts too.' },
        { text: 'Interpret it: they see results at once. But add checks, since mistakes can surface mid-run.', right: true, why: 'You saw both sides: the quick first slip, and the half-paid bakery.' },
        { text: 'It makes no difference, as both give the same answers.', why: 'The answers match, but when you wait and when mistakes appear do not.' },
      ],
    },
  ],
  codex: {
    real: [
      'In 1951 to 1952 Grace Hopper built A-0, which put ready-made routines together. It is often called the first compiler, but worked more like a loader.',
      'IBM began Fortran in 1954 and released it in 1957. People wrote formulas, and a program translated them into machine instructions.',
      "IBM's System/360, announced on 7 April 1964, ran the same software across a whole family of machines.",
      'Translators work in the stages you built: split the text into tokens, parse them into a tree, then produce code from the tree.',
    ],
    simplified: [
      "Relay's card language is made up and tiny: one-line sums, names and PRINT. It has no choices, loops or your own functions.",
      'The translator here is part of the game. A real one is itself a program in the machine, and this one would not fit in 32 boxes.',
      'Relay’s “as you go” way turns each line into orders and then runs them. Many real interpreters never make processor instructions at all: they carry out each step themselves. Many languages mix both ways.',
      'There is no linker and no in-between code. Real compilers often go through several forms before machine code.',
      'Sums use whole numbers that wrap round at 256. Times is done by adding in a loop, because Relay has no multiply instruction.',
      'A real card held up to 80 characters as holes in columns. Ours are only drawn to look punched.',
      'Translating a line costs 60 beats in the race. That figure is ours, to show the shape of the trade.',
      'The line-by-line runner stops at the first mistake it reaches. A real one may behave the same way or check some things first.',
    ],
    today: [
      'Rust, like C, is compiled ahead of time. Python turns your text into an in-between bytecode, which its interpreter then runs.',
      'V8, the JavaScript engine in Chrome, mixes both: it starts by interpreting, then compiles to machine code while the program runs.',
      'Most code is now written in readable languages, so reviewing the source is how people check what a machine will do.',
      "An AI model can write code from a request. Compiling it still says nothing about whether it does what was meant.",
    ],
  },
  sayIt: {
    ask: 'How does the code a person writes become something a machine can run?',
    model:
      'The text is split into words and built into a tree showing what belongs together. A compiler turns that tree into the processor’s own instructions before the program runs. An interpreter is itself a program: it reads the tree, or a simpler code made from it, and carries out each step as it goes.',
    points: ['Text is split into tokens and parsed into a tree', 'A compiler turns the tree into machine instructions beforehand', 'An interpreter carries the steps out itself, during the run'],
  },
  parts: {
    words: 'Word splitter',
    parser: 'Tree builder',
    compiler: 'Compiler',
    language: "The shop's card language",
  },
};
