# BallZ — shared agent rules

Cloudflare site: https://ballz.zkkadel.workers.dev/
Legacy OpenAI-hosted V220 backup: https://ballz-arcade.zachary-kade-4042.chatgpt.site
Canonical private repo: https://github.com/zkkadel-afk/BallZ
Initial GitHub seed: ChatGPT Sites production V220, source commit e95e5743d38bf69a895db6274d51e47acb19ff16.
This is an original buildless static web arcade. All runtime files live in `dist/`; the two active entry pages are `dist/index.html` and `dist/putt-club.html`. Read the active script imports before changing anything.

## Collaboration
- Read these instructions and fetch the latest GitHub main before each task. Create a uniquely named branch (e.g. `ai/claude/brief-task`, `ai/gemini/brief-task`, `ai/chatgpt/brief-task`). Never force-push or overwrite another agent's work.
- GitHub main is the approved shared codebase. Work from the latest remote main, not an old ZIP, local snapshot, or the legacy Site. Submit a focused pull request; include what changed, tests, and physical-device limitations. Resolve conflicts against current main and rerun tests before merge.
- Keep original BallZ design, calibration, physical Ball2 input, scoring, navigation, room tracking, mute/music/SFX, and recorded narrator intact unless the owner requests a specific change. No unnecessary broad refactors or new assets.
- Do not modify hosting configuration, URLs, access settings, or secrets unless specifically authorized. Do not edit the production Worker in the Cloudflare dashboard or push directly to main. Keep the legacy OpenAI Site unchanged. Never commit GitHub tokens, app credentials, device traces, or personal data.
- Avoid reading or rewriting large retired release snapshots. Reuse existing approved assets. Make narrow changes to save AI usage.
- Run `bash scripts/ci-regression.sh` from the repository root for the baseline gate; add focused tests for changed functionality. Never weaken a failing regression to get a green build.
- Physical Ball2 playback and Bluetooth validation still require a human with the hardware.

## Local preview
Run `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist` and open http://localhost:8765 in a supported browser. Physical Bluetooth support depends on the browser and hardware. Keyboard/demo play can be tested without Ball2.

## Releases
GitHub Actions tests every PR and merge. Cloudflare Workers Builds is connected to this repository and serves the Cloudflare site. Confirm production branch `main` and the build command `bash scripts/ci-regression.sh` are configured in Cloudflare before relying on unattended deployment. After owner review and green checks, merging into main triggers the configured Cloudflare production build and deployment. Keep preview builds off production; use a branch preview or localhost. Never bypass a failed check. Verify the actual Cloudflare deployment and URL after a merge. The existing OpenAI-hosted V220 site is an independent backup; do not publish edits there or change DNS without the owner's explicit request. Browser-saved calibration, room settings, and Bluetooth grants are origin-specific; do not assume they migrated.
