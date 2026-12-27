// The words of the ending: one question, followed down through every layer the player built.
import { CHAPTERS } from '../chapters';
import type { ChapterDef, Line } from '../engine/types';
import type { SaveData } from '../save/schema';

export interface Stop {
  chapter: ChapterDef;
  /** The layer, as the plate on the floor names it. */
  layer: string;
  /** The part of that chapter shown on the plate. */
  part: string;
  /** Relay says it, with the face it had that year. */
  says: string;
}

const stop = (id: string, layer: string, part: string, says: string): Stop => ({
  chapter: CHAPTERS.find((e) => e.id === id)!.chapter!,
  layer,
  part,
  says,
});

/** From today down to 1937. */
export const STOPS: readonly Stop[] = [
  stop('9', 'THE RULES', 'rules', 'May’s question reaches me. Before I act on it, rules outside me decide what I may touch.'),
  stop('8', 'THE AGENT', 'loop', 'I ask a model what to do next, use a tool, look at the result, and ask again.'),
  stop('7', 'THE MODEL', 'model', 'The model picks each next word. That takes a very great number of small sums.'),
  stop('6', 'THE CLOUD', 'fleet', 'No single machine could answer everybody. One of many copies takes her question.'),
  stop('interlude2', 'THE INDEX', 'wordlist', 'An index finds the right page, so nobody has to read them all.'),
  stop('5', 'THE NETWORK', 'packets', 'Her words travel in packets, locked so that only the right end can read them.'),
  stop('interlude', 'THE CHIP', 'chip', 'Every one of those machines has a processor on a chip.'),
  stop('4', 'THE OPERATING SYSTEM', 'scheduler', 'An operating system shares that chip out, a moment for each program.'),
  stop('3', 'THE COMPILER', 'compiler', 'Each program was written in words. A compiler turned them into instructions.'),
  stop('2', 'THE PROCESSOR', 'cpu', 'The processor fetches one instruction, does it, and fetches the next.'),
  stop('1', 'THE GATES', 'nand', 'Doing it takes gates, and every gate is made of switches.'),
];

export const ASK: Line = { who: 'may', text: 'Relay, is my radio ready? I could come at four.' };
export const PRESS: { line: Line; label: string } = {
  line: { who: 'relay', text: 'When she presses Send, a switch closes. Will you press it for her?' },
  label: 'Press the switch',
};
export const LAMP: Line = { who: 'ida', text: 'One switch, one lamp. Everything since is that idea, put together with care.' };
export const RISE: Line = { who: 'relay', text: 'And back up again.' };

/** The last scene. The room is dark from the second line on, until the player lights the lamp. */
export const ANSWER: readonly Line[] = [
  { who: 'relay', text: 'Yes, May. It is mended and tested. Four o’clock is fine.' },
  { who: 'may', text: 'All that, for one question? I only wanted to know about the radio.' },
];
export const EVENING: Line = { who: 'noor', text: 'Go home and sleep. The shop is in good hands, and we all know where the switch is.' };
export const LIGHT: { line: Line; label: string } = {
  line: { who: 'ida', text: 'It is getting dark. The last one out should leave a lamp on.' },
  label: 'Light the lamp',
};
export const GOODBYE: readonly Line[] = [
  { who: 'penn', text: 'And to think that I only wanted my bread orders added up.' },
  { who: 'relay', text: 'Thank you for building me. Good night.' },
];

/** How many parts of the whole story the player made with their own hands. */
export const madeByPlayer = (save: Pick<SaveData, 'parts'>): number =>
  CHAPTERS.flatMap((e) => Object.keys(e.chapter?.parts ?? {})).filter((id) => save.parts[id] === 'own').length;

/** What the plate says about a part, or nothing if the player never held it. */
export function plate({ chapter, part }: Stop, save: Pick<SaveData, 'parts'>): string {
  const held = save.parts[part];
  return held ? `${held === 'own' ? 'YOU BUILT' : 'READY-MADE'}: ${chapter.parts[part]!.toUpperCase()}` : '';
}
