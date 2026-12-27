import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Chapter 7's tests really train networks, which takes a while on a busy computer.
  test: { include: ['src/**/*.test.ts'], testTimeout: 40_000 },
});
