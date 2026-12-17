# Spanline

A sleek, tactile, zero-backend 2D web app for creating, comparing, and studying multi-track timelines right in your browser. 100% free, no account required.

## Highlights
- **4 Time Scales (`ScaleAdapter`):** Calendar (`YYYY-MM-DD`), Historical (`BCE`/`CE`), Geological (`Ma`), and Custom numeric units.
- **Tactile 2D Canvas:** Smooth pan & cursor-centered zoom, adaptive ruler with hover scrubber, auto-stacking collision layout, Overlap Spotlight, drag-to-move, edge drag-to-resize, and `Cmd/Ctrl+Z` undo/redo.
- **AI-Native JSON:** Built-in prompt generator tailored to the active scale, live JSON validator, and Replace/Merge import (see [`public/llms.txt`](public/llms.txt)).
- **Study Mode:** Hide dates across the canvas and inspector with click-to-reveal and a quick self-test guess checker.
- **Zero-Backend Persistence:** Multi-timeline `localStorage`, JSON file export/import, and one-click `lz-string` compressed URL hash sharing.

## Development
```bash
npm install
npm run dev
npm run build
```
