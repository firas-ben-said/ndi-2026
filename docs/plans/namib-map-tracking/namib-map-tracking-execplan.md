# NAMIB map tracking

## Outcome and current checkpoint

From the map, the explorer can follow themselves or either robot, see the path each actor actually took, and tell which section CH2019 has scanned. Panning or pinching gives the user control. Following again returns to the selected actor. When telemetry is lost, the marker holds at the last received position and reports its age. The same event remains traceable in Star Command.

The current unit is map tracking, starting with actor follow and telemetry freshness. The reference is [PR #30](https://github.com/ndi-2026-khaliha-ala-claude/ndi-2026/pull/30) at `819ca77`. GitHub reports that PR as open. [PR #45](https://github.com/ndi-2026-khaliha-ala-claude/ndi-2026/pull/45) landed in `develop` at `e1fb370` and includes selected terrain and scan ideas from PR #30. Use `e1fb370` as the comparison baseline and re-fetch `develop` before any future implementation. Implementation lives on the local `feat/namib-map-tracking` branch. The scoped preview uses Vite on port 5174 with the shared demo backend on 8080.

## What the reference does well

| Behavior | Evidence and decision |
| --- | --- |
| Breadcrumbs and rerouting | `explorer.ts` advances along waypoints at surface-specific speeds. `Cockpit.tsx` stores walked points separately from the remaining plan. Keep that separation and the ability to route through a map pin. Maintain continuity when a new destination is picked mid-walk. |
| Visible scout work | `scout.ts` models transit, scanning and a pause for a sighting. `ScoutDock.tsx` shows the current task, the path-ahead percentage and auto/manual controls. Put that concise status in the existing Robots sheet. Keep the range ring linked to a fresh scanning state and distinguish an observed hazard from a confirmed one. |
| Support rover behavior | `mission.ts` puts QrX16 about 400 m behind the explorer along their trail. Use distance along the recorded trail for a follow order, so the rover follows bends. Keep the exact distance a demo parameter to validate on screen. |
| Camera and map interaction | `MissionMap.tsx` interpolates markers, renders heading, reduces label collisions, and disengages explorer follow on map gestures. Those Leaflet behaviors also exist in `develop`. Extend the existing follow control to all three actors. The branch's Google Relief updates marker positions with a separate camera and no equivalent follow mode. |

PR #30 uses a browser simulation for its movements and detections. `develop` already receives position, freshness and events for shared runs from `backend/app/mission_telemetry.py` through `frontend/src/api.ts`. The frontend also supports local route planning and robot orders. Keep the mode visible so a local preview cannot appear as shared telemetry. The branch's coverage function estimates proximity to a scanned path. A percentage expresses simulated inspection progress and can still include a tentative hazard.

## Implementation sequence

1. **Camera and freshness.** In `frontend/src/namib/MissionMap.tsx`, replace the explorer-only selection with a follow target. Add an actor control to the existing Mission or Robots sheet and retain a single follow control on the map. Configure the camera to pan inside a padded area, preserve the user's zoom and disengage on manual gestures. Use the existing Leaflet path first, then add equivalent camera behavior through `GoogleSatelliteMap.tsx` and `GoogleReliefMap.tsx` after a small SDK event spike. Follow state remains explicit through a provider change. On stale data, keep the last accepted point, stop interpolation and display its age.
2. **Tracks and next destination.** Build walked and scanned segments from accepted samples of the active run. Append only new samples, bound the recorded history, and split a trail across a telemetry gap. Keep planned, traveled and scanned paths visually distinct. In the existing `routePlanner.ts`, add one optional via pin as two route legs. Preserve the trail during a reroute and start route calculations at the current explorer position. Keep quickest and lower-exposure choices and display available differences in time and risk.
3. **Scout and rover behavior.** Extend `roverMotion.ts` and the existing Robots sheet with scout status, scan progress, a clear map-pick target, and trail-follow for QrX16. Recalculate scan progress against the remaining route after a reroute while retaining valid overlap from earlier scans. Use wording such as “Scan simulé · 68 %” and show a tentative sighting with source and timestamp. Keep commands local initially. Shared robot orders become a separate implementation checkpoint if the demo needs them, with the backend owning their progression and the QG reading the same run.

## Validation and acceptance

- **Touched surfaces** — Map camera and gestures, position rendering, route planner, robot controls, and any later shared telemetry contract.
- **Risk class** — Browser interactions and moving UI state first. Shared authority and timing become higher risk if the packet or order contract changes.
- **Required validation** — Pin the existing Sesriem standard replay with a QrX16 link loss and a CH2019 observation. At 360 and 390 px and at desktop width, follow each actor, pan or pinch to disengage, resume without a zoom change, and switch layers. Verify stale and out-of-order samples, track deduplication, reduced motion and the local imagery fallback. Reroute while moving, test a via pin on a bend and compare routes. Check coverage with no scan, partial overlap, a gap and a reroute. Check QrX16 follows a bend along the trail. Match event and position in Star Command, with distinct acknowledgements and no automatic SOS. Use focused Vitest suites, then `make lint`, `make test` and `npm --prefix frontend run build`. Use `make dev` for browser proof on port 5173.
- **Deferred validation** — Live hardware, production promotion and shared robot commands until their checkpoint.
- **Release smoke required** — For a hosted demo, repeat the pinned replay on phone and desktop and verify the QG receives the same run. The present review includes no release.
- **Review receipt** — The branch's six focused explorer, scout, mission, cockpit and map suites passed 34 tests against an isolated export of `819ca77`. This verifies the branch baseline for those suites. The proposed camera and tracking changes are pending implementation and their browser checks.

## Implementation receipts

- Actor follow and freshness are implemented across the local map, Google Satellite and Google Relief. Leaflet follows within a padded viewport. Google providers update the target center while preserving the existing zoom or range. Manual navigation releases following. Robot labels preserve their last accepted position and show the age when a link is stale. Keyboard, camera and marker behavior passed 28 focused tests. Mobile Chromium at 390 px verified changing actors, pinch release, resume, QrX16 stale labeling and link recovery in `6d880b8ecef14658bc0fbf45c65d9864`. Google provider behavior is covered with SDK stubs. A live Google browser pass remains pending for this branch. [Google 3D Maps camera reference](https://developers.google.com/maps/documentation/javascript/reference/3d-map)
