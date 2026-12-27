import type { ChapterDef } from '../../engine/types';
import * as access from './access';
import * as data from './data';
import * as ops from './ops';
import { CAST, THEME, drawShop } from './shop';

export const chapter6: ChapterDef = {
  id: '6',
  title: 'Everyone at once',
  year: '2014',
  idea: 'How a service holds up under a crowd, and how it knows who is asking and what they may do.',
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
        { who: 'penn', text: 'We were on the television! By noon the whole county was pressing that button.' },
        { who: 'may', text: 'Then the site fell over. When it got up, Mrs. Finch was looking at the Harrises’ order.' },
        { who: 'relay', text: 'I was one machine, doing everything for everyone. Start with the order book.' },
      ],
    },
    { id: 'book', kind: 'puzzle', puzzle: 'book' },
    {
      id: 'tidy',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Found in a blink. May’s website has a box for looking up your order.' },
        { who: 'penn', text: 'A box. What harm can a box do?' },
      ],
    },
    { id: 'form', kind: 'puzzle', puzzle: 'form' },
    {
      id: 'shut',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Words stay words now. No visitor can give me orders through that box.' },
        { who: 'penn', text: 'Splendid. It is nearly noon again.' },
      ],
    },
    { id: 'more', kind: 'puzzle', puzzle: 'more' },
    {
      id: 'served',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'Everyone got served, even when a machine died. Now they want us on their telephones.' },
      ],
    },
    { id: 'pocket', kind: 'puzzle', puzzle: 'pocket' },
    {
      id: 'pocket-done',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'One cake each, tunnel or not. But all the staff share one password.' },
        { who: 'penn', text: 'It is "bread". Very easy to remember.' },
      ],
    },
    { id: 'who', kind: 'puzzle', puzzle: 'who' },
    {
      id: 'roles',
      kind: 'scene',
      lines: [
        { who: 'relay', text: 'Each person has their own way in, and only the doors their job needs.' },
        { who: 'may', text: 'A delivery firm, Quickwheel, wants to fetch our addresses. They asked for the password.' },
      ],
    },
    { id: 'friend', kind: 'puzzle', puzzle: 'friend' },
    {
      id: 'lent',
      kind: 'scene',
      lines: [
        { who: 'may', text: 'The driver had every address by eight, and nothing else.' },
        { who: 'penn', text: 'And never learned the password. Which is no longer bread.' },
      ],
    },
    {
      id: 'install',
      kind: 'scene',
      act: { line: { who: 'ida', text: 'A shop this busy is not one machine. Open the doors to everyone.' }, label: 'Open the doors' },
      lines: [
        { who: 'relay', text: 'Many of me now, each holding only the keys its job needs.' },
        { who: 'may', text: 'People write to us instead: shaky handwriting, odd spellings, “the usual, but no nuts”.' },
        { who: 'relay', text: 'I have no rule for that.' },
      ],
    },
    { id: 'notebook', kind: 'codex' },
    { id: 'say', kind: 'say' },
    { id: 'end', kind: 'end' },
  ],
  puzzles: [
    {
      id: 'book',
      title: 'Tables, not piles',
      steps: [
        {
          id: '6.tables',
          title: 'Tidy the order pile',
          goal: 'Every order repeats the same facts. Move each fact to where it is written once, and never needs two answers.',
          line: { who: 'relay', text: 'Mrs. Finch’s address is written three times. Watch what moving house would cost.' },
          testLabel: 'Move a customer',
          hints: [
            'For each fact, ask: what is it a fact about? A person, a cake, or this one order?',
            'An address belongs to a customer and a price to a cake. A day can differ on each order.',
            'Address on customer, price on cake, day and number on each order.',
          ],
          done: { title: 'Linked tables', text: 'Each fact written once, and orders point to it. This is a relational database.' },
          create: data.tables,
        },
        {
          id: '6.index',
          title: 'Find orders fast',
          goal: 'The order book has 40,000 rows. Choose which columns get a sorted list, so lunch questions are quick.',
          line: { who: 'relay', text: 'To find Mrs. Finch I read all forty thousand, one after another.' },
          testLabel: 'Open for lunch',
          hints: [
            'Read the two lunch questions. Which column does each one search by?',
            'A sorted list saves reading, but every new order must be added to it too.',
            'Index customer and day. Nothing else.',
          ],
          done: { title: 'An index', text: 'Like your 2004 word list: look up, then go straight there. Reading gets fast; writing pays a little.' },
          parts: ['tables'],
          create: data.indexing,
        },
      ],
    },
    {
      id: 'form',
      title: 'The form that gave orders',
      steps: [
        {
          id: '6.inject',
          title: 'Make the box misbehave',
          goal: 'The site pastes your name into a command for the database. Type something that shows you an order that is not yours.',
          line: { who: 'relay', text: 'Watch the command and its tree change as you type.' },
          testLabel: 'Search',
          hints: [
            'Your words sit between two quote marks. What happens if you type one yourself?',
            'Close the quotes early, then add OR and something that is always true.',
            "Type FINCH' OR 'A' = 'A",
          ],
          done: { title: 'SQL injection', text: 'Your typed words became part of the command, and the database obeyed them.' },
          create: data.injecting,
        },
        {
          id: '6.bind',
          title: 'Close the hole',
          goal: 'Lay the cards in the order the shop should work, so that no visitor’s words can ever change the command.',
          line: { who: 'relay', text: 'Right now the words go in first, and the reading comes after.' },
          testLabel: 'Let them search',
          hints: [
            'When do the visitor’s words go in: before the command is read, or after?',
            'Once the tree is built, a value dropped into its gap cannot grow new branches.',
            'Read the command first, then put in the words. Leave the quotes alone.',
          ],
          done: { title: 'Parameters', text: 'Command read first, data filled in after. Keep data and commands apart: remember this one.' },
          parts: ['bound'],
          create: data.binding,
        },
      ],
    },
    {
      id: 'more',
      title: 'More of the same',
      steps: [
        {
          id: '6.pack',
          title: 'Pack the app',
          goal: 'Put into the box what a copy needs to run on a rented machine, fast, many at once, and safely.',
          line: { who: 'relay', text: 'It works on my machine. A new one may not be like mine.' },
          testLabel: 'Start copies',
          hints: [
            'What does the new machine already have, and what is different about it?',
            'Carry your own code, libraries and settings. Share the system underneath. Carry no secrets.',
            'Code, library and settings. No password, no operating system.',
          ],
          done: { title: 'A container', text: 'The app and what it needs, sharing the machine’s system. Secrets are handed in at the start.' },
          create: ops.packing,
        },
        {
          id: '6.balance',
          title: 'Meet the rush',
          goal: 'Rent machines, fill them with boxes and set the door, so the lunch crowd is served within budget, even when a machine stops.',
          line: { who: 'relay', text: 'Open the doors once and watch where the orders go.' },
          testLabel: 'Open the doors',
          hints: [
            'Watch which boxes are busy, and what the door does when a machine stops.',
            'Spread boxes over machines, send each order to the least busy, skip the silent ones, keep spare room.',
            'Three boxes on each of three machines, share them out, and check the boxes.',
          ],
          done: { title: 'A load balancer', text: 'Copies behind one door, sharing the crowd and skipping the dead. Spare room survives a failure.' },
          parts: ['fleet'],
          create: ops.balancing,
        },
      ],
    },
    {
      id: 'pocket',
      title: 'The shop in your pocket',
      steps: [
        {
          id: '6.api',
          title: 'One kitchen, two doors',
          goal: 'The website and a phone app both need the order book. Wire them so the rules hold and no secret leaves the shop.',
          line: { who: 'relay', text: 'Today each app pokes the database itself, with its own copy of the rules.' },
          testLabel: 'Close at four',
          hints: [
            'What is inside the app on a stranger’s phone? And what if it is never updated?',
            'Apps should ask your server, and the server should hold the rules and the password.',
            'Both apps ask the API, and the API checks closing time.',
          ],
          done: { title: 'An API', text: 'One door with the rules behind it. Website and app ask alike, and neither holds the password.' },
          parts: ['api'],
          create: ops.doors,
        },
        {
          id: '6.retry',
          title: 'Order through a tunnel',
          goal: 'Signals drop and answers vanish. Set the rules so that every customer gets exactly one cake.',
          line: { who: 'relay', text: 'The phone hears nothing. It cannot know which half of the trip failed.' },
          testLabel: 'Send the orders',
          hints: [
            'Which customers got none, and which got two? What did their signal do?',
            'Sending again is needed, so the kitchen must be able to tell a repeat from a new order.',
            'Send again, with the same number, and have the kitchen skip numbers it has seen.',
          ],
          done: { title: 'Safe to retry', text: 'One number per order, remembered by the server: send it twice, bake it once. That is idempotency.' },
          parts: ['retry'],
          create: ops.retrying,
        },
      ],
    },
    {
      id: 'who',
      title: 'Who are you, and may you?',
      steps: [
        {
          id: '6.login',
          title: 'Check who is calling',
          goal: 'Choose what signing in asks for and how the shop keeps passwords, so only Jo gets anything.',
          line: { who: 'relay', text: 'A name is only a claim. What else should they show?' },
          testLabel: 'Open for sign-in',
          hints: [
            'Watch who gets through. What do they already know or have?',
            'Ask for something a stranger cannot copy from a list, and keep passwords so the file is useless.',
            'Password and phone code, and scramble each password with its own salt.',
          ],
          done: { title: 'Authentication', text: 'Proving who you are. The server then hands back a ticket, so you need not prove it again each click.' },
          create: access.login,
        },
        {
          id: '6.roles',
          title: 'Give each job less',
          goal: 'Tick what each role may do: everything its job needs, and nothing else.',
          line: { who: 'relay', text: 'Signing in says who you are. It does not say what you may touch.' },
          testLabel: 'Run a morning',
          hints: [
            'Read the four jobs at the top. What must each one do in a day?',
            'If a login were stolen, every extra tick is something the thief can do.',
            'Customer: own orders. Baker: all orders. Driver: addresses, delivered. Manager: all orders, prices, refunds.',
          ],
          done: { title: 'Authorization', text: 'What you may do, checked on every request. Roles group it; least privilege keeps it small.' },
          parts: ['roles'],
          create: access.roles,
        },
      ],
    },
    {
      id: 'friend',
      title: 'A key for a friend',
      steps: [
        {
          id: '6.share',
          title: 'Let the driver in',
          goal: 'Lay the steps that let Quickwheel fetch addresses from your account, without ever learning your password.',
          line: { who: 'relay', text: 'Whoever holds your password is you. Never hand it over.' },
          testLabel: 'Try it',
          hints: [
            'Who is the only one that should ever see your password?',
            'Sign in at the shop, agree to what they may see, and let the shop give them a key.',
            'Sent to the shop, sign in, agree, key given, key shown.',
          ],
          done: { title: 'Delegated access', text: 'The shop gives Quickwheel a key, and never your password. This is the idea behind OAuth.' },
          create: access.sharing,
        },
        {
          id: '6.key',
          title: 'Shape the key',
          goal: 'Decide what Quickwheel’s key may do, how long it lasts and whether you can cancel it.',
          line: { who: 'relay', text: 'One day this key will be stolen. Decide now what that will cost.' },
          testLabel: 'Live the week',
          hints: [
            'What does a driver actually need, and for how long each day?',
            'Narrow in what it can do, short in how long it lasts, and cancellable.',
            'Today’s addresses only, one shift, and you can cancel it.',
          ],
          done: { title: 'A narrow key', text: 'One job, one shift, cancellable. A stolen one does little, briefly.' },
          parts: ['keys'],
          create: access.narrowing,
        },
      ],
    },
  ],
  challenges: [
    {
      id: 'cake',
      title: 'The last cake',
      steps: [
        {
          id: '6.cake',
          title: 'Sell it only once',
          goal: 'Two people buy the last cake at once, on two servers. Make every order of turns, and a crash, come out right.',
          testLabel: 'Rush them both',
          hints: [
            'What can happen between one server reading the count and changing it?',
            'Two writes must succeed together, and nobody else may read the count in between.',
            'One transaction, and a lock on this cake only. Locking the whole shop makes everybody wait.',
          ],
          done: { title: 'Transaction and lock', text: 'All or nothing, and one buyer at the count at a time. Chapter 4’s lock, inside a database.' },
          create: access.lastCake,
        },
      ],
    },
    {
      id: 'master',
      title: 'The master key',
      steps: [
        {
          id: '6.master',
          title: 'Give each its own',
          goal: 'Four programs share a key that opens everything. Use the log to give each its own, with no more than it needs.',
          testLabel: 'Swap the keys',
          hints: [
            'Read each log line. Is it really that program’s job?',
            'Grant what honest work used, even rarely. Be suspicious of anything from somewhere odd.',
            'Tick every log line except the 3 am price change.',
          ],
          done: { title: 'Rights from evidence', text: 'Keys cut to what logs show is real work. The odd line out was worth investigating.' },
          create: access.masterKey,
        },
      ],
    },
  ],
  recap: [
    {
      id: 'login',
      style: 'Explain',
      ask: 'A customer asks: "I logged in. Why can I not see the shop’s price settings?"',
      options: [
        { text: 'Logging in proves who you are. What you may do is a separate list, checked each time.', right: true, why: 'Authentication, then authorization.' },
        { text: 'The login did not fully work, so the page shows less. Sign out, then sign in again.', why: 'It worked. Being known is not the same as being allowed.' },
        { text: 'The page is hidden by the browser to keep things tidy. With the right link you could open it anyway.', why: 'Hiding a page stops nobody. The server has to refuse.' },
      ],
    },
    {
      id: 'container',
      style: 'Choose',
      ask: 'A firm will run code sent in by strangers. Containers, or virtual machines?',
      options: [
        { text: 'Containers: they start fastest and fit the most.', why: 'True, but they share one operating system, so one flaw there reaches all of them.' },
        { text: 'Virtual machines, or containers inside them: each has its own system, at the cost of size and start time.', right: true, why: 'A stronger wall costs more. Choose by who you must keep out.' },
        { text: 'Either; they are the same thing with two names.', why: 'A virtual machine runs its own operating system. A container shares the host’s.' },
      ],
    },
    {
      id: 'retry',
      style: 'Challenge',
      ask: 'A developer says: "If a payment times out, we just send it again. What could go wrong?"',
      options: [
        { text: 'Nothing. No answer means that the first one failed, so a second one is exactly what the customer needs.', why: 'Perhaps only the answer was lost.' },
        { text: 'It should never be sent again.', why: 'Then real orders are lost.' },
        { text: 'It may have worked already. Send it with the same key, and have the server act once per key.', right: true, why: 'That makes the retry safe.' },
      ],
    },
    {
      id: 'filter',
      style: 'Challenge',
      ask: '"Why not just block quote marks and the word OR in the search box?"',
      options: [
        { text: 'It breaks honest names like O’Brien and misses other tricks. Send command and data separately.', right: true, why: 'You saw both failures.' },
        { text: 'That is the best fix, as long as the list of bad words is long.', why: 'Somebody will find one that is not on the list.' },
        { text: 'It is fine if the browser does the blocking.', why: 'A visitor controls their own browser.' },
      ],
    },
  ],
  codex: {
    real: [
      'Edgar Codd proposed the relational model, facts in linked tables, in 1970. An index lets a database find rows without reading them all, and must be updated on every write.',
      'Pasting typed words into a command is called SQL injection. The main defence is to send the command and the values separately (parameterized queries).',
      'Amazon offered rented computers in 2006. Docker made containers easy from 2013. A container is an isolated process; a virtual machine runs its own operating system.',
      'Login (authentication) and permission (authorization) are separate. Passwords are kept salted and scrambled with a slow method, never as typed.',
      'OAuth 2.0 (2012) lets one service act for you with limited access, without your password. Keys can be revoked.',
      'Apple’s iPhone came out in 2007 and its App Store in 2008. A request that can safely be sent twice is called idempotent.',
      'Broken access control, someone seeing what they should not, was first in the OWASP Top 10 of 2025.',
    ],
    simplified: [
      'One database and one region. Real services keep copies of the database too, and add or remove machines automatically.',
      'Our indexes are plain sorted lists. Real ones are trees, and a database may choose not to use one.',
      'The command language is a tiny slice of SQL, and real injection can do far more than read, including delete.',
      'Costs, start times, queue sizes and the crowd are made up. A real load balancer notices a dead box by checking it again and again.',
      'Containers share the machine’s operating system, so their walls are thinner than a virtual machine’s. Our box was not a security boundary.',
      'Password scrambles here are short toys. Real methods are deliberately slow, and phone codes can be phished; passkeys are stronger.',
      'The key hand-over is shortened: a real one passes a one-time code, then usually a short-lived key plus a way to renew it.',
      'At the usual default setting, a database transaction alone does not stop two buyers reading the same count. That is why you also locked the row.',
    ],
    today: [
      'Nearly every app you use is this shape: phone and web ask one API, copies sit behind a balancer, and a database holds the truth.',
      'Ask of any system: who is this, what may they do, and where is that checked? Hiding a button is not a check.',
      'Retries happen everywhere, so anything that moves money needs a key that makes a repeat harmless.',
      'AI agents hold keys and read typed words. Narrow short keys, and data kept apart from commands, matter even more there.',
    ],
  },
  sayIt: {
    ask: 'A customer asks: "When I order from my phone, where does it go, and who can see it?"',
    model:
      'Your phone asks our API over a locked connection; a balancer hands the request to one of several copies, which checks who you are and what you may do before touching the database. You see only your orders, staff see what their job needs, and the delivery firm gets a narrow key to today’s addresses.',
    points: ['Phone and website ask one API, served by copies behind a balancer', 'Who you are and what you may do are checked on the server', 'Others get only what their job needs: roles and narrow, short-lived keys'],
  },
  parts: {
    tables: 'Linked tables and an index',
    bound: 'Commands kept apart from data',
    fleet: 'Copies behind a balancer',
    api: 'One API for every app',
    retry: 'Safe retries',
    roles: 'Roles and permissions',
    keys: 'Narrow, short-lived keys',
  },
};
