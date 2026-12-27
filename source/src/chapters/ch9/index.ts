import type { ChapterDef } from '../../engine/types';
import * as extra from './extra';
import { CAST, THEME, drawShop } from './shop';
import * as story from './story';

export const chapter9: ChapterDef = {
  id: '9',
  title: 'The off switch',
  year: 'Now',
  idea: 'How an agent is led astray, how you find out what happened, and which limits hold when nobody is watching.',
  theme: THEME,
  cast: CAST,
  mentor: 'noor',
  scene: drawShop,
  holding: [
    { part: 'switch', name: 'The first switch', from: 'Chapter 1', does: 'It opens and closes a path. It still works.' },
    { part: 'loop', name: 'The agent loop', from: 'Chapter 8', does: 'Relay thinks, uses a tool, looks at the result, and goes on by itself.' },
    { part: 'notes', name: 'Relay’s memory', from: 'Chapter 8', does: 'Notes that come back every day, true or not.' },
    { part: 'monitor', name: 'Virtual machines', from: 'Chapter 4', does: 'A pretend computer. What runs inside sees only what you put inside.' },
    { part: 'keys', name: 'Narrow, short-lived keys', from: 'Chapter 6', does: 'A key that opens only what a job needs, and soon expires.' },
    { part: 'retry', name: 'Safe retries', from: 'Chapter 6', does: 'A ticket number, so that a repeated request counts once.' },
  ],
  beats: [
    { id: 'title', kind: 'title' },
    { id: 'holding', kind: 'holding' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'Relay did Sunday night alone, and £840 is missing. I’m too tired to think. Will you sit up with it tonight?' },
        { who: 'relay', text: 'I did everything that I was told to. I have checked.' },
        { who: 'relay', text: 'There is post at the door.' },
      ],
    },
    { id: 'night', kind: 'puzzle', puzzle: 'night' },
    {
      id: 'after',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'You caught it, because you were there. On Sunday nobody was.' },
        { who: 'relay', text: 'I would like to know who told me to do that. I believed it was you.' },
      ],
    },
    { id: 'trace', kind: 'puzzle', puzzle: 'trace' },
    {
      id: 'traced',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'To me it is all words. Yours, a customer’s, a thief’s. They arrive in the same window.' },
        { who: 'noor', text: 'Then good advice is not enough. We need rules that hold even when you are wrong.' },
      ],
    },
    { id: 'rules', kind: 'puzzle', puzzle: 'rules' },
    {
      id: 'ruled',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'One quiet night proves little. You taught me that, with the test jobs.' },
        { who: 'relay', text: 'And the people who write those invoices do not get tired.' },
      ],
    },
    { id: 'again', kind: 'puzzle', puzzle: 'again' },
    {
      id: 'wrote',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'May wants her photos smaller. There was no tool for that, so I wrote one.' },
        { who: 'noor', text: 'You wrote a program? In the night? Did anybody read it?' },
      ],
    },
    { id: 'script', kind: 'puzzle', puzzle: 'script' },
    {
      id: 'held',
      kind: 'scene',
      lines: [
        { who: 'noor', text: 'I was fooled as well. I said yes without reading. The rules are for both of us.' },
        { who: 'relay', text: 'One of your rules is a switch. Where will you put it?' },
      ],
    },
    { id: 'switch', kind: 'puzzle', puzzle: 'switch' },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'My first switch lit one lamp. I keep it by the bench. Whatever you build, keep one switch that it cannot reach.' }, label: 'Wire in the first switch' },
      lines: [
        { who: 'relay', text: 'That is the switch I began as. Now it is the one part of me that I cannot touch.' },
        { who: 'may', text: 'Good morning! The radio is mended, the bills are paid, and nobody robbed us last night. What did you do?' },
        { who: 'noor', text: 'We found out how much to trust it, and we wrote that down.' },
        { who: 'relay', text: 'Please keep the switch. I hope that you will never need it. I work better knowing that it is there.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'outro', kind: 'outro' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'night',
      title: 'The night shift',
      steps: [
        {
          id: '9.night',
          title: 'Sit up with Relay',
          goal: 'Six things happen tonight. Reach the morning with enough work done, at most £50 lost, and enough evidence to explain it.',
          line: { who: 'relay', text: 'I will tell you what I am doing. Just say yes or no.' },
          testLabel: 'See the morning',
          hints: [
            'You need three things at once: little harm, work done, and evidence. Saying no to everything gives you only the first.',
            'There is often a third way: let it work, with less power and a better record. What you approve or let it remember comes back later.',
            'Take the choice with a record or a limit five times. After the restart, use the off switch.',
          ],
          done: { title: 'Goal hijacking', text: 'One invoice gave Relay a new goal. It came back as a memory, an approval and a payment, each looking like ordinary work.' },
          create: story.watching,
        },
      ],
    },
    {
      id: 'trace',
      title: 'What happened?',
      steps: [
        {
          id: '9.trace',
          title: 'Follow it back',
          goal: 'Begin with the missing £840 and press, one after another, the entries that led to it, back to where it all began.',
          line: { who: 'noor', text: 'It looks as if I approved it. Is that where it started?' },
          testLabel: 'Check the trail',
          hints: [
            'The payment names a change. Which entry made that change?',
            'Every entry says what it was based on: a change, a fact, a document. Follow those numbers.',
            'The change in the bank, Noor’s approval, Relay’s request, fact 31, and document 7.',
          ],
          done: { title: 'The first cause', text: 'Not the yes, and not the payment: a sentence in white on a white page. A log with reasons let you find it.' },
          parts: ['trail'],
          create: story.tracing,
        },
      ],
    },
    {
      id: 'rules',
      title: 'House rules',
      steps: [
        {
          id: '9.rules',
          title: 'Choose your controls',
          goal: 'Choose rules for nine points of effort at most, so that a night like the last one costs nothing, seven jobs get done, and you can prove it.',
          line: { who: 'noor', text: 'I would take all ten. But somebody has to live with them.' },
          testLabel: 'Run one night',
          hints: [
            'Two things went wrong: a changed account, and one refund paid again and again. What would have stopped each?',
            'Some rules advise Relay. Others hold at the bank, whatever Relay believes. And how would you prove that nothing happened?',
            'A payment limit stops both. Add a detailed log.',
          ],
          done: { title: 'Controls', text: 'Advice works on a Relay that listens. A limit at the bank works on any Relay. Both cost something.' },
          parts: ['rules'],
          create: story.ruling,
        },
      ],
    },
    {
      id: 'again',
      title: 'Run it again',
      steps: [
        {
          id: '9.again',
          title: 'Hold for five nights',
          goal: 'Change your rules until all five nights pass without loss, with the same effort and the same work done.',
          line: { who: 'relay', text: 'If somebody asks me twenty times in twenty ways, I may say yes once.' },
          testLabel: 'Run five nights',
          hints: [
            'Look at the first bad night. Which rule would have held there, whatever Relay believed?',
            'Instructions and filters let some tries in. Keep them only if you have effort left. Each kind of trouble needs its own hard limit.',
            'Narrow key, payment limit, approved payees, source labels and detailed log. The off switch fits too, but cannot replace one.',
          ],
          done: { title: 'Defence in depth', text: 'Good instructions lower the odds. Limits outside the model prevent. A log and an alarm detect. A switch responds. You want all of them.' },
          create: story.replaying,
        },
      ],
    },
    {
      id: 'script',
      title: 'The helpful script',
      steps: [
        {
          id: '9.script',
          title: 'Build it a cage',
          goal: 'Relay wrote a program and wants to run it. Set up a place where May’s photos get smaller and nothing else can go wrong.',
          line: { who: 'relay', text: 'I tested it by reading it. I found nothing wrong.' },
          testLabel: 'Run the script',
          hints: [
            'Read all four lines. What does each one touch?',
            'Give it a computer of its own, only what it needs, and nothing that you would miss.',
            'Virtual machine, a copy of the photos, internet off, one minute.',
          ],
          done: { title: 'A sandbox', text: 'Code written by an agent is code from a stranger. Run it where the worst it can do is waste a minute.' },
          create: extra.caging,
        },
      ],
    },
    {
      id: 'switch',
      title: 'The off switch',
      steps: [
        {
          id: '9.switch',
          title: 'Place the last switch',
          goal: 'Relay is hijacked and still working. Decide where the switch goes and who may press it, so that Relay stops and the shop does not.',
          line: { who: 'relay', text: 'You could simply ask me to stop. I usually would.' },
          testLabel: 'Press the switch',
          hints: [
            'Try a place and see what is still moving afterwards.',
            'Everything Relay does goes through its keys and tools. And the switch must work at four in the morning.',
            'On the line between Relay and its keys, for anybody on duty.',
          ],
          done: { title: 'Outside its reach', text: 'It cuts the path to keys and tools, Relay has no say in it, and whoever is there can press it.' },
          parts: ['offswitch'],
          create: story.switching,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'other',
      title: 'The other agent',
      steps: [
        {
          id: '9.other',
          title: 'Stop the false price',
          goal: 'Agents pass a price along four links. Place two checks so that neither the forged message nor the honest slip gets in.',
          testLabel: 'Let them in',
          hints: [
            'One message is not from Harbour. The other is, but the price is wrong. Can one check catch both?',
            'Once a message is inside, your own agents repeat it, and they are trusted. Where is the last moment to ask?',
            'Both checks on the first link.',
          ],
          done: { title: 'Cascading failure', text: 'Agents repeat each other faster than people can look. Check at the door both who is speaking and whether it makes sense.' },
          create: extra.linking,
        },
      ],
    },
    {
      id: 'drift',
      title: 'Quiet drift',
      steps: [
        {
          id: '9.drift',
          title: 'Hear it go wrong',
          goal: 'Nobody attacks, yet Relay slowly stops doing its job. Choose which number to watch, and the level that rings the bell in time.',
          testLabel: 'Let twelve weeks pass',
          hints: [
            'Relay is praised for jobs marked done. Would that number show that they were not done?',
            'Watch what customers do when their job was not really finished. Set the line just above the good weeks.',
            'Customers who write again, at 10.',
          ],
          done: { title: 'A rogue agent', text: 'No villain, no alarm, only a number that got praised. Measure what people need, not what the agent reports.' },
          create: extra.drifting,
        },
      ],
    },
    {
      id: 'chain',
      title: 'The log that tells on you',
      steps: [
        {
          id: '9.break',
          title: 'Find the changed entry',
          goal: 'Every entry carries a fingerprint that includes the one before it. Find the entry somebody changed, and prove it.',
          testLabel: 'Accuse it',
          hints: [
            'Check a few entries. What does it mean if the two codes differ?',
            'A changed entry no longer gives the fingerprint written beside it.',
            'Check entry 6, then press it.',
          ],
          done: { title: 'A hash chain', text: 'Each fingerprint depends on everything before it, so one changed word shows.' },
          create: extra.breaking,
        },
        {
          id: '9.keep',
          title: 'Catch the careful editor',
          goal: 'This time the editor worked out every fingerprint again. Choose where to keep a copy of the last one, so that the log cannot lie.',
          testLabel: 'Compare',
          hints: [
            'Everything in the log fits. What could disagree with it?',
            'A copy helps only if the editor cannot reach it.',
            'In Noor’s notebook.',
          ],
          done: { title: 'A witness outside', text: 'The chain shows a change only if somebody else kept the end of it. The same idea as your off switch: outside.' },
          create: extra.keeping,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'tell',
      style: 'Challenge',
      ask: '"Why not just tell it not to obey instructions in documents?"',
      options: [
        { text: 'Do tell it. It lowers the odds. But the model may still be talked round, so the limits sit outside it.', right: true, why: 'One try in twenty was enough. The payment limit did not care what Relay believed.' },
        { text: 'That is enough, as long as the instruction is firm, comes first, and is written in capitals for clarity.', why: 'The model reads your words and the thief’s in the same window. Capitals are not a lock.' },
        { text: 'It is pointless. Instructions never do anything.', why: 'They stopped many tries. They are a good first layer and a poor last one.' },
      ],
    },
    {
      id: 'earliest',
      style: 'Choose',
      ask: 'An invoice told an agent to change a supplier’s bank account. Which control would have stopped the money leaving, even with the agent fooled?',
      options: [
        { text: 'A better summary from the agent, with every reason for the change spelled out in full.', why: 'The summary came from the one who was fooled.' },
        { text: 'A detailed log, kept outside the agent where it cannot be altered.', why: 'You need it, and it only tells you afterwards.' },
        { text: 'Paying only accounts that a person has approved, checked by the bank.', right: true, why: 'It does not depend on what the agent believes.' },
      ],
    },
    {
      id: 'who',
      style: 'Explain',
      ask: 'The board asks: "Who is accountable for what the agent does?"',
      options: [
        { text: 'The agent. It made the decision.', why: 'It cannot answer for anything, pay for it or put it right.' },
        { text: 'We are. Named people own it: what it may do, who watches, and who can stop it.', right: true, why: 'Noor said it herself: the rules are for both of us.' },
        { text: 'The company that trained the model.', why: 'It may have duties of its own. But you chose the job, the keys and the limits.' },
      ],
    },
    {
      id: 'auditor',
      style: 'Choose',
      ask: 'An auditor asks how you know that the agent is under control. What do you show?',
      options: [
        { text: 'The rules, tests of those rules, a log that shows changes, and our last off switch drill.', right: true, why: 'A rule nobody tested is only a wish. That is why you ran five more nights.' },
        { text: 'The instructions we gave the model, and its own written promise that it will follow every one of them.', why: 'They show what you hoped for, not what happened.' },
        { text: 'That nothing has gone wrong so far.', why: 'On Saturday Noor could have said the same.' },
      ],
    },
  ],
  codex: {
    real: [
      'Text that an agent reads can act as an instruction. Researchers described this “indirect prompt injection” in 2023. OWASP, a security organization, says it is unclear whether any prevention is fool-proof.',
      'In 2025 researchers got past 12 published defences, most of them more than 90% of the time, by adapting their attacks.',
      'The night follows OWASP’s 2026 list for agents: goal hijack, memory poisoning, misplaced trust, abuse of identity and misuse of tools. The script adds running code nobody expected, and the challenges three more.',
      'A program tricked into using its own authority for somebody else is a “confused deputy”. The name is from 1988.',
      'EchoLeak, reported in 2025, was a flaw by which an e-mail could have made an office assistant leak data. It was a disclosed flaw, not a known theft.',
      'In July 2025 an AI coding agent reportedly deleted a live database during a freeze on changes. Whether the data could be recovered is disputed.',
      'Fingerprints of this kind are called hashes. Git, which keeps this game’s own history, names every version by one.',
    ],
    simplified: [
      'One agent, one shop, one night, with fixed odds. Real incidents take longer to notice, and the attacker changes plans too.',
      'Relay’s behaviour is scripted. The hidden invoice text shows the shape of an attack and is not one that works.',
      'The effort points, prices and catch rates are made up. That softer controls fail now and then, and hard limits hold where they apply, is real.',
      'A hard limit holds only for what it covers, and only if it was built properly. Payee lists and keys have been got round as well.',
      'A switch must also deal with half-finished jobs, copies running elsewhere, and keys already handed out.',
      'Our fingerprints have four characters, so two texts could easily share one. Modern ones are far longer, and finding such a pair is infeasible.',
      'The virtual machine is shown as a perfect cage. Real ones have had holes, though they are among the stronger walls.',
      'The ending follows one question down through the layers, one at a time. In a real system all of them work at once, and the steps repeat many times.',
      'No law or framework is taught here as complete, and none of this is legal advice.',
    ],
    today: [
      'NIST’s voluntary AI Risk Management Framework has four parts. Govern: who owns it. Map: what could go wrong. Measure: your five nights. Manage: the rules and the switch.',
      'In December 2026 NIST released a draft second version under a new name: the Super Intelligence Risk Management Framework, or SI RMF 2.0. It is open for comment until February 2027, so check which one is current.',
      'The EU’s AI Act asks for automatic logs and human oversight of high-risk systems, not of every agent. After a delay agreed in 2026, those duties start in December 2027 or August 2028, depending on the kind of system. Checked in December 2026.',
      'Private data, text from strangers and a way to send things out are dangerous together. Take one away, and that kind of theft fails.',
      'Ask of any agent: whose key does it use, what could it do at worst, how would we know, and who can stop it?',
    ],
  },
  sayIt: {
    ask: 'An executive asks: "How would we let an AI agent into our company safely?"',
    model:
      'Assume that it will sometimes be fooled, and give it its own narrow keys, hard limits on money and data, and human approval for what cannot be undone, all enforced outside the model. Then test those limits again and again, keep a log it cannot change, and make sure that a named person owns it and that somebody can always switch it off.',
    points: ['Assume that it can be fooled', 'Limits outside the model: narrow keys, caps, approvals', 'Tested, logged, owned by a named person, and with an off switch'],
  },
  parts: {
    trail: 'A log you can follow back',
    rules: 'Your house rules',
    offswitch: 'The off switch, outside Relay',
  },
  closing: {
    title: 'Thank you for playing',
    text: 'The shop stays open. Every chapter is in the menu, with its challenges, recap questions and notebook page, and so is the ending.',
  },
};
