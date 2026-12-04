# AI Link relief and cockpit PIN

Port Eya Ben Hassine’s change from PR #46 onto the current `develop` baseline. The two demo flows are switching from Drawing back to Relief and entering the cockpit PIN once for both Human control and proposal decisions. Use the authored change `a1d6388` as the source and preserve attribution. Publish a separate PR to `develop` for review.

## Validation and acceptance

- Touched surfaces — AI Link canvas lifecycle, browser-memory PIN state and proposal controls. The existing server validates every protected action.
- Risk class — WebGL context disposal and consistency between mounted PIN fields.
- Required validation — Draw, return to Relief on a fresh canvas, and reapply render state. Enter the PIN in Human control and verify the proposal sends the same value. Run the existing missing/wrong/valid-PIN backend checks, frontend tests, lint and build.
- Deferred validation — No hosted environment or production credentials are needed. Use disposable test PIN data.
- Release smoke — On staging, switch views and rehearse a proposal with an operator before the demo.

## Handoff

Cherry-picked the authored change onto `495fbbe`; the remaining PR #46 commits bring in earlier stages of `develop`. The full frontend suite passed all 373 tests after a serial retry of two timing failures. Format, lint, production build and 44 backend MCP tests passed. Chromium exercised the full AI Link page with a disposable proposal fixture. Drawing disposed the old canvas, Relief rendered again on a fresh canvas, Human control shared the PIN with the proposal decision, and reload cleared it. The hosted app will gain these fixes after team approval and staging deployment.
