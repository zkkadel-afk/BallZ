# Console guided experience — V105 baseline merge

This pass started from V103 and was deliberately reapplied to the V104 connection release (c20af75819f08ce5e50f69ddc65c451508e8805d). Then reapplied to V105 (19c3656e89ab9bdb508c27dd646be7bf06a9d2b7), preserving the Bluetooth preflight release. Keep the other agents' decisions and V104 connection timing/discovery fixes. No Bluetooth, motion-menu-core, impact, gameplay engine, rendering, or golf roll algorithm changes.

- `guided-cinema.css` is additive over `guided-setup.css`: brighter cinematic art, large opaque cards, V103's explicit high-contrast selection, responsive layout, reduced-motion behavior.
- `guided-setup.js` preserves the one-decision plan and original native launch/select controls; teaches physical gestures with read-only calibrated motion or the controller's existing events; guest lessons use screen controls. Per-device/guest tutorial history is local, versioned, separate from saved game settings. Quick play uses existing SetupMemory's validated preferences. Connection/unsupported gates remain authoritative.
- `putt-space-prompt.js` keeps all style, floor/roll and safety logic. Real feedback advances to a subsequent lesson (never starts a round from a roll/pickup). Returning same ball/style gets an explicit safety confirmation plus optional refresher.
- `menu-controls.js` routes read-only samples and profile metadata to the guided layers. First-ball welcome waits for the existing power wave. Authorized returning balls no longer repeat the welcome. Practice includes all five gestures. Existing session and detector pipelines remain unchanged.
- `console.js` and `twin-entry.js` open existing guest simulation directly after lazy loading; live Ball Twin setup remains untouched.

Checks: guided-cinema, reconnect, console-v4-buttons, owner-continuity, putt-space-prompt, connection-guide-timing, master-sound, roll-lab, ball-twin-motion, price-timer and price-bonus. The older green-select replay misses two red events on the untouched V103 baseline as well; leave motion tuning to its owner. Local browser preview route was unavailable; live UI verification and physical-ball testing are separate.

For simultaneous releases, fetch the newest production commit before editing, merge only intended code changes, preserve the native game action contracts, rerun regression checks, and publish from that merged baseline. Never restore an earlier source archive wholesale.
