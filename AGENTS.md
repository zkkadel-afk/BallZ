# BallZ — shared agent rules

Production site (the only live site): https://ballz.zkkadel.workers.dev/
This is an original buildless static web arcade. All runtime files live in `dist/`; the two active entry pages are `dist/index.html` and `dist/putt-club.html`. Read the active script imports before changing anything.

## Collaboration
- Read these instructions and fetch the latest GitHub main before each task. Create a uniquely named branch (e.g. `ai/claude/brief-task`, `ai/gemini/brief-task`, `ai/chatgpt/brief-task`). Never force-push or overwrite another agent's work.
- Main is the approved code base and is what goes live. Submit a focused pull request; include what changed, tests, and physical-device limitations. Resolve conflicts against current main and rerun tests before merge.
- Keep original BallZ design, calibration, physical Ball2 input, scoring, navigation, room tracking, mute/music/SFX, and recorded narrator intact unless the owner requests a specific change. No unnecessary broad refactors or new assets.
- Do not modify the Cloudflare configuration, production URL, access settings, or secrets. Do not publish directly or make live edits outside the shared review workflow. Never commit GitHub tokens, app credentials, device traces, or personal data.
- Avoid reading or rewriting large retired release snapshots. Reuse existing approved assets. Make narrow changes to save AI usage.
- Run `bash scripts/ci-regression.sh` from the repository root for the baseline gate; add focused tests for changed functionality. Never weaken a failing regression to get a green build.
- Physical Ball2 playback and Bluetooth validation still require a human with the hardware.

## Local preview
Run `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist` and open http://localhost:8765 in a supported browser. Physical Bluetooth support depends on the browser and hardware. Keyboard/demo play can be tested without Ball2.

## Releases
GitHub CI tests each PR and merge. Merging to `main` automatically triggers the Cloudflare Workers build ("Workers Builds: ballz") that publishes the production site, so treat every merge as a live release: merge only after the `regression` check passes, then confirm the Cloudflare check on the merge commit succeeds.

The Cloudflare check currently fails on PR branches even when the build on `main` succeeds. Do not treat a PR-branch failure alone as caused by your change. Do not deploy another website or change DNS as part of ordinary code changes.
