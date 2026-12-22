# Room Tracking Lab — physical feasibility experiment

Open `/spatial-lab.html` on desktop Chrome. Close other tabs connected to Ball2.
This unlisted, browser-local tool shares the existing decoder and read-only
per-device calibration. No gameplay tracks, profiles, or scoring change.

Use a tape measure to mark a start, forward, right, back, and a second corner
mark (equal legs, 3 ft by default). A shorter measured route is fine. Keep
the red side horizontally pointed toward the forward mark at the start.
Six selected tests isolate quiet/hand-only false positives, straight and
sideways/backward directions, then a 90-degree corner. Count actual steps
yourself, enter the measured leg distance, and save only matched movements.
The corner's endpoint is diagonal; the plotted estimate is not total path
length. Repeat any test that has surprising results. Export the JSON. Existing
Mechanics Lab covers floor contact/rolling/pickup; calibration and raw sensor
diagnostics remain available separately rather than being duplicated.

Each capture includes raw accel/gyro counts, calibrated body axes, the
production orientation quaternion, nominal 800 Hz timing, receipt times and
stage labels. Estimates are independent of entered reference values: vertical
acceleration peaks are experimental step candidates; world-frame horizontal
acceleration is integrated and endpoint velocity drift removed to estimate the
displacement vector in the initial red-side reference frame. It is not GPS,
compass heading, exact step recognition, or a validated room map. Moving the
ball in the hands can resemble walking; direction and distance may have large
errors even on complete traces. Invalid or interrupted traces are available
only as uncertain recordings. Raw data supports testing alternative models
without repeating every trial. No raw samples are uploaded automatically.

Run `node tests/spatial-lab.cjs` for simulated directional, step, and quality
checks. Synthetic fixtures do not establish physical accuracy.
