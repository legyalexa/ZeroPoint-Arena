# ZeroPoint Arena

A fast-paced 3D online multiplayer tactical first-person shooter running on a **64Hz server-authoritative** simulation with client-side movement prediction, server reconciliation, entity interpolation, lag compensation, and configurable AI bots.

Playable directly in the browser or packaged as a standalone **Windows x64 desktop executable (`ZeroPointArena.exe`)**.

---

## Game Modes

### 1. Deathmatch (5-Minute Free-For-All)
- Up to **6 combatants** (mix of human players and AI bots, or humans-only).
- Strictly **5:00 (300s)** match timer; highest kills wins.
- **Free Loadout Anytime**: Choose any primary rifle/SMG/shotgun/sniper and secondary pistol during spawn or via the Buy Menu (`B`).
- **Instant Combat Loop**: 1.5s respawns at the safest spawn away from enemy line-of-sight, 7s spawn protection (cancels immediately on movement or firing), automatic Kevlar + Helmet, and **+25 HP + instant magazine refill** on every elimination.

### 2. 5v5 Bomb Defusal (Best of 24)
- **Attackers vs. Defenders** (up to 10 combatants; AI bots optionally fill empty slots).
- First team to **13 round wins** takes the match, with a **halftime side swap after Round 12**.
- **15s Freeze Time** for purchasing gear, followed by **1:55 (115s)** active round timer.
- Attackers plant the Bomb at **Site A** or **Site B** (`3.5s` plant, `40s` detonation timer with escalating beep audio); Defenders win by eliminating Attackers, running out the round clock, or defusing (`10s` standard, `5s` with a Defuse Kit).
- **Round Economy**: `$800` starting cash on Rounds 1 and 13 (`$16,000` cap), weapon-class kill rewards (`$100`–`$1,500`), objective bonuses, escalating loss bonus (`$1,400` → `$3,400`), Kevlar (`$650`), Kevlar + Helmet (`$1,000`), Defuse Kit (`$400`), and weapon dropping (`G`).

---

## Maps

| Map | Mode | Size | Overview |
| --- | --- | --- | --- |
| **Compound Zero** | Deathmatch | `56m × 44m` | Desert-industrial 3-lane courtyard with penetrable Mid doors & plaster flanks |
| **Foundry Nine** | Deathmatch | `58m × 46m` | Dusk smelting facility with an elevated center furnace deck and gantry chokes |
| **Frostline Outpost** | Deathmatch | `54m × 46m` | Alpine research station featuring an open Mid sniper sightline and timber shutters |
| **Citadel Bastion** | Bomb Defusal | `76m × 64m` | Classic sandstone 3-lane defusal arena with Mid Doors, Site A Courtyard, and Site B Vault |
| **Nightport Terminal** | Bomb Defusal | `78m × 56m` | Midnight cyber-harbor oriented West-to-East with an elevated Helipad (**Site A**) and Shipping Container Drydock (**Site B**) |

---

## Weapon Arsenal (18 Weapons)

All weapons feature deterministic spray patterns, material-based wallbang penetration (wood & plaster), movement speed scaling, and counter-strafe hip-fire precision (sniper rifles include 2-stage `3x` / `8x` scoped zoom).

| Class | Weapons (Defusal Price) |
| --- | --- |
| **Pistols (Slot 2)** | Tact-19 (`$0`), Striker-18 (`$0`), Pulse-3B (`$500`), Specter-57 (`$500`), Deacon .50 (`$700`) |
| **SMGs (Slot 1)** | Rattler-10 (`$1,050`), Viper-9S (`$1,250`), Apex-50 PDW (`$2,350`) |
| **Shotguns & Heavy (Slot 1)** | Breacher-12 (`$1,050`), Sledge-12 Auto (`$2,000`), Titan-55 LMG (`$5,200`) |
| **Assault Rifles (Slot 1)** | Kestrel-15 (`$1,950`), Vanguard-47 (`$2,700`), Phantom-M4S (`$2,900`), Valkyrie-556 (`$3,150`) |
| **Sniper Rifles (Slot 1)** | Pathfinder-7 (`$1,700`), Longbow-50 (`$4,750`) |
| **Melee (Slot 3)** | Combat Knife (`$0`) |

---

## Key Features

- **Online Multiplayer Across Any Network**:
  - **Dedicated Server Rooms**: Low-latency WebSocket matchmaking with room codes (`XXXX`) and an Active Server Browser.
  - **Cross-Wi-Fi P2P Hosting**: Host peer-to-peer rooms (`P-XXXX`) over WebRTC (PeerJS) with one-click shareable invite links (`?room=P-XXXX`).
- **AI Bot Controls**:
  - Select **Easy**, **Medium**, or **Hard** difficulty (tuning reaction time, sight range, aim error, burst pacing, and counter-strafing).
  - Toggle bots **Enabled** or **Removed (Humans Only)** before starting or live mid-match from the pause menu.
