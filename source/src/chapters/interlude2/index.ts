import type { ChapterDef } from '../../engine/types';
import { CAST, THEME } from '../ch5/shop';
import * as a from './activities';
import { drawShop } from './shop';

export const interlude2: ChapterDef = {
  id: 'interlude2',
  title: 'Many cheap machines',
  year: '2004',
  idea: 'How a search answers in a blink, and how many cheap machines do what one cannot.',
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
        { who: 'penn', text: 'Every shop has a page now. I searched for bread and got nine thousand answers, and not ours.' },
        { who: 'relay', text: 'I would have to read every page, every time somebody asks.' },
        { who: 'ida', text: 'Read them once, before anybody asks. Then look things up.' },
      ],
    },
    { id: 'find', kind: 'puzzle', puzzle: 'find' },
    {
      id: 'found',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Ours comes first. But the web grows every night, and reading it takes me weeks.' },
        { who: 'penn', text: 'One great computer costs a house. Forty old office machines cost a van.' },
      ],
    },
    { id: 'keep', kind: 'puzzle', puzzle: 'keep' },
    {
      id: 'served',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Two of them died this morning. No customer noticed.' },
        { who: 'penn', text: 'Good. My knees could learn from that.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'Then expect them to break, and plan the shop around it.' }, label: 'Fill the shelves' },
      lines: [
        { who: 'relay', text: 'Many cheap parts, and copies of everything that matters.' },
        { who: 'may', text: 'The whole county finds you now. Orders have trebled.' },
        { who: 'relay', text: 'And they all arrive at once.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'find',
      title: 'Find it without reading it',
      steps: [
        {
          id: 'interlude2.list',
          title: 'Answer without rereading',
          goal: 'Read each page once, ahead of time. Then answer "rye bread" from your list alone.',
          line: { who: 'relay', text: 'Press a page and I note which words it holds, and where.' },
          testLabel: 'Answer the search',
          hints: [
            'Read all six pages first. Watch the list on the right grow.',
            'A page answers only if it appears on both the RYE line and the BREAD line.',
            'Read every page, then press 1, 2 and 6.',
          ],
          done: { title: 'A search index', text: 'A list from each word to its pages. Looking up is quick however many pages there are.' },
          parts: ['wordlist'],
          create: a.listing,
        },
        {
          id: 'interlude2.rank',
          title: 'Put ours first',
          goal: 'Three pages hold both words. Get the bakery to the top, and keep it there when somebody cheats.',
          line: { who: 'relay', text: 'Saying a word often proves little. What do other pages point at?' },
          testLabel: 'Show results',
          hints: [
            'Each arrow is one page recommending another. Count them all, then look at who is first.',
            'Empty pages are easy to make. Should their links count as much as a well-linked page’s?',
            'Count every arrow, then switch on Weigh links.',
          ],
          done: { title: 'Link ranking', text: 'A link is a vote, and a vote from a well-linked page counts more. Google started from this.' },
          create: a.ranking,
        },
      ],
    },
    {
      id: 'keep',
      title: 'Lose one, keep going',
      steps: [
        {
          id: 'interlude2.deal',
          title: 'Share out the reading',
          goal: 'Twelve bundles of pages and eight machines. Deal every bundle so the whole job is done by tick 6.',
          line: { who: 'relay', text: 'They read at the same time. Press a machine to give it the next bundle.' },
          testLabel: 'Start reading',
          hints: [
            'The job takes as long as the busiest machine.',
            'Keep every machine’s total at six or less. The biggest bundle should be alone.',
            'Give the 6 to its own machine, then pair big bundles with small ones.',
          ],
          done: { title: 'Split and join', text: 'Many machines each do a share, and the answers are joined. This is the heart of MapReduce.' },
          create: a.dealing,
        },
        {
          id: 'interlude2.copies',
          title: 'Survive two breakdowns',
          goal: 'Two machines will die this morning. Keep enough copies, and give their work to others, so every bundle gets read.',
          line: { who: 'relay', text: 'Choose the copies, start the morning, then pick who takes over.' },
          testLabel: 'Check the work',
          hints: [
            'Where are the copies of a bundle? What if both machines holding it die?',
            'Two machines can die, so a bundle needs more than two homes.',
            'Keep 3 copies. After each death, press a machine that holds a copy.',
          ],
          done: { title: 'Replication', text: 'Keep copies and redo lost work. With enough machines, breakdowns are normal, not emergencies.' },
          parts: ['copies'],
          create: a.copying,
        },
      ],
    },
  ],
  challenges: [],
  recap: [
    {
      id: 'cheap',
      style: 'Explain',
      ask: 'A customer asks: "Why buy many cheap machines instead of one excellent one?"',
      options: [
        { text: 'Cheap machines are simpler and never break, so nothing is lost and nobody has to look after them.', why: 'They break often. The design expects it.' },
        { text: 'The work can be shared and grown a machine at a time, and one failure need not stop it.', right: true, why: 'Two of your eight died, and every bundle was read.' },
        { text: 'One machine could not run a search at all.', why: 'It could, until there is more to read than it can finish.' },
      ],
    },
    {
      id: 'cost',
      style: 'Choose',
      ask: 'A team wants five copies of every file "to be safe". What would you weigh?',
      options: [
        { text: 'More copies survive more failures, but cost disk, and every change must reach them all.', right: true, why: 'Three copies cost three times the disk, and survived two deaths.' },
        { text: 'Nothing: more copies are always better.', why: 'Each one costs space and upkeep.' },
        { text: 'One copy is enough if the machine is new.', why: 'A new machine can still fail, and takes its disk with it.' },
      ],
    },
    {
      id: 'index',
      style: 'Challenge',
      ask: 'Someone says: "Searching is slow? Just buy a faster computer." Your reply?',
      options: [
        { text: 'Yes, speed is always the answer.', why: 'Twice the speed still reads every page.' },
        { text: 'Search fewer pages at a time, and hope that the answer is usually somewhere among the first ones.', why: 'Then answers go missing.' },
        { text: 'Look first at what the search reads. An index can avoid reading almost everything.', right: true, why: 'Your search read two lines of a list instead of six pages.' },
      ],
    },
  ],
  codex: {
    real: [
      'Search engines existed before Google. Archie, around 1990, searched lists of files on the internet.',
      'Google began as a research project that used the links between pages to rank them, over at least 24 million pages in 1998.',
      'In 2004 Google described MapReduce: split a job across thousands of ordinary computers, and run failed parts again elsewhere.',
      "Google's file system, described in 2003, kept several copies of each piece of a file, typically three, on cheap machines.",
      'Pages became apps: JavaScript was announced in 1995, and Gmail opened as a test in 2004. Linux, shared code from 1991, ran much of it.',
    ],
    simplified: [
      'Six pages and eight machines. Real search covers billions of pages on many thousands of machines.',
      'Our links are counted in one round. The real method repeats the counting until it settles, and uses many other signals.',
      'The machine dealing out the work never fails here. Real systems have to plan for that too.',
      'Copies sit on neighbouring machines. Real systems spread them across racks and buildings.',
      'Only finished-or-not work is shown. A real job also joins partial answers in a second stage, which can fail too.',
    ],
    today: [
      'Databases, shops and AI assistants use indexes to find things without reading everything.',
      'Cloud services assume machines fail. Copies and retries are why you rarely notice.',
      'Splitting work across many small workers is also how AI models are trained.',
      'Many machines cost something too: coordination, power, and the work of keeping copies in step.',
    ],
  },
  sayIt: {
    ask: 'How does a search engine answer in a blink, over more pages than one machine can hold?',
    model:
      'It reads the pages beforehand and builds an index from each word to the pages holding it, then ranks matches partly by their links. The index is split across many cheap machines that work at once, with copies of everything, so a failed machine’s share is redone elsewhere.',
    points: ['Pages are indexed ahead of time', 'Work and data are split across many machines', 'Copies and redoing work cover failures'],
  },
  parts: {
    wordlist: 'Search index',
    copies: 'Split work and copies',
  },
};
