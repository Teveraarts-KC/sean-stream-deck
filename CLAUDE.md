# Stat Bars

Windows desktop app (Electron) for Sean, the DM: an OBS overlay of stat bars (name, current / max, a hex
colour each) plus a controller to change them live. Sibling of `../stream-studio` (Myra's app); copied and
trimmed, don't couple the two. GitHub: `Teveraarts-KC/sean-stream-deck`.

## Layout

- `src/server/` — Express 5 + `ws`, inside Electron's main process on `127.0.0.1:4546` (Stream Studio uses
  4545, so both can run on one PC). `stateStore.ts` holds bars + layout and writes `state.json`; `app.ts` has
  the routes and the socket. Tests: `app.test.ts`.
- `src/web/` — React UI (Vite). `/` the controller, `/overlay` the OBS overlay (1920×1080 stage, scaled to fit).
  The controller's preview is the real overlay in an iframe. `components/BarStack.tsx` draws the bars.
- `src/electron/` — `main.ts` (single instance, server, window), `updater.ts` + `preload.ts` (update button).
- `src/shared/types.ts` — types, limits, `fillDirection()`.

## Behaviour

- Corner: one of the four. Stacking: **row** = bars side by side, filling vertically; **column** = bars under
  each other, filling horizontally.
- Bars fill away from their corner's screen edge (bottom corners up, top corners down, left corners right,
  right corners left). "Reverse fill" flips that. Column mode: one line per bar, name · bar · current / max.
  Row mode: name and value sit on the screen-edge side of the bar.
- A changed value slides the fill, and that bar alone dips ~14px and comes back (no floating −N/+N: the owner
  asked for that explicitly).
- Colours: own popover (`components/ColorPicker.tsx`) that opens on a hex field; the native picker defaults to
  RGB and can't be told otherwise, so it's only behind "More colours…".
- The header's Update button only appears when there is a new version; the Version card (app window only)
  shows the version and has "Check for updates".
- Look (Sean's mock-up): no box behind the bars. Each bar is a metal frame shaped like a long hexagon (pointed
  ends, `clip-path`), gold or silver (one setting for all bars), with textured metal, flat fill colour and dark
  navy stone inside. Thin metal pins divide the segments and poke out past the frame with small points; the
  middle pin (even segment counts) has bigger peaks. Textures are inline SVG noise blended with `overlay`
  (filters in sRGB, or the colours come out too light).
- Per bar: fill colour, segments (1–20, default 4), show/hide "current / max", show/hide on stream (new bars
  start hidden so they can be set up first), move up/down, remove (inline confirm). Lowering max pulls
  current down. Max 16 bars.

## Rules

- No native modules, no AI/API, nothing hosted: everything runs on his PC, server binds to 127.0.0.1 only.
- Real data lives on his PC (`%APPDATA%/Stat Bars/data`). Local runs: `npm run dev` (uses `./data`,
  gitignored) or `STAT_BARS_DATA=<tmp> STAT_BARS_WEB=$PWD/dist/web PORT=4599 npx tsx src/server/dev.ts`
  after `npm run build`.

## Commands

- `npm run dev` — API on :4546 + Vite on :5174. `npm test` · `npm run typecheck` · `npm start` (Electron).
- `npm run icon` — regenerates `build/icon.png`.
- **Release**: bump `version` in package.json, commit, `git tag vX.Y.Z && git push && git push --tags`.
  `.github/workflows/release.yml` builds the NSIS installer on Windows and publishes one GitHub release; the
  app's update button picks it up. The tag must match the version.
