# Ball Twin — roadmap concept

A motion sandbox, not a scored game to start. An original, default 3D human avatar holds a recognizable red/blue Ball2 with the green seam. A neutral outdoor court or studio environment makes it easy to see the ball and its trajectory.

## Setup and experience
- Put the physical ball on a clear, flat surface, red hemisphere facing up, and hold it stationary while the app establishes gravity, bias, reference height and a local starting pose. Use a simple visual guide with automatic confirmation.
- Lift it; the avatar reaches down and lifts the virtual ball. Twist, hold, shake, gently toss/catch or bounce: the virtual ball should react promptly and plausibly, with the avatar following the ball.
- Show a third-person view with optional front/side views, slow motion and a short replay. Keep it a free-play toy first, designed for a TV.

## Technical approach and validation
- Use the existing per-ball calibration and live Bluetooth IMU stream. The new floor pose is a sandbox reference, not a replacement for already calibrated sensor parameters.
- Measure orientation, rotation rate, acceleration and recognized motion events. Estimate local displacement and flight arcs only over short windows; use verified stationary/impact/catch events to reset drift. Gravity establishes vertical, not absolute room heading or absolute position.
- Use procedural pose selection and inverse kinematics to place the character's hands plausibly around the predicted ball pose. A hand/body pose and the ball's continuous position are estimates, not directly measured by the sensor.
- Test rest→lift→rest, slow twists, shake, gentle toss/catch, and safe low bounces individually; verify event timing, responsiveness and recovery. Stage clear-space guidance, and permit users to opt out of any toss/bounce tests.
- Start with a fresh sandbox module behind its own route, without changing the existing BLE engine or game logic. Test with the physical prototype before enabling a public playable route.

Visual concept art represents an original future character; it is not a screenshot of implemented gameplay.

## V46 first interactive prototype
- Integrated as a preview game in the main library, with a lightweight 3D original procedural character and local-space motion estimates. Uses existing calibrated IMU stream through an isolated route-specific adapter; no second Bluetooth connection. Motion engine and renderer lazy-load only in Ball Twin.
- Relative floor reference: red pole up within tolerance, stationary for 0.9 s. Reference resets on reconnect or motion interruption. Approximate nominal physical radius 0.0566 m (14-inch circumference); rendered ball slightly enlarged for visibility.
- Inference covers orientation, lift/held state, twist, shake, short flight/impact candidates, and sustained yaw with centripetal evidence as a whole-body-turn candidate. Position bounds, short integration windows and stillness reset limit drift; no absolute positioning or exact body pose.
- Replay: last 5 seconds at half speed. Browser demo is explicitly simulated and available only without a connected ball.
- Engineering capture: use `?twinlab=1#twin`. Select test label, start/stop capture, download JSON with native-rate calibrated acceleration/gyro/orientation (up to 60 s), 50 Hz estimated poses, state/event logs. No upload or cloud collection occurs. Video of the physical motion plus the display is valuable ground truth; user can separately choose to share it.
- Physical acceptance testing is still outstanding. Prioritize lift/lower, arm extension, isolated wrist twist, slow 360-degree torso rotation, then optional gentle toss/catch and low bounce with clear space. Do not ask new players to use developer captures or a separate motion lab.
- Product direction: concentrate on 1–5 people playing in the same living room, including solo entertainment. Sports are only one category. No global matchmaking or leaderboard needed for initial releases.
