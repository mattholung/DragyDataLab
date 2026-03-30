# DragyDataLab

DragyDataLab is an early local MVP for comparing two Dragy-like telemetry runs and simulating a race between them.

The project currently includes:
- a Node-based parser for JSON and CSV telemetry files
- conversion from speed-over-time into distance-over-time
- a simple race simulation engine with roll or dig starts
- jump/reaction offset support for the second car
- a browser-based local demo with file upload, live summary, and a simple 2D animation

## Important note about Dragy exports

As of March 2026, Dragy's official help center says you **cannot export to CSV directly** from the Dragy app. Meanwhile, independent tooling from 10–20 Labs shows that `.dragy`, `.json`, and zipped compatible files can be parsed into speed, time, map, and acceleration data. That means this MVP is built around **JSON/CSV-style telemetry inputs** and other transformed/exported run data rather than a guaranteed official CSV export path. In practice, that is enough to prove the core product loop: parse -> normalize -> simulate -> visualize. 

## Project structure

```text
DragyDataLab/
  README.md
  package.json
  .gitignore
  public/
    index.html
    styles.css
    app.js
  samples/
    sample-run-a.json
    sample-run-b.csv
  src/
    index.js
    server.js
    parsers/
      dragyParser.js
    sim/
      distance.js
      race.js
```

## What is already working

### 1. Dragy-like file parsing
Supported input patterns right now:
- JSON arrays of points
- JSON objects with arrays like `points`, `data`, `telemetry`, `records`, or `samples`
- CSV files with headers such as:
  - `time,speed`
  - `timestamp,mph`
  - `elapsed,speed_mph`

The parser normalizes rows into this shape:

```js
{ time: 1.5, speed: 45 }
```

### 2. Distance calculation
The app converts mph into feet per second and integrates between samples using the trapezoidal rule.

That means every point becomes:

```js
{ time, speed, distanceFt }
```

### 3. Race simulation
The race engine currently supports:
- dig start
- roll start
- roll-speed threshold
- jump/reaction offset for Run B
- frame-by-frame interpolation
- gap in feet and car lengths
- winner detection

### 4. Local browser demo
The local web UI supports:
- upload Run A and Run B
- choose dig or roll
- choose roll speed
- add jump time for Run B
- run simulation
- view summary stats
- watch a simple 2D animation on canvas

## How to run locally

### Prerequisites
You only need:
- Node.js 18+ recommended

No external packages are required for this MVP.

### Install
From the repo root:

```bash
npm install
```

This project has no external dependencies, so this mainly creates a lockfile if you want one later.

## Option 1: run the CLI preview

This is the quickest way to prove the engine works.

```bash
npm run test:sample
```

or:

```bash
npm start
```

This will:
- parse `samples/sample-run-a.json`
- parse `samples/sample-run-b.csv`
- simulate a race
- print summaries and early frames in the terminal

### CLI example usage with your own files

```bash
node src/index.js ./path/to/run-a.json ./path/to/run-b.csv
```

## Option 2: run the local browser demo

Start the local server:

```bash
npm run serve
```

Then open:

```text
http://localhost:3000
```

### Browser demo workflow
1. Upload file for Run A
2. Upload file for Run B
3. Pick `Dig` or `Roll`
4. If using Roll, set the roll speed threshold in mph
5. Optionally add a jump for Run B
6. Click **Run Simulation**

You should then see:
- winner
- final gap in car lengths
- frame count
- total duration
- JSON summary output
- simple 2D track animation

## Sample files included

Use these immediately for testing:
- `samples/sample-run-a.json`
- `samples/sample-run-b.csv`

They are intentionally simple so you can confirm the pipeline before trying real run files.

## What to test first

### Test 1: parser sanity
Run:

```bash
npm start
```

Confirm that:
- both files parse
- sample counts appear
- max speed appears
- a race summary prints

### Test 2: browser simulation
Run:

```bash
npm run serve
```

Then open the page and upload the sample files.

Confirm that:
- the simulation completes
- the animation plays
- winner and gap update

### Test 3: roll race normalization
In the browser:
- set Start Mode to `Roll`
- set Roll Speed to `40`
- run simulation again

Confirm that the cars now begin comparison from the chosen roll threshold rather than from 0 mph.

### Test 4: jump simulation
In the browser:
- set Jump for Run B to `0.25`
- run simulation again

Confirm that Run B gets delayed and the final gap changes.

## Current assumptions and limitations

This is an MVP scaffold, so a few things are intentionally simplified:
- it does not yet parse proprietary `.dragy` binary details directly
- it assumes speed is in mph
- it uses a simple average car length of 15 ft for gap display
- the 2D visualization is a lightweight concept preview, not a production UI
- the browser app duplicates some logic from the Node modules for simplicity

## Recommended next improvements

### Parser improvements
- add more robust `.dragy` compatibility once sample files are available
- detect units automatically
- support zipped exports
- validate non-monotonic timestamps and duplicate rows

### Simulation improvements
- add segment-based comparisons like 60–130 or quarter mile only
- add traction or surface modifiers later
- support custom finish conditions based on distance or speed range

### UI improvements
- better charting
- side-view and chase-view modes
- persistent saved sessions
- shareable replay URLs

## Mapping to the Notion task list

The current codebase covers the original MVP tasks like this:

1. **Build Dragy file parser** -> done
2. **Extract time vs speed data** -> done
3. **Convert speed to distance** -> done
4. **Build race simulation engine** -> done
5. **Normalize start conditions** -> done
6. **Create basic 2D visualization** -> done
7. **Display gap calculation** -> done
8. **Build upload UI** -> done

## Suggested next task after this repo scaffold

The smartest next task is:

**real-world file validation**

That means taking one or two actual exported runs from your device and making sure the parser matches the true field names and structure. Once that is confirmed, the rest of the product becomes much more reliable.

## Troubleshooting

### The page won't load
Make sure the server is running:

```bash
npm run serve
```

### My file won't parse
Check that your file contains usable time and speed fields. Current accepted field names include:
- time / timestamp / t / elapsed / elapsed_time / seconds
- speed / mph / velocity / v / speed_mph

### The animation looks too basic
That is expected for this MVP. It is there to prove the product loop, not to be the final design.

## License

MIT
