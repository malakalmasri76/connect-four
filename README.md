# Connect Four

A browser-based Connect Four with a Minimax AI opponent, a 5-level campaign with move timers, and generated sound effects.

**[▶ Play the live demo](https://connect-four-phi-flax.vercel.app/)**

![Connect Four screenshot](docs/game.gif)

## Features

- **Three modes:** Two Players, vs Computer (Easy / Medium / Hard), and Campaign
- **Campaign:** 5 levels from Rookie to Grandmaster. The AI gets smarter and the move timer gets shorter. New levels unlock as you win, and progress is saved
- **Smart AI:** Minimax with alpha-beta pruning and a heuristic board evaluation
- **Polish:** disc drop animation, highlighted winning four, confetti, and a result card with scores and win streak
- **Sound:** effects generated with the Web Audio API (no audio files), with a mute toggle
- **Persistence:** scores, streaks, and unlocked levels are stored in `localStorage`

## How the AI works

The computer looks several moves ahead, assuming you will always play your best reply. Alpha-beta pruning skips branches that can't change the result, and columns are searched from the center outward so good moves are found sooner. When the search depth runs out, the board is scored by counting open windows of four. Difficulty is simply the search depth (2, 4, or 6 moves ahead).

## Tech stack

React · TypeScript · Vite · plain CSS

## Run locally

```bash
git clone https://github.com/YOUR_USERNAME/connect-four.git
cd connect-four
npm install
npm run dev
```

Then open http://localhost:5173.

## Project structure

```
src/
├── game.ts    # Board logic: drop, win detection, draw
├── ai.ts      # Minimax + alpha-beta
├── sound.ts   # Web Audio sound effects
├── App.tsx    # UI, game modes, campaign, scoreboard
└── App.css    # Styling and animations
```

## Possible next steps

- Online multiplayer
- Automated tests for the game logic
- Custom themes

## Author

Malak Almasri · [GitHub](https://github.com/malakalmasri76)