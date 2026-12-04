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

## Expedition workspace checkpoint

The existing plan covers the map and shared replay. Extend it with a journal on the map, a common game navigation bar, hazard evidence and a device intake contract. Work in the local combined branch `feat/namib-expedition-workspace` where both challenge routes are available. The reference preview is the production build on 5187. Run `npm run build` from frontend and restart the local API after backend changes. Use the project's `make fmt`, `make lint` and `make test` targets for validation.

1. Preserve the mission journal in a map sheet. Redirect the old Cockpit to the map, the checklist URL to its sheet, and Base camp to Star Command. Use one navbar in Escape and Pingu. Keep old deep links meaningful.
2. Keep explicit simulated provenance on camera evidence, show new animal and terrain categories plus current hazards in the journal, and acknowledge a field notification without deleting the observation.
3. Permit map-based exploration beyond the existing trail graph. Real browser GPS is permission-based and displayed locally as a separate map position. Off-trail previews are clearly marked as simulated, unverified routes.
4. Add opt-in authenticated device intake for position, battery, signal, and camera or external hazard observations. Provide a deterministic submitted-packet test and validate order, timestamp, duplicates and device identity. A camera classifier, a weather provider, real devices and any release remain external verification.

### Checkpoint receipt

- The local delivery branch is `feat/namib-expedition-workspace`, checked out under `~/nuitinfo/ndi-2026-expedition-workspace`. It incorporates the two challenge branches locally. Their original GitHub PRs #35 and #38 still require review before staging. Keep this integration preview local while their reviews are pending.
- Run the production preview by building `frontend` with `npm run build`, then launch the app from `backend` with `.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 5187`. Check `GET /api/mission` and `GET /api/robots/telemetry`. Restart Uvicorn after backend changes and when the preview is idle.
- Lint, production build, the full repository suites during the checkpoint, and focused suites after follow-up changes passed. The final browser run `3c09f0c335834d83b8b9424765dd7ee3` verified the phone GPS marker with emulated coordinates, the out-of-area terrain picker, all five photos, switching out of an active Pingu run, and the same mission on desktop Star Command. A separate isolated run submitted four authenticated robot packets and verified two observation episodes, dismissal behavior, and the sample history on mobile.
- Local review covered device credential boundaries, ordered timestamps and idempotent retries, provenance, and map/game navigation. The optional second-review service returned HTTP 503. The device API is verified against sample packets. Optical classification, weather authority integration, and hardware verification need their inputs. Device readings live in a bounded in-memory history, while local scout findings survive page changes within the browser session.

### Free route selection follow-up

The normal destination picker now checks the existing trail graph and falls back to a direct simulated route when the tapped point cannot be reached on a mapped trail. A separate drawing action preserves intermediate user-selected waypoints and supports removing the last point. A shared replay remains deterministic. The drawing action exits the replay on this browser and leaves the shared run running for the QG. Browser test `00c8aabb0bae423ab2a143bf50ac558b` verified the free tap, the two-point mobile path, undo, confirmation, and QG run continuity. The 35 focused tests, frontend lint and production build passed.

### Data Detective device audit

The current unit extends the read-only cockpit audit to the same CH2019/QrX16 packet store used by the map. Report external-device freshness per robot, distinguish a configured device awaiting transmissions from an unused gateway, and keep simulated data visibly labeled. Make the feed summary easy to find on a phone.

- Touched surfaces: gateway freshness projection, existing Detective audit response, map device badge, Detective results and responsive layout.
- Risk class: additive API response and consistent observation timestamps. The existing receiver remains the authority for authentication and input validation.
- Required validation: configured missing device, healthy and stale packets, exact threshold, simulation source separation, read-only results, frontend rendering, existing gateway tests, lint and production build.
- Deferred validation: live robot and camera footage. Browser verification uses lab packets in a disposable local instance. Release smoke is required only when staged.

Data Detective now reads the gateway snapshot with the same 10-second freshness threshold used on the map. Its external results show battery, signal and sequence evidence, and label configured robots that have never sent a packet. A mobile browser test in an isolated instance showed fresh CH2019 and stale QrX16, then opened the Star Command journal. Backend and frontend suites for the changed surfaces passed, along with lint and the production build. The public preview on port 5187 uses its usual unconfigured gateway. The camera classifier, live hardware validation and production promotion remain separate work.

### PR #52 fleet telemetry follow-up

The fleet cards and robot detail use the same battery reading and the same stale status as the map. The replay retains its own readings, and the simulator still supplies defaults when no external packet is present. A cockpit regression test checks QrX16 at 42% battery with a fresh packet, then advances the polling clock to verify that the fleet card and detail both reflect the stale connection. All 24 cockpit tests, lint and the production build passed.

### PR #53 landing and navigation follow-up

The latest request supersedes the earlier map-first decision. Open the Portale Accueil on an empty hash and share one application navbar across the landing, map, health, Star Command and games. Keep explicit map links, legacy cockpit links, field actions and challenge routes working. Use the existing PR #53 branch. Verify hash routing, Pingu exit, the portal-to-map transition and navigation at phone and desktop widths before handing the PR back for approval.

The shared header and QG layout are ready for review in PR #53. The menu keeps the three primary destinations visible, retains the direct game and health routes, and stays above the Pingu overlay. The QG highlights outstanding warnings and shows position and simulated hydration in separate cards. Formatting, lint, the production build and all 370 frontend tests passed. Chromium confirmed the shared navigation at 360, 390 and 1440 px. The simulated QG event `d2b52a58b19347a4a33f9c2debdd8513:3` appeared on both phone and desktop, and the acknowledgement propagated between them.

PR #30 remains open. Its terrain and scan ideas are already integrated through PR #45, with route and navigation follow-ups through PR #52. The dedicated ScoutDock and automatic post-detection detour and rescan remain reference behaviors for a separate tracking decision.

### One-tap map hazard access

PR #53 landed on `develop` at `2477a84`. Branch `feat/namib-hazard-access` from that baseline. Replace the conditional report counter with one persistent « Faune et dangers » control in the existing map chrome. Open the existing hazard sheet in one action. Show its empty state before detections, retain the scout's findings after dismissing the notification, and expose the shared snake evidence through the existing incident flow. Keep simulated findings, received detections and reference photos clearly labeled.

- Touched surfaces — Map overlay, cockpit hazard sheet, existing scout observation and incident navigation.
- Risk class — Mobile layout and evidence provenance. Existing map providers share the overlay.
- Required validation — Empty panel, simulated terrain observation, dismissal and reopen, and shared snake evidence. Check tap target and route picker at 360, 390 and 1440 px. Run format, lint, frontend tests with LCOV, and production build.
- Deferred validation — Hardware and inference. Existing routes remain simulated and off-trail warnings remain in force.
- Release smoke — Repeat map → hazards → snake evidence on the hosted phone layout after staging.

Implemented in the map overlay and existing hazard sheet. The latest received report remains visible after dismissing its notification. The stock snake observation opens the existing simulated evidence and Inc-001 review. The 26 focused cockpit tests, formatting, lint and production build passed. Chromium at 360 and 390 px confirmed one-tap access and the off-trail warning. At 1440 px it followed a simulated sighting through the hazard sheet to the incident review. Local production preview uses port 5193.
