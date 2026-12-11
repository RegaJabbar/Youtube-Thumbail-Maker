# YTT Maker (v0.1.0) — Offline Gaming YouTube Thumbnail Studio
**Created by Rega Jabbar**

YTT Maker is a 100% offline-first Gaming YouTube Thumbnail Studio built with React, TypeScript, Vite PWA, HTML5 Canvas 2D, and Capacitor for GitHub Android APK builds.

## Offline Features
- **Dedicated Gaming Studio**: 12+ editable gaming niche templates (FPS Clutch, Minecraft 100 Days, Boss Fight, Ranked #1, 1v1 VS Clash, Battle Royale, Horror, Setup Upgrade, Racing, Esports, Patch Notes, Gaming Shorts).
- **Freely Add & Edit Images**: Drag-and-drop images directly onto the canvas, paste from clipboard (`Ctrl+V`), multi-upload, 8-handle resize + rotation gizmo, keyboard arrow nudging, interactive image cropping/zoom, one-tap offline background removal, pixel-accurate auto subject glow outline, eraser/paint masking, 30+ gaming LUTs, and color/lighting sliders.
- **Offline YouTube Harvester & AI Thumbnail Generator**: Bundled YouTube Gaming Intelligence Database across 20+ top games plus an offline `.ytt-pack.json` downloader/importer to gather YouTube titles/metadata offline and auto-assemble complete multi-layer thumbnails with 1 click.
- **English & Kurdish Custom Fonts**: 100+ built-in fonts including dedicated Kurdish (Sorani/Kurmanji) & Arabic-script styles, plus `.ttf` / `.otf` / `.woff2` custom font upload persisted offline.
- **One-Tap Export**: Instant `<2MB` YouTube-compliant JPG download, lossless PNG, transparent PNG, and `.ytt` project files.

## Build Android APK via GitHub Actions
1. Push this repository to GitHub (`main` or `master` branch).
2. Open the **Actions** tab in your GitHub repository and run **Build YTT Maker Android APK** (or it runs automatically on push).
3. Download the **YTT-Maker-v0.1.0-APK** artifact (`app-debug.apk`) directly to install on Android.

## Local Web / PWA Development
```bash
npm install
npm run dev
```
