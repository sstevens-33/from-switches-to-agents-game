import type { ChapterEntry } from '../screens/menu';
import { chapter1 } from './ch1';
import { chapter2 } from './ch2';
import { chapter3 } from './ch3';
import { chapter4 } from './ch4';
import { chapter5 } from './ch5';
import { chapter6 } from './ch6';
import { chapter7 } from './ch7';
import { chapter8 } from './ch8';
import { chapter9 } from './ch9';
import { interlude1 } from './interlude1';
import { interlude2 } from './interlude2';

/** Every chapter in story order. Give an entry its 'chapter' once it is built. */
export const CHAPTERS: readonly ChapterEntry[] = [
  { id: '1', title: chapter1.title, year: chapter1.year, chapter: chapter1 },
  { id: '2', title: chapter2.title, year: chapter2.year, chapter: chapter2 },
  { id: '3', title: chapter3.title, year: chapter3.year, chapter: chapter3 },
  { id: '4', title: chapter4.title, year: chapter4.year, chapter: chapter4 },
  { id: 'interlude', title: interlude1.title, year: interlude1.year, chapter: interlude1 },
  { id: '5', title: chapter5.title, year: chapter5.year, chapter: chapter5 },
  { id: 'interlude2', title: interlude2.title, year: interlude2.year, chapter: interlude2 },
  { id: '6', title: chapter6.title, year: chapter6.year, chapter: chapter6 },
  { id: '7', title: chapter7.title, year: chapter7.year, chapter: chapter7 },
  { id: '8', title: chapter8.title, year: chapter8.year, chapter: chapter8 },
  { id: '9', title: chapter9.title, year: chapter9.year, chapter: chapter9 },
];
