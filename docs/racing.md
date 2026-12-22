# Racing — implementation and test notes

## Player experience

Racing is an original, short-course arcade game. Ball2 becomes a steering wheel. Safe seated play uses gentle rotation, not throws or rolling. The racer accelerates automatically, the road edges are forgiving, and the field has deterministic AI pace. Joyride is the default for new players. Turbo adds speed and tighter turns. Each of the three tracks offers a unique landscape, route, gate layout and curves. Up to four local players can take turns with one ball; results are ranked by finish time.

The standard Ball2 navigation vocabulary still applies in the course picker, setup and pause menus: tap red/blue to browse, green to choose, and shake or small toss/catch to leave a menu where supported. While driving, turning gently steers and shaking opens the game menu. The keyboard/touch guest demo has no Bluetooth dependency.

## Technical ownership

- Existing device discovery, reconnect, settings, calibration, and packet handling have no Racing-specific changes.
- The arcade router calls `BallZRacing.enter()`, `leave()` and `setReady(ready)`; only the active Racing route receives `sample(accel, gyro, dt, q)`, and only after shared readiness and calibration.
- The Racing adapter uses the calibrated gravity-relative pose. It owns menu navigation and steering exclusively in its route. It uses established shared button-navigation and shake detection classes without changing those classes.
- Neutral is acquired quietly in-game. Explicit Continue reacquires a fresh local grip so repositioning the ball during a pause cannot lock the player out; the countdown waits for valid, quiet motion. The saved race is preserved. The timer never starts until a fresh grip is ready. Invalid or stale input pauses physical play.
- `RacingPhysics.Race` is deterministic and independent of presentation; renderer state includes track, lane, speed, rivals, timer and flags.
- The canvas renderer consumes only the frame state and the existing live Ball2 visual feed. It does not sample or mutate Bluetooth/controls. Home previews use an independent ephemeral race and never update saved records.

## Physical test (desktop Chrome, one paired Ball2)

1. Enter Racing; browse all three course choices and select a course to launch solo immediately, with Ball2 only. Change Joyride/Turbo using the optional speed setting; use Pass & play only for a local series.
2. Hold Ball2 in front of you with red left, blue right. Keep both hands on it. The screen should show readiness and count down once, without an extra connection prompt.
3. Dip the blue side gently; the car should move to the right. Dip red; it should move left. Hold a small angle steadily and confirm the response. Return the ball to neutral, watch for drift. No tosses required.
4. Keep steering through turns and aim for gates. One imperfect movement or edge contact should not end the race.
5. Shake gently to pause. Browse the pause menu with Ball2, then resume. Repeat while aligning and while counting down.
6. Interrupt the physical signal once. Verify that the timer and race pause and restore safely after reconnection. No accidental command or launch from queued data.
7. Finish a race and choose Replay, Choose Track or Arcade with Ball2. Try the two-driver local handoff if available.
8. Try keyboard and touch demos separately.

Automated unit tests validate the simulated input polarity, neutral handling, pause/teardown, deterministic race results and asset/render integration. They do not replace the physical checks above.

## Version 145 additions

- The course picker has **Learn to steer → Practice steering**, using the actual calibrated steering adapter with no running clock or race save changes. The lesson guides a gentle left turn, right turn and return to center; shake or Escape exits. It is optional rather than blocking a returning player's race.
- A live checkpoint coach shows next-star distance, its target lane window, the actual player lane and left/right/hold instructions. Physical players get an occasional muted-aware spoken cue.
- Course cards show their best collected-star count, and speed selection shows best time for each mode. All-star runs receive a matching result celebration.

Recommended physical test: enter the lesson, complete the three cues, then race through the first two gates. Test the physical red-left/blue-right polarity, responsiveness of the live ball, coach accuracy and shake/reconnect without a lost save.


## Solo-first racing upgrade

- One course selection starts a one-player race; speed preference is optional, and pass-and-play is a separate action. An existing saved race still requires explicit replacement confirmation.
- Revised deterministic pace, steering response, gate offset and stronger star/pad boost make active driving meaningfully faster. A neutral-input run finishes behind the winner on every track/mode; a guided driver can win gold on all six combinations. No rubber-banding, blocking rival collisions, or punishment for small mistakes.
- The TV coach prioritizes the next actual reward (star gate or boost pad), using red/blue/green steering cues and the physically accurate hit window. Gates have brighter labels and surfaces, and missed stars have brief, non-punitive feedback.
- Each finished solo race earns bronze; top three with at least half the stars earns silver; first with every star earns gold. Gold Joyride results offer instant Turbo. The quickest full trace creates a translucent, non-colliding personal-best ghost for subsequent solo races, with a live progress delta.
- Separate local records per course, mode and physical/demo input prevent cross-input comparisons. Old V1 personal-best records are retained in local storage, but the changed physics gets its own V2 records. Existing race saves remain readable; mixed-input or legacy incomplete-trace runs cannot create a misleading ghost record.
- Physical test: confirm red-down/blue-down, hold a gentle angle, return the ball level, collect a star and pad, shake to pause, finish and replay to see the PB ghost. Physical motion adapter, Bluetooth, calibration, music and voice engine remain unchanged.

## Coral Coast flagship (revision 3)

Coral Coast has an expanded 1,470 m solo course: lagoon, causeway, temple tunnel, waterfall canyon, cliffs, banked crescent, citadel and ocean finish. Seven star gates, four boost pads and six clean-corner opportunities reward anticipation, controlled steering and clean exits. The revised handling, rival routing and effects are limited to the new Coral Coast. Joyride and Turbo remain selectable.

New course personal bests and ghosts have a revision-specific key; existing records are not deleted. In-progress legacy Coral Coast saves continue on the original course, including remaining drivers in a pass-and-play series. Coral Cup is three progressive solo heats; medals and the cup unlock liveries. Keyboard/touch and Ball2 have separate progress. Local engine/tire sound layers and existing host clips are kept quieter and obey the shared mute setting. No discovery, Bluetooth, motion calibration or other game code is changed.

Automated coverage: racing physics and deterministic saves, all scenes including reduced motion, controls, solo launch and pause/resume, cup progression and garage, integration and existing arcade regressions. Physical steering feel and living-room loudness still require testing with a real Ball2.

Coral Coast polish: terrain is rendered before pavement to eliminate banked-road and tunnel floor bleed across the road; enclosed tunnel spans, wall lighting, waterfall shading and camera movement are presentation-only. The hold-line prompt matches the visible gate acceptance zone. Result celebrations respect reduced motion, and feedback banners no longer obscure the approaching road. No changes to race physics, records, controls or Bluetooth.

## Smooth racing pass

The racing scene uses frame-rate-independent chase-camera and visual steering easing, blended boost zoom, stable HUD coaching, adaptive canvas resolution on all courses, and preloaded panorama textures. The live canvas freezes on static pause/results/countdown screens and repaints on asset completion or resize; the reduced-motion lobby is static. The race loop uses the full supported 120 ms interval of the existing substepped physics engine for brief slow frames, and keeps longer stalls bounded. No physics constants, opponent behavior, scoring, save formats, physical input adapter, or shared Bluetooth components change. Adaptive resolution may soften scenery on slower devices while leaving HUD text sharp. Real Ball2 and TV frame-rate verification still requires hardware.
