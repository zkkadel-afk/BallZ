# Bowling Club — first release
Standalone modules in dist/bowling. New route #bowling connects to the same existing engine, menu conventions, and published arcade without rewriting other games. The original five-game featured shelf policy is unchanged; Bowl is a new native entry and Spin Vault is still in Library. 
- The Club (classic), After Hours (neon), Summit Lodge (alpine) have original WebGL environments and separate imagery. 3-frame or full ten-frame matches, 1–4 pass-and-play players, saved rounds/standing pin mask, correct strike and spare bonus scoring. 
- Ball2 uses calibrated relative lean/heading, not compass or camera-based tracking. Compact and open roll mapping use 12.5 and 21 rad/s nominal full scale; gentle toss and seated twist reuse Putt Club's motion primitives. Launch is single-shot; recovery plus deliberate placement gate must precede the next delivery. No side spin is inferred from axial floor rolls. 
- Red/blue navigation, green selection, shake for menu, tiny toss and catch for Back are handled exclusively by the Bowling adapter while the route is active. No global gesture or shared BLE detector modifications.
- Bowling physics is deterministic at fixed steps, with variable speed/gutter/pin collision, separate scorer. Animation camera follows the delivery. 
- Browser mouse/keyboard demo is available, with direction and power sliders.
- Hardware testing needed: aim comfort in both roll spaces, release differentiation, retrieval after couch-wall stopping vs open space, gentle toss release/catch, seated stages, handoff and disconnect/reconnect.
- Test: node tests/bowling-physics.cjs && node tests/bowling-controls.cjs. Existing archived positive releases and negative movement recordings validate adapter gating; no physical ball in development environment.

## Flagship polish
- Enclosed lodge, classic club lounge and electric After Hours interior have distinct lighting/materials, richer geometry, ceiling and live ball/pin reflections. Lodge reuses the existing Putt Club mountain panorama. Rendering remains bounded and skips redundant idle aim frames.
- Lane target shows the initial line near the pins (amber for gutter-bound aim); pointer fallback projects onto the lane, while roll mode uses gentle physical tilt then roll without a separate lock.
- Bowling-local roll input preserves compact/open power curves; refined aim freezes at release. Added conservative settled low-spin pickup recognition with deliberate placement, plus interruption/handoff safeguards. Seated and gentle toss modes retained. All motion improvements are in the adapter, not the shared engine.
- Immediate confirmed pinfall is separate from scoring. Impacts scale in sound/appearance; concise strike/spare cues, turkey recognition, rapid normal delivery transitions.
- Continue Round goes directly to saved gameplay (or asks for a necessary connection); new-round confirmation defaults to keeping saved progress. Standing deck and legal bonus scoring preserved.
- Verified deterministic scoring/physics, archived and synthetic sensor traces, browser pointer aim, pinfall, saved-round preservation and direct resume, pause mid-ball and resume, multiplayer handoff, all three playable WebGL venues. Real Ball2 hardware, living-room TV and the pickup thresholds need hands-on verification.