- **Customization & Settings**:
  - **Crosshair Editor**: Color, length, thickness, center gap, center dot, and **Static Crosshair** vs. **Dynamic Spread** behavior with live preview.
  - **Graphics & Controls**: Quality presets (`Low` / `Medium` / `High`), shadow resolution, render scale, bullet tracers, fog, and mouse sensitivity.
- **Windows `.exe` Packaging**:
  - Built-in packager compiles a self-contained `ZeroPointArena.exe` inside `downloads/ZeroPointArena-Windows.zip` and exposes an in-app **Download .EXE (.zip)** button with chunked transfer.

---

## Controls

| Input | Action |
| --- | --- |
| `W A S D` | Move (tap opposite strafe key to counter-strafe for instant accuracy) |
| `Left Shift` | Silent Walk (no footstep audio) |
| `Left Ctrl` / `C` | Crouch (tighter spread & lower profile) |
| `Space` | Jump |
| `Left Click` | Fire weapon / slash knife / plant Bomb (when Slot 4 equipped) |
| `Right Click` | Cycle scope zoom (`3x` → `8x` → unscope) on scoped rifles |
| `E` (Hold) | Plant Bomb at Site A/B (`3.5s`) or Defuse Bomb (`10s` / `5s` with Kit) |
| `G` | Drop active weapon or drop carried Bomb |
| `R` | Reload |
| `1` / `2` / `3` / `4` | Primary / Secondary / Combat Knife / Bomb |
| `B` | Open Loadout / Buy Menu |
| `Tab` (Hold) | Scoreboard |
| `Esc` | Pause / Settings / Bot Controls |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Three.js (WebGL2 + procedural textures & Web Audio spatial sound), Lucide icons
- **Backend & Netcode**: Node.js / Express, `ws` WebSockets, PeerJS WebRTC P2P host/client transport, 64Hz fixed-timestep authoritative game loop
- **Desktop Packaging**: Bun (`--compile --target=bun-windows-x64`) + embedded production bundle

---

## Getting Started

### Prerequisites
- **Node.js** `22+`
- **Bun** `1.4+` (only needed if rebuilding the standalone Windows `.exe` package)
- **Python 3** (used by `build:win` to compress `ZeroPointArena.exe` into `.zip`)

### Install Dependencies
```bash
npm install
```

### Run Development Server (Port 3000)
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### Typecheck & Build Production Bundle
```bash
npm run lint
npm run build
npm start
```

### Build Standalone Windows `.exe` (`.zip`)
```bash
npm run build:win
```
This builds the Vite client bundle, embeds all frontend assets, cross-compiles `ZeroPointArena.exe` for `win32-x64`, and packages it at `downloads/ZeroPointArena-Windows.zip` (also served by the **Download .EXE (.zip)** button in the lobby).

---

## Project Structure

```text
├── server.ts                  # Express server, WebSocket upgrade & chunked .zip download API
├── scripts/
│   └── build-win-exe.ts       # Builds dist/, embeds assets, compiles ZeroPointArena.exe & zips it
├── src/
│   ├── App.tsx                # Root lobby/match state, WS & PeerJS P2P connection management
│   ├── components/
│   │   ├── LobbyScreen.tsx    # Matchmaking, map/mode/bot selector, server browser & .exe download
│   │   ├── GameHUD.tsx        # Crosshair, radar/info, economy buy menu, scoreboard & pause menu
│   │   └── SettingsModal.tsx  # Static/Dynamic crosshair customizer, graphics presets & sensitivity
│   ├── desktop/
│   │   └── winEntry.ts        # Standalone Windows .exe runtime (Bun.serve + Edge/Chrome app window)
│   ├── game/
│   │   ├── GameEngine.ts      # Three.js renderer, client prediction, interpolation & input handling
│   │   ├── models.ts          # Operator rigs, weapon viewmodels, dropped items & arena props
│   │   ├── textures.ts        # Procedural CanvasTexture generators
│   │   ├── audio.ts           # Spatial Web Audio synthesizer
│   │   ├── p2pNetwork.ts      # Cross-Wi-Fi PeerJS host & client transport
│   │   └── settings.ts        # LocalStorage persistence for crosshair, quality & mouse settings
│   ├── server/
│   │   ├── gameRoom.ts        # 64Hz authoritative DM & Bomb Defusal simulation + lag compensation
│   │   ├── roomManager.ts     # Shared room registry & WebSocket protocol handler
│   │   └── botAI.ts           # Waypoint pathfinding, LOS combat & Easy/Medium/Hard AI profiles
│   └── shared/
│       ├── mapData.ts         # Arena colliders, spawns, callouts, bomb sites & bot waypoints
│       ├── physics.ts         # Shared deterministic AABB movement, step-up & raycast hitboxes
│       ├── weapons.ts         # 18-weapon stats, economy prices, recoil & spread math
│       └── types.ts           # Shared network snapshots & domain types
└── downloads/                 # Generated ZeroPointArena-Windows.zip (created by npm run build:win)
```
