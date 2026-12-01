# SYS://ARCADE.NODE

Pure HTML/CSS/JS static site with a modernized 90s Hollywood hacker CRT aesthetic, configured for **Netlify** and **single-threaded Godot WebAssembly** exports.

## Panels

1. **8-Bit House Hourglasses** — Edit scores directly in [`HOUSE_POINTS.js`](./HOUSE_POINTS.js) at the project root.
2. **Where is Monday????** — Launches a live global clock & 8-bit pixel world map illuminating every region where it is currently Monday (with a `SIMULATE MONDAY WAVE` button to preview anytime).
3. **`./godot_apps`** — Automatically detects every exported Godot game placed in `./godot_apps/<game-name>/`.

## Adding Godot Games (Auto-Detected)

1. Export your Godot 4.3+ game for **Web** (single-threaded / Thread Support OFF) into `./godot_apps/<your-game>/index.html`.
2. *(Optional)* Drop a `cover.png` (or `icon.png`) and/or `meta.json` in that folder to customize the card:
   ```json
   {
     "title": "My Godot Game",
     "description": "Short summary shown on the card.",
     "controls": "WASD + Space",
     "tags": ["godot", "2d"]
   }
   ```
3. Push to **Netlify** — `netlify.toml` runs `node scripts/scan-godot-apps.js` automatically on deploy to generate `godot_apps/manifest.json`.
   To test locally, run:
   ```bash
   node scripts/scan-godot-apps.js
   python3 -m http.server 8000
   ```
