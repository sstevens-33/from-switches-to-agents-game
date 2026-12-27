import { describe, expect, it } from 'vitest';
import { fill } from '../chapters/ch2/programs';
import { compile, evaluate, isFault, parse, readable, shapeOf, tokenize, type Code, type Rules } from './compiler';
import { Cpu } from './cpu';

const run = (code: Code) => {
  const cpu = new Cpu(fill(code.lines, code.data));
  expect(cpu.run()).toBe(true);
  return cpu.tape;
};
const built = (card: string[], inputs: Record<string, number>, ...rest: [Rules?, Parameters<typeof compile>[3]?]) => {
  const code = compile(card, inputs, ...rest);
  if (isFault(code)) throw new Error(code.message);
  return code;
};
const shape = (text: string) => {
  const s = parse(text);
  if (isFault(s)) throw new Error(s.message);
  return shapeOf(s.value);
};

describe('words and trees', () => {
  it('splits a line into names, numbers and signs', () => {
    expect(tokenize('pay=(hours+sunday)x rate')).toEqual(['PAY', '=', '(', 'HOURS', '+', 'SUNDAY', ')', '×', 'RATE']);
  });
  it('does times before plus, unless brackets say otherwise', () => {
    expect(shape('PRINT A + B * C')).toBe('(A + (B × C))');
    expect(shape('PRINT (A + B) * C')).toBe('((A + B) × C)');
    expect(shape('PRINT A - B - C')).toBe('((A - B) - C)');
  });
  it.each([
    ['PAY HOURS', "A line starts with PRINT, or with a name and '='."],
    ['PRINT (A + B', 'A bracket is opened and never closed.'],
    ['PRINT A + B)', 'A bracket is closed that was never opened.'],
    ['PRINT A +', 'The line stops where I expected a name or a number.'],
    ['PRINT A B', 'I did not expect B there. Is a sign missing?'],
    ['PRINT 300', '300 is too big. My boxes stop at 255.'],
  ])('explains %s', (text, message) => {
    expect(parse(text, 2)).toEqual({ line: 2, message });
  });
});

describe('machine code', () => {
  const values = { HOURS: 42, SUNDAY: 8, RATE: 3, A: 20, B: 4, C: 1, D: 9 };
  it.each([
    'HOURS + SUNDAY',
    'A - B',
    '(A + B) - (C + D)',
    'A - (B - C)',
    'A - (B - (C - D))',
    '(HOURS + SUNDAY) × RATE',
    'HOURS × RATE',
    '(B + C) × D - A',
    'RATE × 0 + 7',
    '0 × RATE',
  ])('works out %s the same as doing it directly', (text) => {
    const s = parse(`PRINT ${text}`);
    if (isFault(s)) throw new Error(s.message);
    expect(run(built([`PRINT ${text}`], values))).toEqual([evaluate(s.value, values)]);
  });

  it('runs a card of several lines, setting names as it goes', () => {
    const card = ['COUNTED = HOURS + SUNDAY', 'PRINT COUNTED × RATE', 'PRINT COUNTED'];
    expect(run(built(card, values))).toEqual([150, 50]);
  });

  it('writes names, not box numbers, for people', () => {
    const code = built(['PRINT A - B'], values);
    expect(code.lines.map((_, i) => readable(code, i))).toEqual(['LOAD B', 'STORE SPARE 1', 'LOAD A', 'SUB SPARE 1', 'OUT', 'HALT']);
  });

  it('finds a misspelt name before anything runs', () => {
    expect(compile(['PRINT A', 'PRINT HOURZ'], values)).toEqual({ line: 2, message: 'I do not know any HOURZ. Nothing gives it a number.' });
  });

  it('says when a card will not fit', () => {
    expect(isFault(compile(['PRINT A × B', 'PRINT C × D'], values))).toBe(true);
  });

  it('gets the wrong answer from wrong rules', () => {
    const swapped: Rules = { name: 'LOAD', branches: ['left', 'aside', 'right', 'join'], set: 'STORE' };
    expect(run(built(['PRINT A - B'], values, swapped))).toEqual([(4 - 20) & 255]);
  });

  it('takes the safe shortcuts without changing what is printed', () => {
    const card = ['PAY = HOURS + SUNDAY', 'PRINT PAY'];
    const long = built(card, values);
    const short = built(card, values, undefined, { direct: true, reload: true });
    expect(long.lines).toHaveLength(8);
    expect(short.lines).toHaveLength(5);
    expect(run(short)).toEqual(run(long));
    // Jumps still land in the right place.
    const loop = ['PAY = (HOURS + SUNDAY) × RATE', 'PRINT PAY'];
    expect(run(built(loop, values, undefined, { direct: true, reload: true }))).toEqual([150]);
  });

  it('shows that the other two shortcuts are not safe', () => {
    expect(run(built(['PAY = A + B', 'PRINT C', 'PRINT PAY'], values, undefined, { noStore: true }))).not.toEqual([1, 24]);
    expect(run(built(['PAY = A', 'PRINT B'], values, undefined, { noLoad: true }))).not.toEqual([4]);
  });
});
