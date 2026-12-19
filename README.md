# Stat Bars

Stat bars for your stream: give each bar a name, a max, a current value and a colour, and change them live
while you play. OBS shows them on top of your camera.

1. Install with `Stat-Bars-Setup-x.y.z.exe` from the latest release. Windows may warn because the app isn't
   signed: click **More info** → **Run anyway**.
2. In the app, add your bars and pick a corner and a stacking (row or column).
3. In OBS, add a **Browser** source with the address shown under "In OBS" (`http://127.0.0.1:4546/overlay`),
   width 1920, height 1080, above your camera.
4. Keep the app open while streaming. When there's a new version, an **Update** button shows up in the app.
