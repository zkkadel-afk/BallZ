# Hoop Club — Basketball

An original five-shot living-room challenge with increasingly distant baskets and a three-point finale. The player never needs to throw the physical Ball2. The same live calibrated red/blue shell with green groove is visible while aiming; the virtual ball uses a deterministic flight from the selected aim and power, independent of further hand movement.

## Physical test

1. Connect Ball2 and select Basketball from the Arcade. Tap red/blue to navigate, green to choose Play with Ball2.
2. Hold the ball in both hands with red on the left and blue on the right. Keep still until the aim prompt appears. Gently lower one side and verify the preview bends toward that side.
3. Tap green to lock the aim. Wait for the power marker to reach the green zone, then tap green again. The shot should animate without requiring a real toss or an impact.
4. Check that a single tap cannot both lock and launch; ordinary lifting or tilting should never launch a shot. Check the high-scoring centered trajectory and a deliberately off-center miss.
5. Shake to pause and choose Continue using only Ball2. Interrupt the connection once before shooting: the game should pause and wait until the ball is connected and settled.
6. Complete all five shots, choose Replay or Arcade with Ball2, and verify that the personal best is retained.
7. The standalone keyboard/touch demo is accessible without Bluetooth: arrow keys/aim slider, Enter to lock, Enter/Space to shoot, Escape to pause.

The isolated route is readiness-gated by the existing arcade router. It does not modify the Bluetooth, global calibration or rolling-motion engines. Sensor samples, scoring and virtual ball flight are local. Completed shots, player turns and personal best persist through page reloads. An unfinished shot is restarted from aim on reload; if a basket was already scored, resume advances to the next shot instead of awarding it again.

## Version 145 additions

- Five original shot positions move relative to the shooter and require real left/right aim. The rim, preview trajectory, aiming zone, scoring and power band share the same target geometry. A green zone means a make is possible at the locked angle.
- In the power stage, a qualified red tap (Backspace or the Aim again button in demo) returns to aim without consuming a shot or changing its score. If the locked angle has no possible scoring power, green also safely returns to aim rather than forcing a miss.
- **Play together** supports 2–5 local players with five identical shots per person, explicit pass-and-play handoffs, standings, tied winners and rematches. The same Ball2 can be passed around; no accounts or new connection are required.
- The Arcade's Continue game action restores a checkpoint. Physical saves never silently switch to keyboard after a disconnect.

Recommended test: shoot from the second and third spots using opposite physical tilts, deliberately lock a poor aim and re-aim, disconnect mid-round, then complete a two-player round. Timing and real tap latency still need hardware validation.
