# Love Run ❤️

An endless runner starring your penguin on your farm.

## Run it
Unzip and double-click `index.html`. No install, no build step.

To play on your phone over Wi-Fi, run `python3 -m http.server 8000` in this folder,
then open `http://<your-computer-ip>:8000` on the phone. To share it, upload the
folder to any static host (GitHub Pages, Netlify, Vercel).

## Controls
- Jump: Space, ↑, tap or click
- Drop faster: ↓ while in the air
- Restart: R or ↻ · Mute: M or 🔊
- Low cards: jump over. High cards (after 200 points): keep running under them.

## Change things
- Images: replace files in `assets/`, or edit paths in `js/config.js`.
  Several running frames can be listed in `assets.character`.
  Background and ground must tile left to right.
- Messages, speed, jump, hitbox: `js/config.js`
- Your own sounds: set file paths in `assets.sounds`
