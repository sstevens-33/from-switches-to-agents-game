import type { ChapterDef } from '../../engine/types';
import * as extra from './extra';
import * as guess from './guess';
import * as scale from './scale';
import * as see from './see';
import { CAST, THEME, drawShop } from './shop';

export const chapter7: ChapterDef = {
  id: '7',
  title: 'The next word',
  year: '2020',
  idea: 'How a machine learns from examples, what a language model really does, and why it makes things up.',
  theme: THEME,
  cast: CAST,
  mentor: 'relay',
  scene: drawShop,
  holding: [
    { part: 'adder8', name: 'The adder', from: 'Chapter 1', does: 'It adds two numbers. An artificial neuron is mostly this, over and over.' },
    { part: 'tables', name: 'Linked tables and an index', from: 'Chapter 6', does: 'The order book: what customers really asked for, found in a blink.' },
    { part: 'copies', name: 'Split work and copies', from: 'The 2004 interlude', does: 'A big job shared out over many cheap machines.' },
    { part: 'compiler', name: 'The compiler', from: 'Chapter 3', does: 'Relay can follow exact rules. Today brings writing that no rule covers.' },
  ],
  beats: [
    { id: 'title', kind: 'title' },
    { id: 'holding', kind: 'holding' },
    {
      id: 'open',
      kind: 'scene',
      lines: [
        { who: 'penn', text: 'Nobody may come in this spring, so everybody writes. Look at that heap!' },
        { who: 'may', text: 'Shaky numbers, odd spellings, “the usual, but no nuts”. Relay, can you read these?' },
        { who: 'relay', text: 'I follow rules. Give me a rule for a handwritten 3.' },
      ],
    },
    { id: 'show', kind: 'puzzle', puzzle: 'show' },
    {
      id: 'seen',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Nobody told me what a 3 is. You only showed me.' },
        { who: 'may', text: 'Then try words. The post is long, and you read it one letter at a time.' },
      ],
    },
    { id: 'cut', kind: 'puzzle', puzzle: 'pieces' },
    {
      id: 'cut-done',
      kind: 'scene',
      lines: [
        { who: 'penn', text: 'It rained on Tuesday’s post. Half the words are smudged.' },
        { who: 'relay', text: 'Then I must guess what came next. Teach me to guess well.' },
      ],
    },
    { id: 'guess', kind: 'puzzle', puzzle: 'guess' },
    {
      id: 'counted',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'So counting works until somebody writes something new. And somebody always does.' },
        { who: 'relay', text: 'I learned the 3 from examples. Could I learn this the same way?' },
      ],
    },
    { id: 'train', kind: 'puzzle', puzzle: 'train' },
    {
      id: 'trained',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'I learned from three hundred messages. The famous models read billions of words.' },
        { who: 'penn', text: 'Then you want a faster clock!' },
      ],
    },
    { id: 'hands', kind: 'puzzle', puzzle: 'hands' },
    {
      id: 'shared',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'We borrowed a big model. Now, Mrs. Finch says the cake is not in the box as it is too big.' },
        { who: 'relay', text: 'What is too big? The cake, or the box?' },
      ],
    },
    { id: 'see', kind: 'puzzle', puzzle: 'see' },
    {
      id: 'answered',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'Right cakes, right hours. And when you did not know, you said so.' },
        { who: 'relay', text: 'Because you asked me to. I will not always manage it, so keep checking.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'It has only ever heard yes, no and numbers. Let it hear us talk.' }, label: 'Give Relay the model' },
      lines: [
        { who: 'relay', text: 'Good morning, Mrs. Finch! Six rolls, four plain scones, no nuts, ready before noon on Saturday. How is your grandson?' },
        { who: 'penn', text: 'It talks like one of us! And the scones? Are they in the oven?' },
        { who: 'relay', text: 'No. I only said so. I have no hands.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'show',
      title: 'Show, don’t tell',
      steps: [
        {
          id: '7.rule',
          title: 'Write a rule',
          goal: 'Mark squares that must have ink or must be bare, so that your rule accepts every 3 in the morning post and nothing else.',
          line: { who: 'relay', text: 'Press a slip to lay it under your rule. What do only the 3s have?' },
          testLabel: 'Open the post',
          hints: [
            'Lay a 3 under the rule, then the 8 and the 5. Where do they differ?',
            'The left side of a 3 is open. Look for a square that is bare in every 3, but inked in the 8, 5 or 9.',
            'Mark one square bare on the left at mid height, and one inked where all the 3s bend. Failures show you which slip to compare.',
          ],
          done: { title: 'Rules run out', text: 'It passed the morning, then stumbled over new hands. Nobody can list every way to write a 3.' },
          create: see.ruling,
        },
        {
          id: '7.learn',
          title: 'Teach by example',
          goal: 'Choose stacks of sorted slips for one artificial neuron to learn from, so that it reads at least 44 of the 48 afternoon slips.',
          line: { who: 'relay', text: 'You pick what I see. I find the weights.' },
          meet: {
            parts: ['neuron'],
            demo: {
              ask: { who: 'relay', text: 'This is an artificial neuron. It adds up ink times weight. All its weights are zero. Show it a 3.' },
              label: 'Show it a 3',
              shows: { who: 'relay', text: 'It was unsure, so every inked square now counts a little more. That is one lesson.' },
            },
          },
          testLabel: 'Let it learn',
          hints: [
            'Look at the afternoon slips. How many kinds of handwriting are there?',
            'It needs both answers, 3 and not 3, in every hand it will meet, and correct labels.',
            'Take all four stacks of 3s and all four stacks of not 3s. Leave the bottom row.',
          ],
          done: { title: 'Machine learning', text: 'Nobody wrote the rule. Each mistake moved the weights. What you showed it decided what it learned.' },
          parts: ['examples'],
          create: see.learning,
        },
      ],
    },
    {
      id: 'pieces',
      title: 'Pieces',
      steps: [
        {
          id: '7.pieces',
          title: 'Join what repeats',
          goal: 'Every piece costs time to read. With seven joins, bring these four lines down to 60 pieces or fewer.',
          line: { who: 'relay', text: 'Join two neighbours once, and they are joined wherever they meet.' },
          testLabel: 'Read the post',
          hints: [
            'Which two letters stand side by side most often in these lines?',
            'Joined pieces can be joined again. Build the word that is hiding in so many others.',
            'T+H, then TH+E, then THE with the space after it, or O with THE. Then look at the B of BREAD.',
          ],
          done: { title: 'Tokens', text: 'Common words become one token, odd ones shatter into many. That is why unusual text costs a model more.' },
          parts: ['pieces'],
          create: see.pieces,
        },
      ],
    },
    {
      id: 'guess',
      title: 'Guess',
      steps: [
        {
          id: '7.bet',
          title: 'Bet on a letter',
          goal: 'For each smudge, spread ten chips over what might come next, so that you do well on average over tomorrow’s post.',
          line: { who: 'relay', text: 'Earlier messages show what usually follows. And people slip, one letter in twenty.' },
          testLabel: 'See tomorrow’s post',
          hints: [
            'Count what the earlier messages said, and share your chips the same way.',
            'Somebody will make a slip of the pen. What happens to you if ELSE has no chips?',
            'About 3, 3, 3 and 1. Then 9 on E and 1 on ELSE. Then 5 and 4, with 1 on ELSE.',
          ],
          done: { title: 'A chance for each', text: 'The best guess is not one letter. It is a chance for every letter, and never quite zero.' },
          create: guess.betting,
        },
        {
          id: '7.count',
          title: 'Look further back',
          goal: 'Relay now bets by counting 300 old messages. Find the look back that guesses best on new ones.',
          line: { who: 'relay', text: 'One letter back tells me little. Is further always better?' },
          testLabel: 'Test the counts',
          hints: [
            'Test a short look and a long one. Compare the columns.',
            'Watch the beginnings it had never seen. Too long a look, and nothing matches.',
            'Look back 4 letters.',
          ],
          done: { title: 'Counting runs out', text: 'Look too far, and nothing matches what was counted. One slip of the pen, and it knows nothing.' },
          parts: ['odds'],
          create: guess.counting,
        },
      ],
    },
    {
      id: 'train',
      title: 'Train it',
      steps: [
        {
          id: '7.train',
          title: 'Beat your own counting',
          goal: 'Train a real network, right here, on the old post. Choose its step size so that its guesses beat counting before the lessons run out.',
          line: { who: 'relay', text: 'It starts with random settings and writes noise. Watch the bottom of the screen.' },
          meet: { parts: ['dial'] },
          testLabel: 'Train it',
          hints: [
            'Run it once. Is the line falling too slowly, or jumping about?',
            'Bigger steps learn faster, until they leap over the answer. Try something in between.',
            'Set the step to large, 0.3.',
          ],
          done: { title: 'Trained in your browser', text: 'Guess, measure the error, nudge every setting, repeat. That is training. This one is yours: nobody else’s has the same settings.' },
          parts: ['model'],
          create: guess.training,
        },
        {
          id: '7.true',
          title: 'Check what it says',
          goal: 'It wrote five neat messages. Look each one up in the order book, and stamp it as real or made up.',
          line: { who: 'relay', text: 'They all sound like our customers. Did anybody actually ask for these?' },
          testLabel: 'Check the stamps',
          hints: [
            'Press a message. The order book opens at that customer.',
            'It is real only if the book has exactly the same words. Watch the day and the number.',
            'Go through them one at a time: press the message, read the lines below, then stamp it.',
          ],
          done: { title: 'Likely is not true', text: 'It learned what messages sound like, not which ones happened. Real or invented, it writes them equally smoothly.' },
          create: guess.checking,
        },
      ],
    },
    {
      id: 'hands',
      title: 'Many hands',
      steps: [
        {
          id: '7.workers',
          title: 'Speed up the lessons',
          goal: 'Finish one lesson for a big model in 8 ticks or fewer, without the chip going over its heat limit.',
          line: { who: 'relay', text: 'Mr. Penn wants a faster clock. Try that first.' },
          testLabel: 'Run a lesson',
          hints: [
            'Turn the clock up and watch the heat. Then try the workers instead.',
            'The sums inside a layer do not wait for each other, so they can be spread over everybody.',
            'Clock 1, 32 workers, and spread the sums of a layer over all.',
          ],
          done: { title: 'Why GPUs', text: 'Many slow workers doing the same simple sum beat one fast one. That is a graphics chip, and it suits training.' },
          parts: ['workers'],
          create: scale.sharing,
        },
      ],
    },
    {
      id: 'see',
      title: 'What it can see',
      steps: [
        {
          id: '7.attend',
          title: 'What does it mean?',
          goal: 'Choose the three words that “it” should look at, so that Relay reads both messages correctly.',
          line: { who: 'relay', text: 'If the cake is too big, or the box too small, the words hardly change. The meaning does.' },
          testLabel: 'Read both',
          hints: [
            'Which two things in the message could “it” be?',
            'To choose between them, it also needs the word that differs from message to message.',
            'Look at CAKE, BOX and the last word.',
          ],
          done: { title: 'Attention', text: 'Each word looks at the others and takes most from those that matter. Models learn where to look by training.' },
          create: scale.attending,
        },
        {
          id: '7.window',
          title: 'Fill the window',
          goal: 'Mrs. Finch asks two things. Put what Relay needs into the window, within 60 pieces, so that both answers are honest.',
          line: { who: 'relay', text: 'I can only use what is in the window. Whatever is not there, I do not know is missing.' },
          testLabel: 'Ask Relay',
          hints: [
            '“The same again” as what? And when is Saturday’s collection?',
            'No sheet says what she paid in March. How could Relay know to admit that?',
            'Her last order, the shop hours and the note to Relay.',
          ],
          done: { title: 'The context window', text: 'It answers from what is in view, plus what training left behind. Missing facts get filled in smoothly, unless something stops it.' },
          parts: ['window'],
          create: scale.filling,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'memorized',
      title: 'Learned, or memorized?',
      steps: [
        {
          id: '7.memorized',
          title: 'Unmask the parrot',
          goal: 'With four tests, find out which machine learned, which only memorized its messages, and which barely began.',
          testLabel: 'Give the verdict',
          hints: [
            'Test all three on old messages, then on new ones.',
            'Somebody who memorized does brilliantly on what they have seen, and badly on anything else.',
            'A learned, B memorized, C barely began.',
          ],
          done: { title: 'Overfitting', text: 'Judge a model only on examples it has never seen. A star on its own homework may know nothing else.' },
          create: extra.memorizing,
        },
      ],
    },
    {
      id: 'heat',
      title: 'How much chance?',
      steps: [
        {
          id: '7.heat',
          title: 'Two jobs, two dials',
          goal: 'Set how much chance each job allows. Labels must come out right every time. Window messages must differ and still be readable.',
          testLabel: 'Run both jobs',
          hints: [
            'Which job has exactly one right answer?',
            'With no chance it always picks the likeliest letter. With too much, unlikely letters creep in everywhere.',
            'Printer 0.0. Shop window about 0.9.',
          ],
          done: { title: 'Temperature', text: 'Low for one right answer, higher for ideas. It changes how the model picks, never what it knows.' },
          create: extra.heating,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'fluent',
      style: 'Explain',
      ask: 'A customer asks: "It sounded so sure. How could it be wrong?"',
      options: [
        { text: 'It was hacked, or it has a bug that the makers will find and fix soon.', why: 'Making things up needs no fault. It comes from how these models work.' },
        { text: 'It picks likely words. A made-up fact can be as likely as a true one.', right: true, why: 'Your own model did exactly that with the order book.' },
        { text: 'It knew the answer was wrong and hid that.', why: 'It has no separate list of facts to check against. Sounding sure is a style.' },
      ],
    },
    {
      id: 'training',
      style: 'Challenge',
      ask: '"We told the chatbot our new prices yesterday. Why does it not know them today?"',
      options: [
        { text: 'A chat usually changes nothing inside the model. Put the prices in its window each time.', right: true, why: 'Training moves the settings. Answering only uses them.' },
        { text: 'It needs a few days for the lesson to sink in, as the settings move a little after each chat.', why: 'Answering does not train it, however long you wait.' },
        { text: 'It learned them, but it is keeping them secret.', why: 'Nothing was learned. The words simply left its view.' },
      ],
    },
    {
      id: 'data',
      style: 'Choose',
      ask: 'A tool that reads forms works well in tests, and badly for one group of customers. Where do you look first?',
      options: [
        { text: 'Buy a faster chip.', why: 'It would give the same wrong answers sooner.' },
        { text: 'Turn the temperature down.', why: 'That changes how it picks, not what it has learned.' },
        { text: 'At the examples it learned from and was tested on: is that group in them, and correctly labelled?', right: true, why: 'Your neuron stumbled on every hand it had not seen, and on Tom’s wrong labels.' },
      ],
    },
    {
      id: 'window',
      style: 'Choose',
      ask: 'The window has grown huge. Should we simply paste in every document we own?',
      options: [
        { text: 'Yes. More to read is always better, and the model will find the right part by itself.', why: 'It costs more, and models can overlook things buried in the middle.' },
        { text: 'No. Choose what the question needs: cheaper, and less for it to miss.', right: true, why: 'Finding the right page first is the next chapter.' },
        { text: 'No. Windows are only for short questions.', why: 'Long documents are fine when they are the ones that matter.' },
      ],
    },
  ],
  codex: {
    real: [
      'Frank Rosenblatt’s perceptron, unveiled in 1958, learned by adjusting weights. A 1986 paper popularized training layers of neurons by passing the error backwards. By 1989 such a network read handwritten digits.',
      'In 2003 Yoshua Bengio and colleagues trained a network to predict the next word. Yours has the same shape, with letters.',
      'In 2012 a network trained on two graphics chips beat all others in a large image contest.',
      'Clock speeds stalled around 2005, because heat and power had become too hard to manage. Makers turned to more cores.',
      'Rare words can be handled by splitting them into pieces. Joining the commonest pair again and again is a real method, called byte pair encoding.',
      'The Transformer, built on attention, appeared in 2017. GPT-3, in 2020, had 175 billion settings. Yours has 7,228.',
      'The cake and the box follow a well-known test sentence about a trophy that does not fit into a suitcase.',
      'Making things up is often called hallucination. One leading explanation: training and tests reward a guess more than “I don’t know”.',
    ],
    simplified: [
      'Your neuron only answers “3 or not”, and sees 100 squares. Real readers use many layers. The slips were drawn by the game, not by people.',
      'Your network guesses letters and looks back only ten. Large models predict tokens, look back over many thousands, and use attention. Yours does not.',
      'Your network needs only a second or two; the game slows it down so you can watch. Large models take weeks or more, on many chips.',
      'The messages are made up by the game. The five you checked were picked from its clearly written ones, with real and invented mixed. If your model hardly ever invents, the game makes it bolder, or changes a word itself.',
      'A ready-made model stands in if you skip training, and does the dial challenge. It trained longer, on tidier messages.',
      'The attention step is an illustration. You chose the looks; a real model learns many sets of them, and they are hard to interpret.',
      'The answers in the window step were written by the game. A note that says “admit it” helps a real model, and does not guarantee it.',
      'The heat and time figures are made up. The rule that heat grows with the cube of the clock is rough: it assumes voltage rises in step with speed.',
      'A real tokenizer joins pieces tens of thousands of times, and usually works on bytes, not capital letters.',
      'Between “guesses the next token” and a helpful assistant lies more training, partly on people’s ratings of answers.',
    ],
    today: [
      'Ask of any AI system: what was it trained on, who is missing from that, and how was it tested on things it had never seen?',
      'A smooth answer is not evidence. For anything that matters, check it against a source, as you did with the order book.',
      'What you type goes into the window. It is not learned on the spot, though a provider may keep it. Ask what happens to it.',
      'You pay by the token, so odd words, long documents and long chats cost more.',
    ],
  },
  sayIt: {
    ask: 'An executive asks: "What does a language model do, and why does it make things up?"',
    model:
      'It has learned, from a huge amount of text, to predict which piece of text is likely to come next, and it writes by doing that over and over. It aims for likely, not true, so when a fact is missing from its training or its window it can fill the gap just as smoothly, and we have to check it.',
    points: ['It predicts the next piece, again and again', 'Training set its behaviour; the window is what it can see now', 'Likely is not the same as true, so answers need checking'],
  },
  parts: {
    examples: 'A neuron taught by example',
    pieces: 'Text cut into tokens',
    odds: 'Next-letter counts',
    model: 'Your trained model',
    workers: 'Many small workers',
    window: 'The context window',
  },
};
