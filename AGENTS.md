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

## Ryan voice — new recorded phrases
- BallZ's approved narrator is the original **stock Ryan** speaker from [Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice), pinned to model revision `0c0e3051f131929182e2c023b9537f8b1c68adfe`. Use the English Ryan speaker setting, not a similarly named voice, voice clone, alternate TTS provider, or browser speech synthesis. Reuse complete approved recordings when suitable.
- The proven render method is the standard GitHub Actions Ubuntu CPU runner (no separate paid voice service): [working Python renderer](https://github.com/zkkadel-afk/BallZ/blob/9132e5fac29974cf2d758b7b45e15e3eafe37f52/scripts/ryan-racing-render.py) and [working Actions workflow](https://github.com/zkkadel-afk/BallZ/blob/9132e5fac29974cf2d758b7b45e15e3eafe37f52/.github/workflows/ryan-racing-render.yml). These immutable links preserve the successful reference implementation. Copy and adapt them on a **new isolated render branch**; change the branch filter and push destination to that branch, and change only the requested cue list and unique asset names. The workflow installs the pinned CPU-only synthesis runtime and downloads the pinned model. Do not merge the temporary renderer/workflow or output directory into main.
- Render every phrase as one independent, complete natural utterance with Ryan's friendly, grounded sports-commentator delivery. No splicing words, artificial speed changes, replacement voices, or unnecessary regeneration. Use concise, child-friendly directions. Preserve the existing level-matched mono 24 kHz MP3 format and natural consonant endings; leave at least 0.5 seconds of quiet tail (1 second for short cues like “Toss”). Check exact words, natural delivery, decoded duration, levels, SHA-256 and ending; listen when possible, and report any unverified listening checks honestly.
- Integrate only approved finished clips into `dist/console-shell/voice/` on a focused review branch based on the latest main; register the exact normalized cue in `dist/console-shell/voice-pack.js`, update `docs/BALLZ-VOICE-RECORDINGS.json`, `docs/BALLZ-VOICE-PACK.md` and corresponding voice tests, and refresh affected script cache versions in both active entry pages. Keep existing recordings, family voice rules, mute, timing, and no-overlap behavior intact. Use the existing BallZVoice narrator so speech matches the visible instruction and does not cut off when the player completes an action; explicit skip/mute may stop it, and unavailable speech must never trap play. Run the normal regression gate before merging. If the pinned model is unavailable, tell the owner rather than substituting a voice.

## Local preview
Run `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist` and open http://localhost:8765 in a supported browser. Physical Bluetooth support depends on the browser and hardware. Keyboard/demo play can be tested without Ball2.

## Releases
GitHub CI tests each PR and merge. Merging to `main` automatically triggers the Cloudflare Workers build ("Workers Builds: ballz") that publishes the production site, so treat every merge as a live release: merge only after the `regression` check passes, then confirm the Cloudflare check on the merge commit succeeds.

The Cloudflare check currently fails on PR branches even when the build on `main` succeeds. Do not treat a PR-branch failure alone as caused by your change. Do not deploy another website or change DNS as part of ordinary code changes.
