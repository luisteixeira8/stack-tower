# Stack Tower

A mobile-first precision game. Stop each moving floor at the right moment, trim the overhang, and build the tallest tower you can. Stack Tower is fast, installable, responsive, and ready for GitHub Pages.

> **Play:** `https://luisteixeira8.github.io/stack-tower/` 

<!-- Replace this comment with a gameplay screenshot or GIF. -->

## Features

- Touch, mouse, Space, and Enter controls, with keys 1, 2, and 3 for power-ups
- Precise overlap detection with falling cut sections
- Perfect placements, streak bonuses, particles, and sound feedback
- Three power-ups earned with perfect streaks: Slow, Widen, and Shield
- Three challenges per game that get harder as you complete more
- A sky that changes as you climb: city, clouds, stratosphere, and space
- A line on the tower that marks your tallest climb
- Increasing speed, smooth camera movement, and instant restarts
- Day and night themes with an animated city backdrop
- Generative music that adds layers as the tower grows and softens in slow motion or on pause
- Ambience that moves from city to wind to space, with birds by day and crickets by night
- Separate controls for music, ambience, and block effects
- Vibration feedback on devices that support it
- A menu where a demo tower builds itself
- Illustrated instructions, available from the menu and while paused
- Pause, local high scores, and Web Share API support
- Installable PWA with offline support after the first visit
- Safe-area support, portrait-first layout, and reduced-motion mode

## Tech stack

React 19, TypeScript, Vite, Canvas 2D, Vitest, and `vite-plugin-pwa`. Deployment uses the official GitHub Pages actions.

## Setup

Node.js 22 or newer is recommended.

```bash
npm install
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run test` | Run tests in watch mode |
| `npm run test:run` | Run the full test suite once |
| `npm run typecheck` | Validate TypeScript types |
| `npm run build` | Generate the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

## Project structure

```text
src/
├── audio/            Synthesis, musical score, music, and ambience
├── components/       Reusable interface components
├── game/             Engine, rules, power-ups, challenges, sky, effects, and Canvas
├── hooks/            React integration and game lifecycle
├── services/         Audio, vibration, storage, and sharing
├── styles/           Visual identity and responsive layout
├── types/            Shared TypeScript domain types
├── App.tsx            Interface states and composition
└── main.tsx           Application entry point and PWA registration
```

The `GameEngine` keeps frame-by-frame state outside React. `requestAnimationFrame` updates movement, while `GameRenderer` draws the game at the correct device pixel ratio. React only receives discrete events such as placements, score changes, pauses, and game over. This avoids rendering React at 60 FPS and keeps collision logic easy to test.

## Technical decisions

- **Canvas 2D:** predictable animation performance with direct drawing control.
- **Pure game modules:** collision, difficulty, scoring, challenges, and power-up rules are deterministic and unit tested.
- **Defensive persistence:** stored data is validated and safely migrated from older formats.
- **Procedural audio:** music, ambience, and effects use one reusable `AudioContext` with no external audio files.
- **No router:** the game has one logical screen and works directly inside a GitHub Pages subdirectory.

## Accessibility and performance

Controls have accessible names, visible focus styles, keyboard support, and comfortable touch targets. Status updates use `aria-live`, and gameplay never relies on sound alone. When `prefers-reduced-motion` is enabled, decorative motion, particles, traffic, clouds, and birds are reduced or stopped.

The animation loop is cancelled on unmount, gameplay pauses when the page becomes hidden, frame delta is capped, and expired particles are removed. Canvas resolution follows the display and is capped at DPR 2 to balance sharpness and performance.

## Tests

The test suite covers overlap calculations, left and right cuts, perfect placement, game over, difficulty progression, scoring, power-ups, challenges, sky zones, engine lifecycle, and invalid or unavailable storage.

```bash
npm run test:run
npm run typecheck
npm run build
```

## Deploy to GitHub Pages

1. Create or open a GitHub repository and push the project to the `main` branch.
2. Open **Settings → Pages** and select **GitHub Actions** as the source.
3. Open **Actions** and follow the **Deploy to GitHub Pages** workflow.
4. The game will normally be available at `https://USERNAME.github.io/REPOSITORY/`.

The workflow installs dependencies, runs tests and type checking, builds the app, and publishes `dist/`. For an organization repository, the address follows the same pattern: `https://ORGANIZATION.github.io/REPOSITORY/`.

### Renaming the repository

No paths need to be edited manually. During production builds, `vite.config.ts` reads `GITHUB_REPOSITORY` and calculates the base path for Vite, the manifest, and the service worker. Local development and Vercel builds use `/`.

## Possible next steps

- Shareable daily challenges
- Unlockable themes and detailed statistics
- Optional online leaderboards
- A slower accessibility mode
