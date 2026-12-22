# BallZ Sensor Studio — calibration profiles

The shared Ball2 v3 sensor conversion and recognition algorithms are versioned in the Site source. A per-device gravity correction is automatically applied on the next connection only if six static poses and three separate static validation captures pass the correction gates. The original motion-event thresholds remain unchanged. New balls use shared model settings and automatic startup gyro alignment; prototype offsets never transfer to another ball.

## Open the test studio on a Mac

1. Extract the ZIP into Downloads.
2. Open Terminal.
3. Run:

       cd ~/Downloads/BallZ-Sensor-Studio-V6
       python3 -m http.server 8765 --bind 127.0.0.1 --directory dist

4. Open Google Chrome to http://localhost:8765/#studio . Keep Terminal open while using the app. Alternatively, run `bash start-ballz.sh` from the extracted folder; this starts the same local server and opens Chrome.
5. Close any other app connected to the Ball2. Click **Connect ball**, choose your ball in the Bluetooth dialog and follow the alignment instructions.
6. Leave the server running while performing tests. Press Ctrl+C in Terminal when finished.

The local server is bound to loopback only. It sends no sensor data to another service. A different site origin or a different port may require re-pairing the ball. Bluetooth must be supported and enabled by the desktop browser.

## How we will calibrate

Start in Calibration Studio → Run calibrations. The 29 selectable tests span:
- Foundation: baseline noise, red and blue pole poses, plus/minus X and Z gravity poses, groove orientation, known tilt.
- Touch: independent color taps, gentle sensitivity by side, double-tap timing, shake-vs-impact.
- Rotation: known turns, all three gyro axes, multi-axis tumble.
- Flight: controlled tosses, measured rise, airtime reference, and landing/catch candidate.
- Translation: measured groove roll, controlled vertical lift, rest-to-rest movement.
- Discovery: a 15-second freeform movement with notes and its full sensor waveform.

Use the exact physical action described in the test, and fill the independent reference with the actual known count or measurement. For tossing use small, controlled upward tosses and catch near the release height. A measured marker or slow-motion video can supply reference height or time. If uncertain, leave an optional reference blank and enter movement notes. Do not use hard throws, drops, or unusually forceful impacts to calibrate.

For orientation tests, the live XYZ values are shown next to the controls. Six stationary gravity poses propose per-axis offset and gain corrections. These are displayed and exported. Validated corrections are scoped to this individual ball and apply on its next connection. Uncorrected sample columns remain available for research. Hold the ball still during the stationary tests.

You can enter an independent reference after a capture and click Compare reference without redoing the capture. The report notes partial or questionable captures. A single reference match is not evidence of independent accuracy.

## Send results for analysis

After a group of runs, use **Export report** and **Export samples** in Calibration Studio. Upload both JSON files in the conversation. Reports are stored per ball in this browser. New recordings and prior attempts are saved to IndexedDB when supported. Export backups; browser data and Bluetooth identities do not sync across browsers. Existing Sensor tests are still available and independently export raw Bluetooth sensor codes. No camera, microphone or server upload is used automatically.

## Teach the ball a move

Record at least three examples each of two distinct, safely performed 2.5-second motions. Enter a label (for example, "twist and pause") and train examples. Then press Recognize motion and perform a motion. The local template matcher outputs a candidate or rejects uncertain/unknown signatures. Its feature distance is not a probability or validated confidence level.

## What is measured and what is experimental

- Calibrated acceleration magnitude and angular rate; nominal sample-based timing.
- V5 gesture candidates with live event timeline.
- Rotation travel and axis consistency; roll distance requires circumference and no slip.
- Free-flight candidate duration; estimated rise and vertical release speed assume a same-height toss and catch.
- Short rest-to-rest movement integration with initial/final stillness and drift rejection. Not GPS, absolute 3D position, or verified horizontal throw speed.
- Peak acceleration is not measured force in newtons.
- Waveform review and freeform movement labels help discover new motion signatures.

Synthetic tests check calculations, reference comparisons, event processing, custom signature matching, countdown/capture/export UI state, and reset logic. They do not substitute for testing the physical ball.

To run the supplied synthetic tests with Node.js:
```sh
node tests/flight-metrics.cjs
node tests/intelligence.cjs
node tests/studio-ui.cjs
```

The historical replay tests require the original labeled data recordings, which were not included in the V5 source archive.
