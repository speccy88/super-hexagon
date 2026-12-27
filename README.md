# Super Hexagon — English browser edition

A private backup and English localization of the existing Super Hexagon-inspired arcade game. This is a separate browser project, not the original commercial game or an official release.

## Play locally

The finished static web application is in `dist/`. No package install or compilation is needed.

```sh
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080. HTTPS is recommended for WebGPU on remote devices. The game uses WebGPU when available and a Canvas 2D fallback. It is designed for desktop and touch devices.

- **Campaign:** six stages with shields, diamonds and medals.
- **Survival:** five difficulties and time records.
- **Daily challenge:** deterministic daily course based on the Quebec time zone.
- **Arcade:** U-turn, moving arena, octagon and a 60-second challenge.

Use **Left/Right** or **A/D** to steer; on touch screens, hold either half of the display. Press **Space** or **Enter** to start, **Esc** to pause, and **Space** or **180°** in U-turn mode. Sound, camera motion and practice controls are available in the interface. Progress is stored in the browser and is separate per site origin.

## Source structure

- `dist/index.html`, `dist/style.css`, `dist/app.js`: menus and gameplay UI.
- `dist/engine.mjs`: deterministic game mechanics, stages and arcade rules.
- `dist/neon.mjs`, `dist/scene.mjs`, `dist/view.mjs`: rendering and view.
- `dist/audio.mjs`, `dist/sid/`: existing audio playback implementation and assets.
- `dist/manifest.webmanifest` and icons: installable web app metadata.

See `dist/sid/assets/NOTICE.txt` for the existing SID emulator credits and notices. This private repository is a backup of the owner's existing project and assets, not authorization to redistribute third-party music or other third-party material. Do not fetch, regenerate or distribute music without the applicable rights.

This English-only GitHub edition preserves all thirteen original Site commits. The last original source commit is `08568cbbaa6fcffa154778047589bd9f8a52dce4`. The published French ChatGPT Site has not been modified. The tracked Sites hosting manifest is retained for reference; do not deploy to the existing project from this repository unless explicitly intended.
