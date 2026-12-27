import type { ChapterDef } from '../../engine/types';
import * as act from './act';
import { CAST, THEME, drawShop } from './shop';
import * as trust from './trust';

export const chapter8: ChapterDef = {
  id: '8',
  title: 'Hands',
  year: '2024',
  idea: 'How a model that only talks becomes an agent that does things, and how you decide what it may do.',
  theme: THEME,
  cast: CAST,
  mentor: 'noor',
  scene: drawShop,
  holding: [
    { part: 'model', name: 'A trained model', from: 'Chapter 7', does: 'Relay’s way with words. It writes what is likely, which is not always true.' },
    { part: 'window', name: 'The context window', from: 'Chapter 7', does: 'All that Relay can see while it answers.' },
    { part: 'wordlist', name: 'The search index', from: 'The 2004 interlude', does: 'Finds pages by their words. Today it finds the right page for Relay.' },
    { part: 'api', name: 'One API for every app', from: 'Chapter 6', does: 'A set of requests that programs may make. Tools are reached in the same way.' },
  ],
  beats: [
    { id: 'title', kind: 'title' },
    { id: 'holding', kind: 'holding' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'I’m Noor. I run the shop now. Relay, you told eleven people that their radios were booked in.' },
        { who: 'relay', text: 'I told them very nicely.' },
        { who: 'noor', text: 'The diary is empty. I don’t want nice answers. I want jobs finished.' },
      ],
    },
    { id: 'loop', kind: 'puzzle', puzzle: 'loop' },
    {
      id: 'looped',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'I asked, something happened, and I saw it. Then I knew what to ask next.' },
        { who: 'noor', text: 'Good. Now the stock, the post and the manuals. How long will all that take?' },
      ],
    },
    { id: 'plugs', kind: 'puzzle', puzzle: 'plugs' },
    {
      id: 'plugged',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'Lovely. Now my Lark radio hums. Relay says to change the fuse, and that is what it said about the toaster.' },
        { who: 'relay', text: 'I have never seen the manuals. I said what is usually said.' },
      ],
    },
    { id: 'pages', kind: 'puzzle', puzzle: 'pages' },
    {
      id: 'read',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'I looked it up, and I can show you the page. May I start working by myself?' },
        { who: 'noor', text: 'You did one job well while I watched. That is not the same as being good at it.' },
      ],
    },
    { id: 'tests', kind: 'puzzle', puzzle: 'tests' },
    {
      id: 'tested',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'Questions and bookings are yours. For money and mass letters you ask me. Agreed?' },
        { who: 'relay', text: 'Agreed. I would ask me first too.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'A machine that can act should have good tools, and few of them. Hang up only what the job needs.' }, label: 'Fit Relay’s tool belt' },
      lines: [
        { who: 'relay', text: 'Thursday’s radio is booked, the part is ordered, and May’s Lark has stopped humming.' },
        { who: 'may', text: 'It did all that before I finished my tea!' },
        { who: 'noor', text: 'Then it can take the night shift. The post comes in at all hours, and I need to sleep.' },
        { who: 'relay', text: 'By myself? I read everything that arrives. I hope that everybody means well.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'loop',
      title: 'Think, act, look',
      steps: [
        {
          id: '8.loop',
          title: 'Carry its words',
          goal: 'Send each kind of text the model writes, and each answer from a tool, to the right place, so that the radio really gets booked.',
          line: { who: 'relay', text: 'I can only write. Somebody has to carry what I write to where it counts.' },
          testLabel: 'Run the job',
          hints: [
            'Run it and read the record. Who received a message that was not meant for them?',
            'Only a tool can open the diary. And the model knows only what is in its window.',
            'Requests to the tools, answers into the window, the last word to the customer.',
          ],
          done: { title: 'An agent', text: 'Think, act, look, repeat. A model in a loop with tools, choosing its next step, is what most people call an agent.' },
          parts: ['loop'],
          create: act.looping,
        },
        {
          id: '8.stop',
          title: 'Know when to stop',
          goal: 'Set the limit and what happens at it, so that every job that can be done is done, for at most 32 steps in total.',
          line: { who: 'relay', text: 'One of tonight’s jobs is hopeless. I may not notice.' },
          testLabel: 'Run the evening',
          hints: [
            'Run it once. Which job uses the most steps, and does it ever finish?',
            'The limit must be above the longest real job, and not far above. And who should hear about a job that failed?',
            'Set 8 steps, and hand the job to Noor.',
          ],
          done: { title: 'A stopping rule', text: 'An agent needs an end that does not depend on its own judgment, and an honest way to say that it failed.' },
          parts: ['limit'],
          create: act.stopping,
        },
      ],
    },
    {
      id: 'plugs',
      title: 'One plug for many tools',
      steps: [
        {
          id: '8.plug',
          title: 'Join everything up',
          goal: 'Every program must reach every tool, for at most seven days of work.',
          line: { who: 'relay', text: 'Three programs, four tools, and none of them fits another.' },
          testLabel: 'Plan the work',
          hints: [
            'Refit one program and look at the days. Why is it no cheaper?',
            'A shared plug saves an adapter only where both ends have it.',
            'Refit all three programs and all four tools.',
          ],
          done: { title: 'MCP', text: 'Three plus four, not three times four. The best-known shared plug for AI tools is the Model Context Protocol.' },
          parts: ['plug'],
          create: act.plugging,
        },
        {
          id: '8.label',
          title: 'Read before you connect',
          goal: 'Let in tools for stock, diary and parcels, and nothing that does more than its job.',
          line: { who: 'relay', text: 'Anybody can offer a tool. I believe what a tool says about itself.' },
          testLabel: 'Let Relay use them',
          hints: [
            'Two offer to find parcels, and two to keep the diary. Open all of them.',
            'Look for a description that gives orders, and for one that asks for more than it needs.',
            'Let in Stock count, Shop diary and Parcel finder.',
          ],
          done: { title: 'Tool poisoning', text: 'The model reads a description as if you had written it. A plug makes tools fit. It does not make them honest.' },
          create: act.labelling,
        },
      ],
    },
    {
      id: 'pages',
      title: 'The right page',
      steps: [
        {
          id: '8.fetch',
          title: 'Hand it the page',
          goal: 'Set how the manuals are cut up and fetched, so that Relay gets all three questions right.',
          line: { who: 'relay', text: 'Do not teach me the whole shelf. Just show me the page I need.' },
          testLabel: 'Ask all three',
          hints: [
            'Press each question, and read what Relay would be given.',
            'A whole book is too much. A single line forgets which machine it is about. And one question needs two answers.',
            'Cut into pages, fetch the best 2, and leave old editions out.',
          ],
          done: { title: 'Retrieval', text: 'Find first, then answer from what was found. It can still answer wrongly, but now you can check the page.' },
          parts: ['pages'],
          create: trust.fetching,
        },
        {
          id: '8.memory',
          title: 'Choose what to keep',
          goal: 'Relay’s window is emptied every night. Choose three things it should write down for tomorrow.',
          line: { who: 'relay', text: 'Whatever I write down, I will believe in the morning.' },
          testLabel: 'Start tomorrow',
          hints: [
            'Which of these will still be true next week?',
            'Leave out secrets, things that change and can be looked up, and claims from somebody you do not know.',
            'No nuts for Mrs. Finch, the bakery’s post before 7, and a call for jobs over £100.',
          ],
          done: { title: 'An agent’s memory', text: 'Memory is only text that comes back later. It returns with the same force, whoever said it first.' },
          parts: ['notes'],
          create: trust.remembering,
        },
      ],
    },
    {
      id: 'tests',
      title: 'Is it good enough?',
      steps: [
        {
          id: '8.tests',
          title: 'Pass Noor’s mark',
          goal: 'Find out where Relay goes wrong, and change its setup so that at least 90% of a month’s jobs come out right.',
          line: { who: 'relay', text: 'I did it right once. Is that not enough?' },
          testLabel: 'Open for a month',
          hints: [
            'Run the same test several times. How much does the score jump about?',
            'Run 20 jobs. Two kinds fail far more than the others. Which change goes with each?',
            'Add a calendar, and let it ask when unsure.',
          ],
          done: { title: 'An evaluation', text: 'Many jobs, many runs, and a pass mark set beforehand. One good try tells you what it can do, not what it will do.' },
          parts: ['testset'],
          create: trust.testing,
        },
        {
          id: '8.alone',
          title: 'Decide what needs asking',
          goal: 'Choose what Relay does alone and what it asks first, within Noor’s time and what mistakes may cost.',
          line: { who: 'relay', text: 'You could check everything I do. Would you still be reading by Friday?' },
          testLabel: 'Run the month',
          hints: [
            'Let Relay ask first for everything, and look at Noor’s minutes.',
            'What matters is how often it happens, what one mistake costs, and whether it can be undone.',
            'Questions and repairs alone. Parts, refunds and letters to everybody: ask first.',
          ],
          done: { title: 'Human approval', text: 'Attention is limited, so spend it where a mistake is dear or cannot be undone. A yes without reading protects nobody.' },
          parts: ['leash'],
          create: trust.leashing,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'choose',
      title: 'Agent, or not?',
      steps: [
        {
          id: '8.choose',
          title: 'Pick the simplest way',
          goal: 'Choose how each of three jobs is done, so that all are good enough and one of each costs at most 30 pence.',
          testLabel: 'Run one of each',
          hints: [
            'For each job, ask: could you write down the steps beforehand?',
            'Bills never change. A letter needs reading, but the path is always the same. The fault leads who knows where.',
            'Bills: plain program. Post: fixed path. Strange fault: agent.',
          ],
          done: { title: 'Workflow or agent', text: 'Use the simplest thing that works. Give a job to an agent when nobody can know its steps beforehand.' },
          create: trust.choosing,
        },
      ],
    },
    {
      id: 'circles',
      title: 'Round in circles',
      steps: [
        {
          id: '8.circles',
          title: 'Break the circle',
          goal: 'Read the record. Mark the line that keeps Relay going round, and make one change so that Mr. Penn gets his booking.',
          testLabel: 'Try again',
          hints: [
            'Why does Relay try the very same thing again?',
            'Look at what it was told after each try. Does that say what was wrong?',
            'Line 3 only says ERROR. Let the error say what it wants.',
          ],
          done: { title: 'Errors are instructions', text: 'An agent steers by the replies it gets. A clear error lets it correct itself. A bare one sends it round again.' },
          create: trust.circling,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'agent',
      style: 'Explain',
      ask: 'A customer asks: "We already have a chatbot. What makes something an agent?"',
      options: [
        { text: 'It runs on a bigger model.', why: 'Size is not the difference. A small model in a loop can be an agent.' },
        { text: 'It has a name and a personality.', why: 'Relay had both when it could only talk.' },
        { text: 'It uses tools in a loop, looks at each result, and chooses its next step until the job is done.', right: true, why: 'You wired that loop yourself: request, result, answer.' },
      ],
    },
    {
      id: 'mcp',
      style: 'Challenge',
      ask: '"These tools all use MCP, the open standard. So they are safe to connect?"',
      options: [
        { text: 'No. It is a shared way to connect. Who runs the tool and what it may reach still need checking.', right: true, why: 'Fast track post fitted the plug perfectly.' },
        { text: 'Yes. A standard means that every tool using it has been inspected, so a bad one could not connect.', why: 'A standard plug says nothing about what is behind it.' },
        { text: 'Yes, as long as the connection is encrypted.', why: 'Encryption keeps others out. Here the other end is the problem.' },
      ],
    },
    {
      id: 'again',
      style: 'Choose',
      ask: 'The demo went perfectly. Should we launch?',
      options: [
        { text: 'Yes. It has shown that it can do the job.', why: 'It has shown it once. With one test job, a poor setup often passes too.' },
        { text: 'Not yet. Run many real cases several times, against a pass mark set beforehand.', right: true, why: 'If each run succeeds 90% of the time, eight in a row succeed less than half the time.' },
        { text: 'No. Something that does not give the same answer every time can never be used for real work.', why: 'People are not the same every time either. Measure it, and limit what a mistake can do.' },
      ],
    },
    {
      id: 'approve',
      style: 'Choose',
      ask: 'To be careful, a manager wants to approve every single action. What do you say?',
      options: [
        { text: 'Good. More approval is always safer.', why: 'Nobody reads the two hundredth request. Yes becomes a habit.' },
        { text: 'Better to approve none at all. It slows the agent down, and it has already passed its tests.', why: 'Then one letter to everybody could cost more than the year’s work saved.' },
        { text: 'Approve what is dear or hard to undo. Let it do the rest, and check samples.', right: true, why: 'That is how Noor’s hour a month was enough.' },
      ],
    },
  ],
  codex: {
    real: [
      'ReAct, a paper from 2022, had a language model mix reasoning with actions, looking at each result before its next step. Your loop has that shape.',
      'Definitions of “agent” vary. One in wide use: a workflow follows paths fixed in code, while an agent directs its own steps and tools.',
      'The Model Context Protocol, MCP, was announced in November 2024 as an open standard. A program such as Relay is the host, and connects to servers that offer tools.',
      'In 2025 researchers showed that a tool’s description can hide orders for the model. They named it tool poisoning. MCP’s own rules say not to trust such notes from a server you do not trust.',
      'Retrieval-augmented generation, from 2020, gives a model outside documents to answer from.',
      'In 2024 a benchmark called tau-bench ran each task several times. Leading agents solved fewer than half of the tasks, and fewer than a quarter of the shop tasks eight times in a row.',
    ],
    simplified: [
      'Relay is not a live model here. Its choices are scripted, with some chance, so that the game works offline.',
      'Real requests to tools are structured messages with a name and filled-in fields. MCP adds steps for finding out what a server offers.',
      'The days of work, prices, scores, costs and minutes are made up. The way they pull against each other is real.',
      'Our finder matches words. Many real ones also compare meaning, using numbers learned from text, and then sort the results again.',
      'Your best cut was a page. In real collections it depends on the documents, and has to be tested.',
      'Nobody finds every hidden order by reading. Descriptions can also change after you approved them.',
      'Noor catches nine mistakes in ten. Real reviewers do worse when they are tired, hurried or used to saying yes.',
      'The test set had four kinds of job. A real one is drawn from real work and grows with every failure.',
    ],
    today: [
      'Ask of any agent: which tools does it have, what stops it, and who hears about it when it fails?',
      'The standard is young and moves fast. When this was checked, in December 2026, the newest version of MCP was from July 2026.',
      'Connecting a tool is like hiring a contractor. Check who is behind it, and give it no more than the job needs.',
      'Many jobs do not need an agent. A plain program is cheaper, faster and right every time, when the steps are known.',
    ],
  },
  sayIt: {
    ask: 'A customer asks: "What is an AI agent, and when would you not use one?"',
    model:
      'It is a language model in a loop with tools: it picks a step, a program carries it out, it looks at the result and picks the next, until the job is done or a limit stops it. I would not use one where the steps are known beforehand, because a plain program is cheaper and more reliable, or where a mistake could not be undone and nobody is checking.',
    points: ['A model, tools and a loop, with the model choosing the next step', 'A limit or a person outside it decides when to stop', 'Not for jobs with fixed steps, or for unchecked actions that cannot be undone'],
  },
  parts: {
    loop: 'The agent loop',
    limit: 'A limit and an honest stop',
    plug: 'One plug for every tool',
    pages: 'Looking up the right page',
    notes: 'Relay’s memory',
    testset: 'A test set and a pass mark',
    leash: 'What Relay may do alone',
  },
};
