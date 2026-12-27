import type { ChapterDef } from '../../engine/types';
import * as a from './activities';
import { THEME } from './cards';
import { CAST, drawShop } from './shop';

export const chapter4: ChapterDef = {
  id: '4',
  title: 'Taking turns',
  year: '1969',
  idea: 'How one machine runs many programs without letting them harm each other.',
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
        { who: 'penn', text: 'My wife wants the oven card. Rose wants her orders. Albert has written one too, and nothing has come out since.' },
        { who: 'relay', text: "Albert's card never stops. While it runs, I can do nothing else." },
        { who: 'ida', text: 'One machine, many people. Somebody has to share it out. You be that somebody first.' },
      ],
    },
    { id: 'timer', kind: 'puzzle', puzzle: 'timer' },
    {
      id: 'shared',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Every short while the bell rings, and I choose again. Albert cannot hold me.' },
        { who: 'penn', text: "Good. Though now Rose says her slip has Tom's numbers on it." },
      ],
    },
    { id: 'boxes', kind: 'puzzle', puzzle: 'boxes' },
    {
      id: 'mapped',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Each program now sees boxes of its own. It cannot even name the others.' },
        { who: 'penn', text: 'Splendid. But two orders came in this morning, and the book says one.' },
      ],
    },
    { id: 'jar', kind: 'puzzle', puzzle: 'jar' },
    {
      id: 'counted',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Where they must share, they now take turns on purpose.' },
        { who: 'penn', text: "My cousin wants to bring his own system onto you. All of it. He says yours is old-fashioned." },
      ],
    },
    { id: 'inside', kind: 'puzzle', puzzle: 'inside' },
    {
      id: 'payday',
      kind: 'scene',
      lines: [
        { who: 'relay', text: "The cousin's system crashed twice this morning. The bakery did not notice." },
        { who: 'penn', text: 'Nor did I. My wife has her oven, Rose has her orders, and Albert has stopped complaining.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'Give each of them a screen of their own. They need never know they are sharing.' }, label: 'Fit the terminals' },
      lines: [
        { who: 'relay', text: 'Three people, three screens, one me. I call what I do an operating system.' },
        { who: 'penn', text: 'You fill the whole back room. Could one of you sit on my counter?' },
        { who: 'relay', text: 'Not at this size. And my staff here all type commands. His do not.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'timer',
      title: 'The timer',
      steps: [
        {
          id: '4.turns',
          title: 'Get everyone a slip',
          goal: 'Tom and Rose need their slips, and all three programs must get a go. You decide who has the machine.',
          line: { who: 'relay', text: 'A program keeps me until it says HALT. Press one to start it.' },
          meet: { parts: ['tom', 'timer'] },
          testLabel: 'Check',
          hints: [
            'Which program never gives the machine back? Look for what is different about the machine when it freezes.',
            'Something outside the programs must take the machine away from them after a while.',
            'Tick "Fit a timer", then keep giving each program turns until both slips are printed.',
          ],
          done: { title: 'A timer interrupt', text: 'The timer stops any program and hands the machine back. No program has to be polite.' },
          create: a.turns,
        },
        {
          id: '4.keep',
          title: 'Carry on where stopped',
          goal: 'Relay now shares automatically, but each program carries on from the wrong place. Choose what to put away when the timer rings.',
          line: { who: 'relay', text: 'There is only one of me: one line counter and one A. All three use them.' },
          hints: [
            'What does a program need to know to carry on? Watch NEXT LINE and A HOLDS.',
            'Anything another program can change must be put away and brought back. Anything it cannot change can stay.',
            'Put away the line and A. Leave the boxes: nobody else touches them.',
          ],
          done: { title: 'A process', text: 'A program plus where it has got to. Saving one and loading the next is called a context switch.' },
          testLabel: 'Run all three',
          create: a.keeping,
        },
        {
          id: '4.slice',
          title: 'Choose how long',
          goal: 'The oven card must answer within 120 steps of asking, and the two slips must be done before the shop shuts.',
          line: { who: 'relay', text: 'Changing hands takes me 4 steps each time. Waiting for your turn takes longer.' },
          hints: [
            'Try a very short turn and a very long one, and read what goes wrong.',
            'Short turns waste time changing hands. Long turns make everyone else wait.',
            'Ten or twenty steps does both.',
          ],
          done: { title: 'Scheduling', text: 'The part of the system that picks who runs next. Turn length trades waiting against wasted time.' },
          parts: ['scheduler'],
          testLabel: 'Run the morning',
          create: a.slicing,
        },
      ],
    },
    {
      id: 'boxes',
      title: 'Whose box is it?',
      steps: [
        {
          id: '4.map',
          title: 'Find each a home',
          goal: "Tom's and Rose's programs both use boxes 28 to 31. Put each page of each program somewhere in real memory so both print right.",
          line: { who: 'relay', text: 'I cut each program into pages of eight boxes. You say which frame each page goes in.' },
          meet: { parts: ['pages', 'memory'] },
          testLabel: 'Load and run',
          hints: [
            'Which pages hold numbers, and which hold orders? Think what happens if two numbers pages share a frame.',
            'Any frame will do, as long as no page writes on something another needs. Frame 0 is taken.',
            "Give all six pages six different frames, none of them frame 0.",
          ],
          done: { title: 'Virtual memory', text: 'Each program uses its own addresses. A map turns them into real ones, so two programs never collide.' },
          create: a.mapping,
        },
        {
          id: '4.guard',
          title: 'Stop the trespasser',
          goal: "All three share a price list. Give each program only what its job needs, so Albert's mistake cannot hurt anyone.",
          line: { who: 'relay', text: 'Each line of the map can also say what may be done there. Now everyone may do anything.' },
          meet: { parts: ['prices', 'till'] },
          testLabel: 'Run all three',
          hints: [
            'For each program, ask: does it change the price list, only read it, or neither? The same for the till.',
            "Reading a price does not mean changing it. Albert's card needs no till at all.",
            "Prices: Penn read and change; Rose and Albert read only. Till: Rose read and change; Penn and Albert not at all.",
          ],
          done: { title: 'Permissions', text: 'The hardware checks every address. A program that strays is stopped at once, and only it.' },
          parts: ['memorymap'],
          create: a.guarding,
        },
      ],
    },
    {
      id: 'jar',
      title: 'Two hands, one jar',
      steps: [
        {
          id: '4.race',
          title: 'Make one go missing',
          goal: 'Each program adds one order to the same count. Find an order of turns where two orders go in and the count says one.',
          line: { who: 'relay', text: 'Each one reads the count, adds one, and writes it back. You deal the turns.' },
          meet: { parts: ['jar'] },
          testLabel: 'Check the count',
          hints: [
            'What has one program done, but not finished, when the other reads the count?',
            'If both read 0 before either writes, both will write 1.',
            "Run Rose's LOAD, then Albert's LOAD, then finish both.",
          ],
          done: { title: 'A race condition', text: 'The answer depends on who happened to go when. It can work for weeks and then lose an order.' },
          create: a.racing,
        },
        {
          id: '4.lock',
          title: 'Hang up a key',
          goal: 'Make every possible order of turns count 2. There is one key: choose when each program takes it and gives it back.',
          line: { who: 'relay', text: 'Whoever holds the key may carry on. The other one waits.' },
          testLabel: 'Try every order',
          hints: [
            'Which lines must run without anyone else getting in between?',
            'Read, add and write are one job. Hold the key for all of it, in both programs.',
            'Both programs: take before LOAD COUNT, give back after STORE COUNT.',
          ],
          done: { title: 'A lock', text: 'Only one holder at a time. The guarded lines run as if they were a single step.' },
          parts: ['lock'],
          create: a.locking,
        },
      ],
    },
    {
      id: 'inside',
      title: 'A machine inside a machine',
      steps: [
        {
          id: '4.monitor',
          title: 'Run two whole systems',
          goal: "Penn's system and his cousin's both believe they own the machine. Decide what happens when the cousin's asks for something.",
          line: { who: 'relay', text: 'I will sit underneath both. Tell me which requests I pass through and which I handle.' },
          meet: { parts: ['penn', 'cousin', 'relay'] },
          testLabel: 'Run both',
          hints: [
            'For each request, ask: could it reach outside the cousin’s own share of the machine?',
            'Harmless sums can go straight to the hardware. Anything that controls the whole machine must come to Relay.',
            'Adding goes straight through. Timer, memory map, stop and card reader: Relay does each one.',
          ],
          done: { title: 'A virtual machine', text: 'A pretend computer, good enough that a whole system runs inside it. Relay underneath is the monitor.' },
          create: a.monitoring,
        },
        {
          id: '4.walls',
          title: 'Choose how strong',
          goal: 'Three jobs, and each may go wrong. Put each somewhere so the bakery keeps running, without running out of memory.',
          line: { who: 'relay', text: 'A wall costs memory. A stronger wall costs more.' },
          meet: { parts: ['memory'] },
          testLabel: 'Let them all go wrong',
          hints: [
            'Which job could break the operating system itself, and which could only break itself?',
            'A process keeps a program to its own pages. Only a change to the system needs a whole pretend machine.',
            "Albert's card and the stall's card: a process each. The cousin's system: a virtual machine.",
          ],
          done: { title: 'Isolation', text: 'Processes share one system; virtual machines each bring their own. Pick the cheapest wall that holds.' },
          parts: ['monitor'],
          create: a.walling,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'deadlock',
      title: 'Everyone waiting',
      steps: [
        {
          id: '4.jam',
          title: 'Get everyone stuck',
          goal: 'Each cook needs two tools and will not put one down until finished. Deal the turns so that nobody can move.',
          line: { who: 'relay', text: 'Every tool has a lock. It looked safe to me.' },
          testLabel: 'Check',
          hints: [
            'What if each program has taken one thing, and wants the next?',
            'A circle: each waits for what the next one holds.',
            'Give each program one turn: all three take their first tool.',
          ],
          done: { title: 'Deadlock', text: 'Each holds one thing and waits for another, in a circle. Nothing will ever move again.' },
          create: a.jamming,
        },
        {
          id: '4.order',
          title: 'Break the circle',
          goal: 'Change which tool each takes first, so that no order of turns can ever leave everyone waiting.',
          line: { who: 'relay', text: 'I will try every order of turns. All of them.' },
          testLabel: 'Try every order',
          hints: [
            'Follow who waits for whom. Where does the chain come back to the start?',
            'If everyone takes tools in one agreed order, say scales, then oven, then mixer, no circle can form.',
            'Mrs Penn takes the scales before the mixer.',
          ],
          done: { title: 'Lock ordering', text: 'Agree one order for taking locks, and everyone follows it. A circle of waiting cannot form.' },
          create: a.ordering,
        },
      ],
    },
    {
      id: 'swap',
      title: 'Not enough room',
      steps: [
        {
          id: '4.swap',
          title: 'Choose what to drop',
          goal: 'Memory holds three pages. The rest wait on cards. Meet every request with no more than seven fetches.',
          line: { who: 'relay', text: 'When a page I need is not here, one of these three must go. Which?' },
          testLabel: 'Check',
          hints: [
            'Look along the requests still to come. When is each page in memory wanted next?',
            'Send out the page you will not need for the longest time.',
            'At the first choice, send out C: A and B come back sooner.',
          ],
          done: { title: 'Paging', text: 'Memory can seem bigger than it is. Real systems cannot see the future, so they guess from the past.' },
          create: a.swapping,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'protects',
      style: 'Explain',
      ask: 'A customer asks: "What does the operating system actually protect us from?"',
      options: [
        { text: 'From all wrong answers: it checks what each program calculates before the result reaches the screen.', why: 'It never checks whether a sum is right.' },
        { text: 'From one program hurting the others, by hogging the processor or touching what is not its own.', right: true, why: 'You built all three: the timer, the memory map and permissions.' },
        { text: 'From attackers, completely, so nothing else is needed.', why: 'A program still has every right you gave it. It can misuse those.' },
      ],
    },
    {
      id: 'vm-or-process',
      style: 'Choose',
      ask: 'A team wants to run code they do not trust, fifty times a minute, on one server. Process or virtual machine?',
      options: [
        { text: 'Always a process: virtual machines are only meant for running a different operating system.', why: 'A virtual machine also adds a stronger wall, at a price.' },
        { text: 'Always a virtual machine: it costs nothing extra.', why: 'It carries a whole system, which takes memory and time to start.' },
        { text: 'It depends on the harm if it breaks out: one is the stronger wall, the other the cheaper.', right: true, why: 'That is the trade you made with eleven pages of memory.' },
      ],
    },
    {
      id: 'one-core',
      style: 'Challenge',
      ask: 'A sceptic says: "We have one processor core, so two programs can never collide." Your reply?',
      options: [
        { text: 'They can. The timer can switch between reading a value and writing it back.', right: true, why: 'You lost an order with one machine, one line at a time.' },
        { text: 'Correct. Only one instruction runs at a time.', why: 'One at a time, but in an order nobody chose.' },
        { text: 'Only if the programs share memory and nobody has set any permissions on it.', why: 'Both had permission to change the count, and it still went wrong.' },
      ],
    },
  ],
  codex: {
    real: [
      'Time-sharing let many people use one large computer at once. Work on CTSS at MIT had started by 1961.',
      'The Atlas computer, inaugurated in December 1962, gave programs virtual memory by moving pages between a small fast store and a larger slow one.',
      'Unix began at Bell Labs in 1969, after the lab left the Multics project.',
      "IBM's CP-67 reached customers in 1967 and VM/370 was announced in 1972. Virtual machines are far older than the cloud.",
      'A timer interrupt is how a system takes the processor back. Deadlock can be prevented by always taking locks in one agreed order.',
    ],
    simplified: [
      'One processor core. Real machines have several, so programs can also run at the very same moment.',
      'Relay plays the operating system from outside the machine. A real one is itself a program in memory, running with extra rights.',
      'Pages hold 8 boxes. Real pages are thousands of bytes, and the map is kept by hardware with help from the system.',
      'Real systems save many registers on a switch, not two, and the costs in steps here are ours.',
      'A virtual machine monitor relies on the processor to catch privileged instructions. We show only five requests.',
      'The count of pages for a process or a virtual machine is ours, to show the difference.',
      'Choosing the page needed furthest ahead is best, but needs to know the future. Real systems guess.',
    ],
    today: [
      'Your laptop or phone runs hundreds of processes. The timer and the scheduler are why one stuck app does not stop the rest.',
      'Cloud providers rent you virtual machines, so many customers share one physical computer while each sees its own.',
      'Lost updates still happen in web services when two requests change one record. The cure is the same: make it one step, or lock it.',
      'Running code from someone else, including code an AI model wrote, calls for the same question: what wall is it behind?',
    ],
  },
  sayIt: {
    ask: 'How does one computer safely run many programs at once?',
    model:
      'The operating system gives each program a short turn, using a timer to take the processor back, and saves where each one had got to. Each gets its own memory map with permissions, so it cannot touch the others, and shared data is guarded with locks.',
    points: ['A timer and a scheduler share out the processor', 'A memory map and permissions keep programs apart', 'Shared data needs locks, and stronger walls include virtual machines'],
  },
  parts: {
    scheduler: 'Timer and scheduler',
    memorymap: 'Memory map with permissions',
    lock: 'Lock',
    monitor: 'Virtual machine monitor',
  },
};
