# BallZ Mechanics Lab (initial physical validation)

This standalone developer test page reuses the production Ball2 v3 BLE stream and calibrated IMU, but never alters game turns, calibration, or saved scores. It records **full-rate** raw and calibrated accel/gyro, the engine quaternion, receipt timing, stage labels, and decisions from the current Putt and Bowling roll classifiers. The public Site's audience is unchanged: the page is an unlisted developer tool, not an authenticated private route. All recordings are browser-local in IndexedDB; the tester explicitly downloads them. No capture is uploaded automatically.

## First round

Open `/mechanics-lab.html` in desktop Chrome, close other tabs connected to Ball2, connect/align, choose a floor surface and press Start. Follow the timed action cues. Confirm only if the prompts were followed; otherwise repeat or save as uncertain. Stop on a signal interruption and repeat. Confirmed tests advance automatically. Export any completed subset, or all 14, and attach the JSON to the developer conversation. The hard-floor suite takes about 5–7 minutes including resets. Carpet can be a separate round.

The suite includes matching the floor pose while held, spinning that pose in hand, placement, long aiming, minor bumps, lift, replacement, deliberate soft/normal/bowling rolls, and pickup after a roll. The motion stream is sampled at 800 Hz; Bluetooth delivery is batched, so receipt times can coincide or vary. The stage is a tester-confirmed action window, not direct contact ground truth or a precise release timestamp. No test throws or drops the ball.

## Analysis

`node scripts/analyze-mechanics.cjs <export.json> > analysis.json`

The replay preserves the nominal sample interval and observed sensor gaps, reports exact classifier state changes, and summarizes stage-specific acceleration, angular velocity, vertical impulse, tilt and axial rotation. Stored baseline events reflect the original full-precision values; replay uses values rounded to 4 decimals; threshold-edge results can differ. A false shot is a launch outside any declared roll cue. A legitimate roll is expected within that cue; allow the human timing and brief measurement window when inspecting actual results. Treat suspicious timing, interrupted tests or low capture coverage as incomplete, not ground truth.

## Next development step

After real data, implement one shared classifier behind a test switch first. Separate floor-placement evidence, sticky gameplay readiness, candidate release validation, connectivity/recovery, and exactly-once commitment. An IMU cannot directly prove contact or distinguish physically identical in-hand and grounded movements. Use confirmed movement history and conservative rejection/retry rather than promise impossibility. Validate with replay/held-out traces, then integrate both game adapters. Synthetic tests confirm the lab schema and capture protocol; they do not validate real hardware or solve false shots on their own.
