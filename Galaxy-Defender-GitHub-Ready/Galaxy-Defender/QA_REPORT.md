# QA — Galaxy Defender

Static validation:
- `node --check game.js` — passed.
- Standalone relative asset paths and HTML/CSS/JS files — verified.

Chromium automated tests (desktop 1440 × 900, mobile 390 × 844):
- Initial launch overlay and start mission — passed.
- Canvas rendering after launch — passed, screenshots saved in tests directory (excluded from source ZIP).
- Keyboard movement and firing event handling — passed.
- Mobile touch buttons visible and FIRE pointer events — passed.
- Pause / resume — passed.
- Restart resets score and starts mission — passed.
- Zero page JavaScript exceptions on both viewports.
- No horizontal overflow in tested viewports.

Notes:
- Browser tests use the same HTML/CSS/JS sources injected into Playwright because the container Chromium configuration disallows navigating to `file://` URLs. Actual file and GitHub Pages hosting use the included relative links.
- Full progression through all boss rounds was not manually play-tested during this check.
- Procedural audio requires a user gesture (normal browser audio policy).
