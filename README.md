# High-Low Stage

**Live site:** https://peterkuo.github.io/high-low-stage/

**High-Low Stage** (`v002 · Beta`) is a minimalist, high-contrast, zero-phone stage card game built for banquets, company parties, and live events with up to 300 guests. Run it directly from a laptop or projector with a presenter clicker or keyboard—100% static and offline-ready.

## Features

1. **Crowd Elimination Mode (`Crowd`)**
   - Displays a crisp, ultra-readable SVG playing card (52-card deck, no Jokers, A = 1 to K = 13) with a live rank position ruler.
   - Guests raise their **left hand** for **Lower** or **right hand** for **Higher**. Press `Space` / `→` to flip the next card; wrong guesses sit down.
   - **Anti-Wipeout Guard (ON by default):** Automatically reshuffles ties and opening-two extreme values (`A` / `K`) so the room doesn't wipe out in round one.
   - **Revive All (`B`):** One-tap crowd rescue banner with synthetic fanfare and a fresh safe starting card.

2. **Double-or-Nothing Finalist Mode (`Double Up`)**
   - Switch smoothly when 1–3 finalists take the stage.
   - Configure the starting prize (`500`–`10,000`) and climb the multiplier ladder: `×2` → `×4` → `×8` → `×16`.
   - Call **Lower** (`←`) or **Higher** (`→`), or flip directly for single-button presenter clickers (`Space`) and judge live on stage.
   - After each win, choose **Cash Out (`C`)** to lock the prize or **Risk It (`Space`)** with ascending WebAudio heartbeat cues.

3. **Zero-Latency Card History**
   - A compact single-row strip at the bottom tracks dealt cards so the crowd can count cards live.

4. **Pure Static, Zero External Dependencies**
   - Pure SVG playing cards, procedural PNG icons, and synthesized **WebAudio API** sound effects (flip, drumroll tension, heartbeat, revive fanfare, cash-out chime, bust cue).
   - Works fully offline via Service Worker or the downloadable single-file `offline.html` (`Ctrl+S` / `⌘S`).
   - High-contrast **Warm Paper** (default) and **Dark Stage** themes.
   - 18 interface languages (English default, Traditional Chinese, Simplified Chinese, Japanese, Korean, Spanish, Portuguese, French, German, Italian, Russian, Turkish, Arabic RTL, Hindi, Bengali, Indonesian, Vietnamese, Thai).

## Keyboard Shortcuts (Presenter Clicker Ready)

| Key | Action |
| --- | --- |
| `Space` / `→` / `PageDown` | Flip next card (Crowd) / MC flip, Risk It, or Next Challenger (Double Up) |
| `←` / `→` (or `L` / `H`) | Call Lower / Higher in Double Up mode (also works directly after a win) |
| `→` / `1` / `Y` or `←` / `2` / `N` | Judge Correct / Bust during MC judge phase |
| `C` | Cash out in Double Up mode |
| `B` (press twice if in progress) | Revive all guests (fresh safe card, with Undo) |
| `Z` / `Backspace` | Undo last flip, revive, or deck reset |
| `F` | Toggle fullscreen |
| `M` | Toggle sound effects |
| `?` | Open guide & stage settings |
| `Ctrl+S` / `⌘S` | Download standalone offline HTML |

## Install & Offline Use

- **iPhone / iPad:** In Safari, tap **Share → Add to Home Screen → Add**.
- **Android:** In Chrome, open **⋮ → Install** or **Add to Home screen**.
- **Standalone HTML:** Press `Ctrl+S` / `⌘S` or click **Download offline HTML** inside **?**. The downloaded HTML file is fixed at its release version and works offline forever.
- **Updates:** Browser visits check for updates automatically. Installed home-screen apps update only when you tap **Check for updates and install** in **?**.

## Privacy & Analytics

- All preferences, deck state, and statistics stay strictly inside your browser's `localStorage` (no account, no backend, no data uploads).
- Only the public GitHub Pages site (`https://peterkuo.github.io/high-low-stage/`) sends a single anonymous online page-view hit to [GoatCounter](https://www.goatcounter.com/) with the fixed path `/high-low-stage/` (excluding URL parameters, local previews, iframes, and offline HTML files).
- **Public directory:** https://peterkuo.github.io/webApps/

## Development & Verification

```bash
node tools/icons.mjs             # Regenerate icons/app-{180,192,512}.png
node tools/prepare-preview.mjs   # Build offline.html and prepare preview version
node --test tools/verify.mjs     # Static, i18n, offline, SW, archive & directory-name checks
node tools/preview.mjs 4173      # Serve locally (add --lan for phone testing)
```

## Author & License

I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

Licensed under the [MIT License](./LICENSE).
