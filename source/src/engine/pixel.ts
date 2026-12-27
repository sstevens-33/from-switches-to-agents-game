// Drawing helpers shared by every scene and board. Everything is drawn in code on a small canvas.
export const WIDTH = 320;
export const HEIGHT = 180;

export type Ctx = CanvasRenderingContext2D;

export const rect = (ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** A filled box with a 1 pixel outline. */
export function box(ctx: Ctx, edge: string, fill: string, x: number, y: number, w: number, h: number): void {
  rect(ctx, edge, x, y, w, h);
  rect(ctx, fill, x + 1, y + 1, w - 2, h - 2);
}

/** A line of whole pixels, never smoothed. */
export function line(ctx: Ctx, color: string, x0: number, y0: number, x1: number, y1: number, size = 1): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    rect(ctx, color, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, size, size);
  }
}

/** A filled ellipse of whole pixels, centred between pixels when the radius ends in .5. */
export function disc(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry = rx): void {
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
    const left = Math.ceil(cx - half);
    rect(ctx, color, left, y, Math.floor(cx + half) - left + 1, 1);
  }
}

/** Checkerboard shading. 'level' 1 to 3 covers a quarter, half or three quarters of the pixels. */
export function dither(
  ctx: Ctx,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  level: 1 | 2 | 3,
  inside: (x: number, y: number) => boolean = () => true,
): void {
  ctx.fillStyle = color;
  for (let py = Math.round(y); py < y + h; py++) {
    for (let px = Math.round(x); px < x + w; px++) {
      const odd = (px + py) % 2 !== 0;
      const hit = level === 2 ? odd : level === 1 ? px % 2 === 0 && py % 2 === 0 : odd || px % 2 === 0;
      if (hit && inside(px, py)) ctx.fillRect(px, py, 1, 1);
    }
  }
}

/** Draws rows of characters, looking each one up in a palette. Unknown characters are see-through. */
export function sprite(
  ctx: Ctx,
  rows: readonly string[],
  palette: Readonly<Record<string, string>>,
  x: number,
  y: number,
): void {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = palette[row[c]!];
      if (color) rect(ctx, color, x + c, y + r, 1, 1);
    }
  });
}

/** Repeatable pseudo-random numbers from 0 to 1, so a scene is the same every frame. */
export const noise = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// Each glyph is its rows as numbers, one bit per pixel.
const parse = (source: string): Record<string, number[]> =>
  Object.fromEntries(
    source
      .trim()
      .split(/\s*\n\s*/)
      .map((entry) => {
        const [char, ...rows] = entry.split(' ');
        return [char!, rows.map((r) => parseInt(r, 16))];
      }),
  );

const BIG = parse(`
A 0E 11 11 1F 11 11 11
B 1E 11 11 1E 11 11 1E
C 0E 11 10 10 10 11 0E
D 1E 11 11 11 11 11 1E
E 1F 10 10 1E 10 10 1F
F 1F 10 10 1E 10 10 10
G 0E 11 10 17 11 11 0E
H 11 11 11 1F 11 11 11
I 0E 04 04 04 04 04 0E
J 07 02 02 02 02 12 0C
K 11 12 14 18 14 12 11
L 10 10 10 10 10 10 1F
M 11 1B 15 15 11 11 11
N 11 11 19 15 13 11 11
O 0E 11 11 11 11 11 0E
P 1E 11 11 1E 10 10 10
Q 0E 11 11 11 15 12 0D
R 1E 11 11 1E 14 12 11
S 0F 10 10 0E 01 01 1E
T 1F 04 04 04 04 04 04
U 11 11 11 11 11 11 0E
V 11 11 11 11 11 0A 04
W 11 11 11 15 15 1B 11
X 11 11 0A 04 0A 11 11
Y 11 11 0A 04 04 04 04
Z 1F 01 02 04 08 10 1F
0 0E 11 13 15 19 11 0E
1 04 0C 04 04 04 04 0E
2 0E 11 01 06 08 10 1F
3 1F 01 02 06 01 11 0E
4 02 06 0A 12 1F 02 02
5 1F 10 1E 01 01 11 0E
6 06 08 10 1E 11 11 0E
7 1F 01 02 04 04 04 04
8 0E 11 11 0E 11 11 0E
9 0E 11 11 0F 01 02 0C
+ 00 04 04 1F 04 04 00
- 00 00 00 1F 00 00 00
= 00 00 1F 00 1F 00 00
? 0E 11 01 02 04 00 04
. 00 00 00 00 00 00 04
, 00 00 00 00 00 04 08
' 04 04 00 00 00 00 00
( 02 04 08 08 08 04 02
) 08 04 02 02 02 04 08
× 00 11 0A 04 0A 11 00
: 00 04 00 00 00 04 00
/ 01 01 02 04 08 10 10
* 00 04 15 0E 15 04 00
! 04 04 04 04 04 00 04
£ 06 09 08 1C 08 08 1F
% 18 19 02 04 08 13 03
`);

