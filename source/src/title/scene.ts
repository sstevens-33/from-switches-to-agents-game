// Title art, drawn in code on a small canvas and scaled up with hard pixels.
import { HEIGHT, WIDTH, noise, rect, text, type Ctx } from '../engine/pixel';

export function drawScene(ctx: Ctx, time: number): void {
  ['#0d0a1f', '#141033', '#1d1747', '#2b1f57', '#452a63', '#6e3b66'].forEach((c, i) =>
    rect(ctx, c, 0, i * 25, WIDTH, 25),
  );
  for (let i = 0; i < 70; i++) {
    const bright = Math.sin(time / 600 + i) > 0.6;
    rect(ctx, bright ? '#fff6d5' : '#8d84b8', Math.floor(noise(i) * WIDTH), Math.floor(noise(i + 99) * 110), 1, 1);
  }

  text(ctx, '#ffd27a', 'FROM SWITCHES', WIDTH / 2, 16, { scale: 4, align: 'center', shadow: '#1b1230' });
  text(ctx, '#7ce0c3', 'TO AGENTS', WIDTH / 2, 52, { scale: 4, align: 'center', shadow: '#1b1230' });

  // Dunes.
  for (let x = 0; x < WIDTH; x++) {
    const far = Math.round(132 + Math.sin(x / 37) * 8);
    const near = Math.round(152 + Math.sin(x / 53 + 2) * 7);
    rect(ctx, '#9c6248', x, far, 1, HEIGHT - far);
    rect(ctx, '#d99a5b', x, near, 1, HEIGHT - near);
  }
  for (let i = 0; i < 90; i++) {
    rect(ctx, '#f2c57c', Math.floor(noise(i + 7) * WIDTH), 160 + Math.floor(noise(i + 31) * 19), 1, 1);
  }

  // A knife switch wired to a chip with a blinking lamp: then and now.
  rect(ctx, '#4a2f22', 52, 138, 34, 7);
  rect(ctx, '#d8a84a', 56, 134, 4, 4);
  rect(ctx, '#d8a84a', 78, 134, 4, 4);
  for (let i = 0; i < 20; i++) rect(ctx, '#e9c46a', 58 + i, 133 - Math.floor(i / 2), 2, 2);
  rect(ctx, '#3a2a4a', 76, 120, 4, 4);

  rect(ctx, '#e9c46a', 86, 141, 146, 1);
  rect(ctx, '#20222c', 232, 128, 30, 22);
  for (let i = 0; i < 4; i++) {
    rect(ctx, '#b9c0d0', 228, 131 + i * 5, 4, 2);
    rect(ctx, '#b9c0d0', 262, 131 + i * 5, 4, 2);
  }
  const lit = Math.floor(time / 700) % 2 === 0;
  rect(ctx, lit ? '#7ce0c3' : '#2f5f58', 243, 135, 8, 8);
  // A spark travelling along the wire.
  rect(ctx, '#fff6d5', 86 + (Math.floor(time / 12) % 145), 140, 3, 3);
}
