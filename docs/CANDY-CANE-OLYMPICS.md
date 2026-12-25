# Candy Cane Olympics

A Christmas party game for 2 to 10 players in two teams, Team Peppermint and Team Gingerbread, sharing one Ball2. Everyone takes a turn in each of five events, turns alternate teams, and each event's higher team total (lower for Present Unwrap) wins the gold. A tie gives both teams the gold. The game is saved after every turn.

| Event | Ball input | Score |
|---|---|---|
| Jingle Shake | Shake for 10 s. Each hard change of direction rings once (`JingleCounter`). | Jingles |
| Sleigh Steer | Ball held like a wheel, red facing the player; roll from a captured neutral steers, same maths as Racing (`TiltSteer`). 20 s. | Presents caught |
| Snowball Shot Put | Three tosses. Free fall under 0.35 g for at least 0.10 s, the FlightMetrics rule; the ball must be held steady 0.35 s before each toss so a bounce never counts (`TossTracker`). | Total feet high, `g·t²/8` from air time. It measures height, not distance. |
| Elf Says | Red and blue taps through the shared `MotionInput`. Pattern starts at 3 and grows by one each round, up to 12. | Longest pattern copied |
| Present Unwrap | Twist; any turn faster than 1.5 rad/s adds its angle, like Spin Vault (`TwistCounter`). 8 spins opens it, 12 s cap. | Seconds, lower is better |

Files: `dist/candy-olympics/` holds `model.js` (rules and motion readers, node-tested in `tests/candy-olympics.cjs`), `scene.js` (three.js snow park), `game.js` (screens, turns, input) and `style.css`. `vendor/three-candy.js` is an esbuild IIFE bundle of three.js r188 plus RoomEnvironment, EffectComposer, RenderPass, UnrealBloomPass, OutputPass and RoundedBoxGeometry (MIT). `fonts/fredoka-latin.woff2` is Fredoka (SIL Open Font License). The game loads on demand like the other lazy games.

Keyboard stand-ins: B blue, R red, Space to shake, toss or twist, arrow keys to steer, Escape to pause. `?cco2d=1` skips the 3D scene for fast flow tests.

Not yet verified with a real Ball2: the jingle thresholds, tilt direction and feel, toss detection when a toss is dropped, and tap pace in Elf Says. Ball pause (double blue) is off in Jingle Shake, Elf Says and Present Unwrap, where shaking, tapping and twisting would trigger it; Escape and the Home button pause those.
