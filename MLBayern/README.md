# WebXR Virtual Exhibition Platform

Browser-based 3D exhibition environment with desktop, touch, and VR support.

## Stack

- Three.js
- WebXR (via Three.js `VRButton`)
- Vite

## Features

- Modular hall setup with lighting and collision bounds
- Data-driven booth generation from structured config
- Desktop movement: avatar locomotion with camera-relative controls (arrow keys / WASD)
- Touch movement: on-screen movement buttons
- VR mode: WebXR session button + controller select interaction + floor teleport
- Raycast interaction with hover highlight and content overlay
- Lazy loading for image/video/model booth assets
- Sketchfab space loading by model UID (runtime)
- Local `.glb` / `.gltf` upload to replace default environment
- Realtime multiplayer avatars with username labels (WebSocket)
- Email login gate before entering lobby (email used as avatar identity)
  - Users choose a username at login (shown above avatar)
  - Admin can generate a shareable join link from Space Menu
- Cleanup/dispose lifecycle for renderer, geometry, materials, and media

## Project Structure

- `/Users/iolalere/Desktop/MLBayern/src/App.js`: application composition and render loop
- `/Users/iolalere/Desktop/MLBayern/src/config/booths.js`: booth data definitions
- `/Users/iolalere/Desktop/MLBayern/src/world/ExhibitionHall.js`: hall geometry, walls, lighting, bounds
- `/Users/iolalere/Desktop/MLBayern/src/world/BoothFactory.js`: modular booth creation from data
- `/Users/iolalere/Desktop/MLBayern/src/systems/MovementSystem.js`: desktop/touch locomotion + collision
- `/Users/iolalere/Desktop/MLBayern/src/systems/XRSystem.js`: WebXR session and controller handling
- `/Users/iolalere/Desktop/MLBayern/src/systems/InteractionSystem.js`: raycast hover/select logic
- `/Users/iolalere/Desktop/MLBayern/src/core/AssetManager.js`: texture/video/model loading + disposal
- `/Users/iolalere/Desktop/MLBayern/src/ui/InfoOverlay.js`: content panel UI
- `/Users/iolalere/Desktop/MLBayern/src/integrations/SketchfabSpaceService.js`: Sketchfab API fetch + space swap
- `/Users/iolalere/Desktop/MLBayern/src/ui/SpaceControlPanel.js`: in-app space source controls

## Run

```bash
npm install
npm run dev
```

Open the local Vite URL in an evergreen browser.

For VR, use a WebXR-compatible browser/device and click `Enter VR`.

## Multiplayer

1. Start WebSocket server:

```bash
npm run dev:multi
```

2. Start app:

```bash
npm run dev
```

3. Open the app in multiple tabs/devices.
4. Optional: set username via URL query:

`http://localhost:5173/?name=Alex`

Optional env:

`VITE_MULTIPLAYER_WS_URL=ws://localhost:8787`

## Sketchfab Setup

Preferred (no prompt):

1. Create `.env` in project root:

```bash
VITE_SKETCHFAB_API_TOKEN=your_sketchfab_token
```

Alternative (no `.env`): first load attempt will ask for token once and save it in browser `localStorage`.

2. In app, paste a Sketchfab model URL (or UID) in the `Space Source` panel and click `Load Space`.
3. Click `Default Hall` to restore the built-in hall.

Notes:
- Sketchfab may return ZIP packages for some models. This app can directly load `.glb`/`.gltf` URLs returned by the API.
- For ZIP-only responses, use a backend/proxy that unpacks and serves a direct model file.

## Upload GLB Space

- In the `Space Source` panel, choose a local `.glb`/`.gltf` file.
- Click `Use Uploaded Space` to replace the default environment.
- Click `Default Hall` to restore the built-in hall.
