# GALAXY DEFENDER — Neon Space Arcade

A standalone, responsive arcade shooter built using **HTML, CSS, and vanilla JavaScript Canvas**. No build tools, backend, game engine, or account required. Designed for GitHub Pages and modern desktop/mobile browsers.

## Play locally

Extract the ZIP and open `index.html` in a browser. You can also serve this directory using `python -m http.server 8000` and visit `http://localhost:8000`.

## Desktop controls

- **WASD** or **Arrow Keys**: steer the ship
- **Space**: fire lasers (hold for sustained fire)
- **P** or **Escape**: pause/resume
- **R**: start a new run
- Sound and fullscreen buttons are at the top right.

## Mobile controls

- Use on-screen left/right and **FIRE** (hold) buttons.
- Or **drag anywhere on the game canvas** to move the ship; dragging enables auto-fire.
- Pause/resume with the in-game pause button.

## Game features

- Infinite enemy waves with increasing difficulty, different enemy movements, enemy projectiles, and boss fights every 4 waves.
- Lasers, multi-shot upgrades, repair pickups, additional-life pickups, shield, damage invulnerability and particle explosions.
- Distance-style starfield, score, wave indicator, combo multiplier, kill count, lives and shield HUD.
- High score stored in the local browser via `localStorage` when available.
- Synthesized arcade sound effects using the Web Audio API (no external sound files).
- Automatic pause when switching tabs; reduced-motion browser preference is respected.
- Works offline except for optional Google Fonts (system fallbacks included).

## Publish as a **separate** GitHub Pages website

1. Create a new public GitHub repository, e.g. `Galaxy-Defender`.
2. Upload `index.html`, `styles.css`, `game.js`, and the `assets` folder to the repository root.
3. Go to **Settings > Pages > Build and deployment**, select **Deploy from a branch**, `main` and `/ (root)`, then save.
4. GitHub Pages should publish to a URL like `https://YOUR-USERNAME.github.io/Galaxy-Defender/` (depending on repository name).

Your existing portfolio or other websites do not need modification.

## Credits

Original code and generated vector graphics. No copyrighted game sprites, audio, or third-party game engines. Font stylesheet uses Google Fonts with fallback.
