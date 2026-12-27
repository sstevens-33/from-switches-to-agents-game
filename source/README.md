# Source code

This folder is the readable code behind the game. The finished game is the single `index.html` one folder up.

    npm install
    npm run dev      # live preview
    npm run build    # makes dist/index.html, the whole game in one file
    npm run check    # all the tests (the browser tests use your installed Google Chrome)

Where things are:

- `src/sim`: the simulators, from switches and gates to a small language model and an agent's tools
- `src/chapters`: the story and puzzles, one folder per chapter
- `src/board`, `src/engine`, `src/screens`: puzzle boards, pixel drawing and the screens around them
- `tests`: browser tests that play each chapter

All art, sounds and music are original and made in code.
