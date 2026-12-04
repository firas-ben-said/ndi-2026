# NAMIB map home and sensor provenance

The first view opens the expedition map. Mobile presents the map and one field navigation bar. Weather, checklist, health and robots are reachable as field panels. Star Command remains available on a separate screen. Games keep their own views. Existing deeper URLs remain usable for the challenge jury and the team.

The baseline is local `feat/namib-map-tracking` at `c342787`. Pingu and Data Detective can be tried together from the isolated preview on port 5187. Their PRs have independent staging gates. The tracking branch does not import either feature branch.

## Work order

1. Change the root hash route to the map. Keep the old cockpit at `#/home` for direct access. Consolidate secondary-page navigation. Use the existing field sheet and NAMIB visual language for forecast and checklist. The old Vigilance URL opens the map.
2. Retain accepted wearable samples in the mission run, with observation time, and show recent samples in the health sheet. Preserve the current body classification and source labels. A replay restart clears its sample log. Device or external feeds must identify their source and retain their own timestamps.
3. Verify the map, field tools, data history, and explicit game routes. Physical heart-rate ingest needs a device and its connection method. Any future persistent health log needs a defined retention policy.

## Testing-strategy checkpoint

- **Touched surfaces** — SPA hash routes, field sheet navigation and responsive layout, mission telemetry read shape and health panel.
- **Risk class** — Navigation and focus. Shared telemetry contracts and source provenance.
- **Required validation** — Root and explicit URL tests, direct Escape navigation, preservation of a shared run while switching panels, 360/390 px and desktop browser paths. Verify forecast and missing data states. Replay tests prove recorded values match accepted samples, timestamps are ordered, and a new run starts with an empty prior history. Run lint, targeted backend tests, frontend suite and production build.
- **Deferred validation** — Physical heart-rate/BLE readings, sensor firmware, persistent health retention. A physical device is required to verify the first two.
- **Release smoke required** — Verify root navigation plus map-to-health and map-to-QG on the hosted build before promotion.

## Implementation evidence

- Map is the root view. Field tools open inside the map and the checklist also works through its direct URL. A result disappears on editing the loadout. An explicit GPS action uses the device location API and displays position and accuracy locally. The forecast remains labeled simulated. Chromium verified desktop navigation and the 390 px map-to-tools flow with emulated browser coordinates.
- The mission now retains accepted wearable samples in a bounded server-side run log. The health sheet shows six recent readings, with the full run sample count. Browser run `49c142ee82704797bde98d30980d9f98` verified the read path. Demo packets have simulated provenance, and the log is held in memory. The ordinary BodyHealth historical endpoint reconstructs a trend.
- Escape opens its first fictional message automatically. The console is attached to the viewport outside the entrance animation. Browser checks covered 390 × 410, 390 × 844 and 1440 × 900. The downstream game logic and routes retain their existing permissions.
