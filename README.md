# DragyDataLab

DragyDataLab is a browser-game MVP for staging two Dragy-style telemetry runs against each other and replaying the result as a visual drag race.

The app is built around the product direction from the `Dragy Racing Application` Notion page:

- Upload -> Configure -> Race -> Analyze
- 2D top-down race view for the MVP
- Real telemetry driving the replay
- Finish winner, gap, and timing analysis in the browser

## What ships in this version

This repo now includes a full runnable web application with:

- a Phaser-powered 2D race theater
- a shared parser for Dragy-style JSON and CSV telemetry files
- distance-over-time conversion using trapezoidal integration
- start alignment for dig, 40 roll, and 60 roll races
- segment replay for full pull, quarter-mile, and 60-130 mph
- jump / reaction delay support for Run B
- live speed and gap charts
- a local browser "garage" that remembers recent uploads with `localStorage`
- built-in sample runs so the app is testable immediately after install
- a sample validation script for the parser + simulation engine

## Stack

- Vite
- TypeScript
- Phaser 3
- DOM UI + canvas-based chart rendering

## Quick start

### Prerequisites

- Node.js 16+
- npm 8+

Node 18+ is recommended if you want the newest runtime, but the current repo setup is validated on Node 16 as well.

### Install dependencies

```bash
npm install
```

### Run the app locally

```bash
npm run dev
```

Open the local URL printed by Vite, usually:

```text
http://localhost:5173
```

The app auto-loads a demo matchup on boot so you can immediately test the replay flow.

## Production build

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Validation scripts

### Type check

```bash
npm run typecheck
```

### Sample simulation check

```bash
npm run test:sample
```

This runs the shared parser + race engine against the included sample files and prints a compact result summary in the terminal.

## How to use the app

### 1. Stage the matchup

You can load runs in two ways:

- click `Load Demo Matchup`
- upload your own files for Run A and Run B
- reuse recent uploads from the `Garage runs` dropdown

### 2. Configure the race

Available setup controls:

- `Start type`
  - `Dig start`
  - `40 roll`
  - `60 roll`
- `Segment`
  - `Full pull`
  - `Quarter-mile`
  - `60-130 mph`
- `Surface`
  - `Street`
  - `Prep`
- `Run B jump`
  - reaction / hit delay applied to Run B
- `Playback speed`

### 3. Run and replay

Click `Run Race` to generate the matchup.

The stage includes:

- live winner / gap / delta HUD
- a top-down two-lane race replay
- lane speed readouts
- a scrubber for manual replay control
- pause / play toggle

### 4. Analyze the result

The right-side analysis panel shows:

- winner
- finish gap in car lengths
- time delta
- peak gap in feet
- run coverage distance for each lane
- speed overlay chart
- gap trace chart
- replay notes describing how the race was aligned

## Supported input formats

### JSON

The parser supports JSON payloads that contain telemetry rows in arrays like:

- `points`
- `data`
- `telemetry`
- `records`
- `samples`
- `entries`
- `run`
- `series`

Accepted row shapes include objects with fields such as:

- `time`, `timestamp`, `elapsed`, `timeMs`
- `speed`, `mph`, `speedMph`, `velocity`

### CSV

The parser supports CSV files with a time column and a speed column, including headers such as:

- `time,mph`
- `elapsed,speed`
- `timestamp,speed_mph`
- `elapsed,mph`

The parser also detects millisecond-based time fields and basic `kph` / `kmh` speed fields.

## Race logic notes

### Distance conversion

Speed data is converted to distance with trapezoidal integration after normalizing samples into a `time + speed` series.

### Start alignment

- `Dig start` replays from the beginning of the run
- `40 roll` rebases each run at its first 40 mph crossing
- `60 roll` rebases each run at its first 60 mph crossing

### Segment trimming

- `Full pull` keeps the full aligned run
- `Quarter-mile` clips the replay at `1320 ft`
- `60-130 mph` trims the replay to that speed window

### Jump simulation

`Run B jump` delays Run B in the replay and finish result to simulate reaction difference.

### Surface setting

The current MVP keeps the surface as a presentation-layer choice only. It changes the visual tone of the track but does not alter telemetry math.

## Sample files

The repo includes sample telemetry files here:

- `public/samples/sample-run-a.json`
- `public/samples/sample-run-b.csv`

These are loaded automatically when the app boots.

## Project structure

```text
DragyDataLab/
  README.md
  index.html
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
  public/
    samples/
      sample-run-a.json
      sample-run-b.csv
  scripts/
    sample.ts
  src/
    main.ts
    style.css
    game/
      createRaceGame.ts
      DragRaceScene.ts
    lib/
      charts.ts
      distance.ts
      format.ts
      parser.ts
      replayController.ts
      race.ts
      storage.ts
      types.ts
```

## Important implementation notes

- The garage is browser-local and uses `localStorage`; it is not synced to a backend.
- The sample build currently emits a large JavaScript vendor chunk because Phaser is bundled into the client build.
- This repo does not include backend persistence, sharing links, or 3D replay yet.
- The replay is driven entirely from uploaded or bundled telemetry data; it is not a fake animation.

## Suggested next steps

Good follow-on improvements from here:

- shareable race URLs backed by encoded config + persisted run IDs
- server-side saved sessions
- richer telemetry overlays and delta tables
- side-profile and 3D replay modes
- direct support for more Dragy export shapes if new files surface
- code-splitting the Phaser runtime to shrink the production chunk