const SMALL = parse(`
A 2 5 7 5 5
B 6 5 6 5 6
C 3 4 4 4 3
D 6 5 5 5 6
E 7 4 6 4 7
F 7 4 6 4 4
G 3 4 5 5 3
H 5 5 7 5 5
I 7 2 2 2 7
J 1 1 1 5 2
K 5 5 6 5 5
L 4 4 4 4 7
M 5 7 7 5 5
N 6 5 5 5 5
O 2 5 5 5 2
P 6 5 6 4 4
Q 2 5 5 6 3
R 6 5 6 5 5
S 3 4 2 1 6
T 7 2 2 2 2
U 5 5 5 5 7
V 5 5 5 5 2
W 5 5 7 7 5
X 5 5 2 5 5
Y 5 5 2 2 2
Z 7 1 2 4 7
0 7 5 5 5 7
1 2 6 2 2 7
2 7 1 7 4 7
3 7 1 3 1 7
4 5 5 7 1 1
5 7 4 7 1 7
6 7 4 7 5 7
7 7 1 1 1 1
8 7 5 7 5 7
9 7 5 7 1 7
+ 0 2 7 2 0
- 0 0 7 0 0
= 0 7 0 7 0
? 7 1 2 0 2
( 1 2 2 2 1
) 4 2 2 2 4
× 0 5 2 5 0
: 0 2 0 2 0
. 0 0 0 0 2
' 2 2 0 0 0
> 4 2 1 2 4
, 0 0 0 2 4
/ 1 1 2 4 4
* 5 2 7 2 5
! 2 2 2 0 2
£ 3 4 6 4 7
% 5 1 2 4 5
`);

export interface TextStyle {
  scale?: number;
  small?: boolean;
  align?: 'left' | 'center' | 'right';
  shadow?: string;
}

export const textWidth = (text: string, { scale = 1, small = false }: TextStyle = {}): number =>
  (text.length * (small ? 4 : 6) - 1) * scale;

/** Pixel lettering, capitals only. For titles and board labels; everything longer uses real text. */
export function text(ctx: Ctx, color: string, words: string, x: number, y: number, style: TextStyle = {}): void {
  const { scale = 1, small = false, align = 'left', shadow } = style;
  const columns = small ? 3 : 5;
  const width = textWidth(words, style);
  let left = align === 'center' ? Math.round(x - width / 2) : align === 'right' ? x - width : x;
  for (const char of words.toUpperCase()) {
    (small ? SMALL : BIG)[char]?.forEach((bits, r) => {
      for (let c = 0; c < columns; c++) {
        if (!((bits >> (columns - 1 - c)) & 1)) continue;
        if (shadow) rect(ctx, shadow, left + (c + 1) * scale, y + (r + 1) * scale, scale, scale);
      }
    });
    (small ? SMALL : BIG)[char]?.forEach((bits, r) => {
      for (let c = 0; c < columns; c++) {
        if ((bits >> (columns - 1 - c)) & 1) rect(ctx, color, left + c * scale, y + r * scale, scale, scale);
      }
    });
    left += (columns + 1) * scale;
  }
}
