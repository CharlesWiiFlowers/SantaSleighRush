# Santa Sleigh Rush 🎅

A pixel-art Christmas minigame: Santa is running late and you have to drop the gifts down the chimneys!

> [!NOTE]
> This project was vibe-coded ✨ — built with AI assistance (Devin) as a fun holiday experiment.

**Play:** https://charleswiiflowers.github.io/SantaSleighRush/

![Santa Sleigh Rush](screenshot.png)

## How to play

| Action | Keyboard | Mouse | Mobile |
| --- | --- | --- | --- |
| Steer the sleigh | ↑ ↓ / W S | move the mouse | swipe |
| Drop a gift | Space | click | tap |
| Pause | P / Esc | ⏸ button | ⏸ button |
| Sound | M | 🔊 button | 🔊 button |

- Houses with **lit windows and a gold arrow** are waiting for a gift: miss one and you lose a life.
- Every delivery in a row raises your combo (up to x5).
- Dodge birds and storm clouds. 🍪 = extra life, 🍬 = points.
- The speed increases over time. Your high score is saved in your browser.
- The game is in English by default; use the **🌐 Español** button on the title screen to switch to Spanish (your choice is remembered).

## Development

Plain HTML + CSS + JavaScript with no dependencies or build step: everything is drawn on a 480×270 `<canvas>` scaled up with crisp pixels, and the sound effects are synthesized with WebAudio.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

It deploys automatically to GitHub Pages via `.github/workflows/pages.yml` on every push to `main`.
