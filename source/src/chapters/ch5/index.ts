import type { ChapterDef } from '../../engine/types';
import * as a from './activities';
import { CAST, THEME, drawShop } from './shop';

export const chapter5: ChapterDef = {
  id: '5',
  title: 'The wire outside',
  year: '1993',
  idea: 'How machines in different towns talk, and what happens when you open a web page.',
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
        { who: 'penn', text: "May's order came down the wire last night. Half of it. The rest arrived before the beginning." },
        { who: 'relay', text: 'That wire promises to try, and nothing more.' },
        { who: 'ida', text: 'You can build something trustworthy on top of something that is not. Start with one message.' },
      ],
    },
    { id: 'packets', kind: 'puzzle', puzzle: 'packets' },
    {
      id: 'whole',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'Dad, it came through! Every word, in the right order.' },
        { who: 'relay', text: 'Her next order is for a friend’s machine. I know its name, not where it is.' },
      ],
    },
    { id: 'address', kind: 'puzzle', puzzle: 'address' },
    {
      id: 'found',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'A name becomes a number, and the parcel finds a road even when one is cut.' },
        { who: 'penn', text: 'Splendid. But the man at the exchange says he can read everything we send.' },
      ],
    },
    { id: 'secret', kind: 'puzzle', puzzle: 'secret' },
    {
      id: 'safe',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Locked, and only May’s real machine can open it.' },
        { who: 'may', text: 'People here want to order too. Could they see a menu and press a button?' },
      ],
    },
    { id: 'ask', kind: 'puzzle', puzzle: 'ask' },
    {
      id: 'served',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'Eleven orders before breakfast, and I have never met six of them.' },
        { who: 'penn', text: 'Nor will you, if they are pleased. Well done.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'Then leave the line open. This shop is no longer only in this street.' }, label: 'Plug in the line' },
      lines: [
        { who: 'relay', text: 'I can talk to machines I have never seen. I call this a web server.' },
        { who: 'may', text: 'Now there is a page for every shop in the county.' },
        { who: 'relay', text: 'Then how will anyone find ours?' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'packets',
      title: 'Cut it into packets',
      steps: [
        {
          id: '5.cut',
          title: 'Get the order across',
          goal: 'The line carries only short pieces, on two roads. Cut the order and write on each piece what the shop needs to rebuild it.',
          line: { who: 'relay', text: 'Each piece travels alone. Press between letters to cut.' },
          testLabel: 'Send it',
          hints: [
            'First make every piece short enough. Then send it, and see what goes wrong.',
            'A piece travels alone, so it must say where it goes, which one it is, and how many there are.',
            'Cut every eight letters or fewer, and switch on all three notes.',
          ],
          done: { title: 'Packets', text: 'A message cut into pieces, each with its own address and number, rebuilt at the far end.' },
          create: a.cutting,
        },
        {
          id: '5.resend',
          title: 'Make sure it arrives',
          goal: 'Send the reply to May. Pieces and answers can vanish. Get a "got it" for all four, without flooding the line.',
          line: { who: 'relay', text: 'Press a piece to send it. The shop only ever learns what comes back.' },
          testLabel: 'Check',
          hints: [
            'Send all four, then wait. Which answer is taking much longer than the others?',
            'No answer in good time means send it again. You cannot know whether the piece or the answer was lost.',
            'Send all four, wait until answers arrive, then resend any waiting longer than five ticks.',
          ],
          done: { title: 'Acknowledge and resend', text: 'No reply in time? Send again. The receiver drops copies. The internet’s TCP works like this.' },
          parts: ['packets'],
          create: a.resending,
        },
      ],
    },
    {
      id: 'address',
      title: 'Find the address',
      steps: [
        {
          id: '5.lookup',
          title: 'Find where May is',
          goal: 'Send three messages to may.penn.example. Your machine knows only one server. Ask no more than three questions in all.',
          line: { who: 'relay', text: 'Packets need a number. All I have is her name.' },
          testLabel: 'Check',
          hints: [
            'Ask the one server whose number you have. Read who it tells you to ask next.',
            'Root, then .example, then penn.example. Then think what happens to the answer afterwards.',
            'Switch on keeping answers, ask the three in turn, then send all three messages.',
          ],
          done: { title: 'The name system', text: 'DNS: servers pass you down until one knows. Answers are kept for a while, so nobody asks twice.' },
          parts: ['names'],
          create: a.looking,
        },
        {
          id: '5.route',
          title: 'Point the way',
          goal: 'Set signposts so a parcel reaches May with all cables whole, and still does when any one cable is cut.',
          line: { who: 'relay', text: 'No router knows the whole road. Each one only points to a neighbour.' },
          testLabel: 'Send, and cut',
          hints: [
            'For each router, ask: if the main cable is cut, where does the spare lead? Can it come straight back?',
            'Main signposts head for May. A spare must lead somewhere that does not send the parcel back.',
            'Shop: A then B. A: C then B. B: D then A. C: May then D. D: May then C.',
          ],
          done: { title: 'Routing', text: 'Each router chooses only the next hop. Spare roads keep parcels moving, and a hop limit stops circles.' },
          create: a.routing,
        },
      ],
    },
    {
      id: 'secret',
      title: 'A secret in public',
      steps: [
        {
          id: '5.key',
          title: 'Agree on a number',
          goal: 'You and May need a shared number for a lock. Eve hears everything sent. Agree one she cannot make.',
          line: { who: 'relay', text: 'Pick a secret. Mix it with the public number. Decide what to send.' },
          testLabel: 'Make the keys',
          hints: [
            'What must never go on the wire? What can Eve already see?',
            'Send your mix, not your secret. The key is made from her mix and your secret.',
            'Send YOUR MIX. Key: start with MAY’S MIX, mixed YOUR SECRET times.',
          ],
          done: { title: 'Key exchange', text: 'Both reach one number, though no secret crossed the line. This is the Diffie-Hellman idea.' },
          create: a.agreeing,
        },
        {
          id: '5.check',
          title: 'Catch the impostor',
          goal: 'Eve can answer in May’s place and agree a key with you. Choose what to check, so only the real May gets through.',
          line: { who: 'relay', text: 'A secret shared with the wrong person is no secret.' },
          testLabel: 'Let them call',
          hints: [
            'Watch who gets in, then ask which check would have stopped them.',
            'Right name, a signer you already trust, still in date, and able to use the matching secret key.',
            'Switch on the first four. Politeness and the line prove nothing.',
          ],
          done: { title: 'A certificate', text: 'A trusted signer vouches that a lock belongs to a name. That is what the browser’s padlock checks.' },
          parts: ['secure'],
          create: a.checking,
        },
      ],
    },
    {
      id: 'ask',
      title: 'Ask and answer',
      steps: [
        {
          id: '5.request',
          title: 'Write two requests',
          goal: 'Write what May’s browser must say to see the menu, then to order 40 rolls. The server answers each with a number.',
          line: { who: 'relay', text: 'Her click joins the queue you built. The browser then writes to me.' },
          testLabel: 'Check',
          hints: [
            'Read the number that comes back, and the words with it.',
            'Looking changes nothing. Ordering changes the order book, so it is a different kind of request.',
            'Menu: GET, /menu, nothing. Order: POST, /orders, 40 rolls.',
          ],
          done: { title: 'HTTP', text: 'A request names a method and a path; the reply starts with a status code. The server remembers nothing between them.' },
          create: a.asking,
        },
        {
          id: '5.split',
          title: 'Share out the work',
          goal: 'Put each job in May’s browser or on the shop’s server, so the page feels quick and nobody can cheat.',
          line: { who: 'relay', text: 'The browser is on her desk. She can change anything in it.' },
          testLabel: 'Open the shop',
          hints: [
            'For each card: if a visitor rewrote it, would the bakery lose anything?',
            'Looks and quick feedback in the browser. Anything that matters, the server decides.',
            'Browser: menu, adding up, empty box. Server: price, flour, order book.',
          ],
          done: { title: 'Client and server', text: 'The front end is for the person. The back end holds the truth and checks everything.' },
          parts: ['webapp'],
          create: a.splitting,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'slow',
      title: 'Why so slow?',
      steps: [
        {
          id: '5.slow',
          title: 'Speed up the page',
          goal: 'May’s customers give up after 1000 milliseconds. You can afford two changes. Make the whole page arrive in time.',
          testLabel: 'Open the page',
          hints: [
            'Which bars are longest? Which appear again and again?',
            'Three pictures, and each one connects and secures all over again.',
            'Keep one connection open, and make the pictures smaller.',
          ],
          done: { title: 'Latency', text: 'Find where the time goes before buying speed. Repeated setup and large files often cost most.' },
          create: a.hurrying,
        },
      ],
    },
    {
      id: 'wrongname',
      title: 'The wrong name',
      steps: [
        {
          id: '5.cert',
          title: 'Sort the certificates',
          goal: 'Six certificates claim to be for May. Accept the true ones and reject the rest.',
          testLabel: 'Check',
          hints: [
            'Read every letter of each name, and of each signer.',
            'A name is read from the right. A star covers one label. The signer must be one you already trust.',
            'Accept only *.penn.example and the last one.',
          ],
          done: { title: 'Look-alike names', text: 'Attackers use names that almost match. Software checks every letter; people often do not.' },
          create: a.inspecting,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'page',
      style: 'Explain',
      ask: 'A customer asks: "What happens when I type an address and press Enter?"',
      options: [
        { text: 'The browser looks up the name, opens a secured connection, sends a request, and draws what the server answers.', right: true, why: 'You built each of those four.' },
        { text: 'The page is already in the computer, and the address picks it out.', why: 'It lives on a server, and has to be asked for.' },
        { text: 'The computer has a wire to each website and switches to the right one.', why: 'One connection carries packets that routers pass on, hop by hop.' },
      ],
    },
    {
      id: 'price',
      style: 'Choose',
      ask: 'A developer checks the price in the browser "so the server has less to do". What do you say?',
      options: [
        { text: 'Good: less work for the server is always better.', why: 'Not if it lets anyone pay what they like.' },
        { text: 'Keep a quick check in the browser for comfort, and decide the price on the server.', right: true, why: 'A visitor controls the browser, not the server.' },
        { text: 'Remove all checks from the browser, since nothing that happens there can ever be trusted or useful.', why: 'Quick feedback there is still useful. It just cannot be the only check.' },
      ],
    },
    {
      id: 'padlock',
      style: 'Challenge',
      ask: 'Someone says: "It has a padlock, so the site is safe." Your reply?',
      options: [
        { text: 'Yes. The padlock means that the company behind the site has been checked and found to be honest.', why: 'Most certificates only show control of a name.' },
        { text: 'No. The padlock means nothing at all.', why: 'It does mean the line is private and the name matches.' },
        { text: 'It means the line is private and you reached the name shown. A crook can have a padlock too.', right: true, why: 'Eve had a perfectly good certificate for eve.example.' },
      ],
    },
  ],
  codex: {
    real: [
      'Paul Baran and Donald Davies each developed packet switching in the 1960s.',
      'IP, the internet’s basic delivery, does not promise arrival. TCP adds numbering, acknowledgement and resending.',
      'The Domain Name System was specified in 1983: servers refer you on until one has the answer, which is then kept for a set time.',
      'Diffie and Hellman published the public-key idea in 1976. TLS, today’s secured connection, uses a descendant of it and checks certificates.',
      'Tim Berners-Lee proposed the web at CERN in 1989. CERN released the web software to the public on 30 April 1993.',
    ],
    simplified: [
      'A packet holds 8 letters here. Real ones hold about a thousand bytes or more, and TCP numbers bytes, not pieces.',
      'Real senders adjust how long they wait, and slow down when the network is busy.',
      'Five routers, one hop limit of 8, and you set the signposts. Real routers work them out among themselves and update them when links fail.',
      'The name lookup is done by one helper for you in real life, and no real name ends in .example.',
      'Our key uses numbers small enough to guess in a moment. Real ones are enormous, and real certificates come in chains.',
      'The web of 1993 sent everything unlocked. Locking it came in the mid 1990s.',
      'Page timings are made up, and real browsers fetch several things at once.',
    ],
    today: [
      'Every page, app and AI service you use is a request over this stack: name, connection, lock, request, reply.',
      'A service checks everything on the server. A browser or phone app is in the hands of the person using it.',
      '"It is slow" is often round trips and large files, not the server’s processor. Look before you buy.',
      'A padlock protects the journey. It says nothing about what the other end does with what you send.',
    ],
  },
  sayIt: {
    ask: 'What happens when you open a web page?',
    model:
      'The browser turns the name into an address using DNS, opens a connection, and agrees a key while checking the server’s certificate. It then sends an HTTP request, which travels as packets that routers pass hop by hop and that are resent if lost, and it draws the reply.',
    points: ['The name is looked up to get an address', 'The connection is locked, and the certificate checked', 'A request and a reply travel as packets, and the browser draws the page'],
  },
  parts: {
    packets: 'Reliable delivery',
    names: 'Name lookup',
    secure: 'Encrypted, checked connection',
    webapp: 'Browser and server',
  },
};
