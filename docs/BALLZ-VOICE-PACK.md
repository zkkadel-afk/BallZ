# BallZ voice host: Ryan

## Recording direction

Ryan is the independently synthesized, built-in English male voice in Qwen3-TTS-12Hz-1.7B-CustomVoice. The approved live-game commentator direction is a grounded, conversational adult male with authentic reactions to gameplay, concise clear instructions, a little anticipation at starts, and real bursts of energy when players succeed. No forced smiles, shouting, voice cloning, or reference recording. No HeyGen or other restricted audio is included.

The pre-recorded host plays local level-matched audio only. The official voice pack never falls back to a different system voice; when a cue is unavailable, the visual instruction remains. The shared host does not queue or overlap audio, follows master mute and page visibility, and stops on screen exit. The phrase bank does not automatically add or trigger any voice in a game.

The former red-up/blue-down navigation sentence is retired. No exact blue-up/red-down recording exists; use the existing neutral movement cue and distinct “Tap blue” / “Tap red” clips, with the correct visual instructions. The original recording is retained as an archive only.

The one-word Shake cue reuses the final word of Ryan’s original recorded instruction, trimmed and level-matched. The Toss and two opening direction cues are complete, independently synthesized utterances from the same pinned Qwen3 stock Ryan model, rendered on GitHub Actions. Toss has an added one-second silent tail; none of these cues are spliced or sped up. Subjective playback and ASR verification are outstanding.

## Core cue script (41 game and lobby cues)

- Tap the red side.
- Now tap blue.
- Tap blue for left.
- Tap red for right.
- Tap green to choose.
- Shake.
- Toss.
- Take your time. Tap green to skip.
- You did it!
- Tap red or blue to move. Green to choose.
- Tap red to go up, blue to go down. Green to choose.
- Tip red down. Turn left.
- Tip blue down. Turn right.
- Hold your ball level.
- Red on your left, blue on your right. Hold steady.
- Hold the ball steady to keep going.
- Hold the ball like a steering wheel. Red on your left, blue on your right.
- Next star. Turn left.
- Next star. Turn right.
- Great race! Pass the ball to the next driver.
- First place! Great driving.
- Great driving!
- Ball2 disconnected.
- Ball2 signal paused.
- Your ball is settling.
- Hold your ball in both hands.
- Keep Ball2 steady in your hands.
- Keep your ball steady.
- Tip blue down to aim right.
- Tip red down to aim left.
- Aim at the hoop. Tap green to lock.
- Tap green in the green zone.
- Tap red or green to aim again.
- Swish!
- Nice basket!
- A little more power
- A little less power
- Aim a little left
- Aim a little right
- The track stopped. Choose a track to try again.
- Welcome to BallZ! Ready for an adventure?

## Reusable phrase bank (50 additional cues for new games)

- Ready?
- Get ready.
- Let's play!
- Game on!
- Three.
- Two.
- One.
- Go!
- Your turn.
- Next player.
- Pass the ball.
- Tap green when you're ready.
- Round one.
- Next round.
- Final round.
- Bonus round!
- Nice shot!
- Great job!
- Perfect!
- New high score!
- You win!
- Well played!
- So close!
- Try again.
- Keep going.
- You've got this.
- One more try.
- Time's up.
- Ten seconds left.
- Five seconds left.
- Game over.
- Game paused.
- Resume when you're ready.
- Ball connected.
- Check your connection.
- Choose a game.
- Turn left.
- Turn right.
- Roll the ball.
- Hold steady.
- Tap green.
- Tap red.
- Tap blue.
- Shake to continue.
- New challenge!
- Level complete!
- Score!
- Let's see what you've got!
- Select your player.
- Ready for an adventure?

## Reuse a recording in a new feature

Call the shared host with the exact cue from the list, for example:

```js
window.BallZVoice?.speak("Bonus round!", { channel: "game", priority: 1 });
window.BallZVoice?.speak("Tap green when you're ready.", { channel: "lobby", priority: 0, volume: .5 });
```

The lookup is case-insensitive, collapses whitespace, and ignores trailing sentence punctuation. Avoid constructing dynamic sentences from fragments. Use visual prompts for names, scores or instructions not covered by the recording library; generate a new clip only for a genuinely new phrase. To stop speech when leaving a screen, call `BallZVoice.stop(channel)`. Keep low-priority reminders quiet and avoid repeated calls. Do not play independent audio outside the shared host.

## Assets, verification and provenance

All clips are individually generated and stored as compact mono MP3s beneath `dist/console-shell/voice/`. The versioned JS manifest maps normalized cue text to each recording. The existing 39 cue keys remain unchanged; 50 new keys are available without altering current game triggers. Model and clip provenance, measured levels, duration, checksum and automated speech recognition results are in BALLZ-VOICE-RECORDINGS.json.

Model: Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice, Apache-2.0: https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice. Stock Ryan speaker; only generated recordings are distributed, not model weights. No runtime voice API calls or paid per-cue generation. Assess naturalness and volume on the actual TV and ball setup.

### Family voice policy — active site
The list above describes the original archived 89-clip recording session, not the current playback allowlist. The live manifest intentionally excludes retired ambiguous or overly generic phrases. The shared voice player maps a few retired cues to game-specific/controller-specific approved recordings and suppresses the rest; it also blocks similar phrasing before any sound can play. Retired recordings remain recoverable in Git history, not deployed in the active static site.

### Racing speed bump cue

- Slow down! Speed bump ahead!

A single complete utterance from the same pinned stock Ryan speaker, used once per approaching speed bump when the kart exceeds its safe crossing speed.

### Racing driving lesson

- Hold Ball2 like a steering wheel, red facing you. Toss to skip.
- Tilt the ball forward, away from you, to speed up.
- Tilt the ball backward, toward you, to slow down.
- Hold your ball still. During the race, tap blue twice to pause.

Original stock Ryan, independently synthesized complete lines. The existing turn-left and turn-right recordings are reused. The lesson waits for speech; tossing skips immediately.

### Arcade Basketball shot card

- Nice! Keep shooting.
- Shoot it up with one spin.
- Too many spins.
- Not enough spin.
- One clean spin! Too many spins, or not a full spin, is a miss.
- One clean spin.
- Miss! Too many spins.
- Miss! Not a full spin.

The four “one clean spin” and “miss” lines are the ones the game speaks now; the older spin lines stay as recordings.

Original stock Ryan, independently synthesized complete lines. Basketball always says shoot or shot, never toss. The rule is read with the move card before the first shot; the spin lines only describe a miss and never ask the player to throw again.

### Racing without colours

- Hold Ball2 in both hands. Toss to skip.
- Lean forward to go faster.
- Lean backward to slow down.

Original stock Ryan, independently synthesized complete lines. In Racing Ryan never names a colour: he says turn left, turn right, lean forward, lean backward and hold your ball level.

### 8 Ballz and Spin the World move cards

- Ask a question, then shake.
- Spin your ball like a top.
- Twist the ball to look around.

Original stock Ryan, independently synthesized complete lines, each read once with its move card the first time the move is asked for.

## Math Lab (Ryan, same pinned model and speaker)

- Welcome to Math Lab!
- How old are you?
- Pick a game!
- Watch me first.
- Shake the ball and count!
- Now shake some more!
- Toss and catch to count!
- Spin the ball to roll the dice!
- Tap red to hop forward. Tap blue to hop back.
- Tap green to lock it in.
- Which one is bigger?
- Which one is smaller?
- How many?
- What time is it?
- Let's count together!
- Correct!
- You got it!
- Awesome!
- Great counting!
- Super streak!
- So close! Try again.
- Good try! Here's the answer.
- You finished! Great job!
- Nice work! You're getting stronger!
- Amazing! You're a math star!
- Perfect score! You're a math superhero!
- Round done. Nice effort.
- Wow, you crushed it! Math legend!
- Perfect round! Certified math genius!
- Let's play another round!
- Zero.
- Four.
- Five.
- Six.
- Seven.
- Eight.
- Nine.
- Ten.
- Eleven.
- Twelve.
- Thirteen.
- Fourteen.
- Fifteen.
- Sixteen.
- Seventeen.
- Eighteen.
- Nineteen.
- Twenty.
- Thirty.
- Forty.
- Fifty.
- Sixty.
- Seventy.
- Eighty.
- Ninety.
- One hundred.

### Racing brake zone cues

- Lean backward! Bump ahead!
- Lean backward! Big turn ahead!
- Nice! Now lean forward!

Original stock Ryan, independently synthesized complete lines (pinned revision, GitHub Actions CPU render). Racing narration only says moves (lean backward, lean forward, turn left, turn right), never a colour. Each warning plays once per bump or sharp turn when the kart is too fast for it; the lean-forward cheer plays at most twice per race after a good slow-down. Levels, duration and SHA-256 were checked by the renderer; no listening or speech-recognition check has been done yet.

### Science Lab missions

- Welcome to the Science Lab! Pick a mission.
- Make a guess. Then test it!
- Bullseye! What a guess!
- So close! Great guess.
- Nice try! Now you know.
- New record!
- You earned a star!
- Hold the ball still over a pillow. Then let it go.
- Hold the ball up high. Let it drop and bounce.
- Toss the ball straight up, then catch it.
- Spin the ball like a top on a table.
- Put the ball in a sock and let it swing.
- Shake the ball back and forth, super fast!
- Toss it up and catch it softly, like an egg.
- Set the ball on a table. Then tap and stomp!
- Shh! Hold still while I measure the quiet.
- Monster spotted!
- Move the ball any way you like.
- Here's what your ball measured!
- This is pretend data, just for practice.

Original stock Ryan, independently synthesized complete lines from the same pinned model, read in the friendly coach direction for children. The Science Lab speaks only these recordings: the welcome, the guess-then-test cheers, one how-to line per mission, the quiet and monster lines for the quake hunt, and a line that marks practice data as pretend.

## Music Lab: Rhythm Rescue (Ryan, same pinned model and speaker)

- Welcome to Rhythm Rescue!
- Tip the ball to pick a song.
- Shake to choose!
- Pick easy, medium, or hard.
- Easy.
- Medium.
- Hard.
- Hit the ball when a note reaches the line!
- Shake the gold notes for bonus stars!
- Song rescued!
- Amazing rhythm!
- Nice rhythm!
- You saved the song!
- Shake to play again!
- Listen for the beat.
- Twinkle, Twinkle, Little Star
- Mary Had a Little Lamb
- Row, Row, Row Your Boat
- Old MacDonald Had a Farm
- London Bridge
- Are You Sleeping?
- Jingle Bells
- We Wish You a Merry Christmas
- Ode to Joy
- Für Elise
- The Can-Can
- In the Hall of the Mountain King
- When the Saints Go Marching In
- The William Tell Overture
- The Entertainer
- Hot Cross Buns

### Big Catch fishing cues

- Welcome to Big Catch! Let's go fishing!
- Flick the ball to cast!
- A bite! Shake to hook it!
- Fish on! Spin the ball to reel it in!
- Spin, spin, spin!
- What a catch!
- Into the cooler!
- It got away. Cast again!
- It swam off. Wait for the next bite.
- Big fish! Hold on tight!
- The legends are awake!
- Super rare catch!
- New fish!
- Coral Reef
- Moonlight Lagoon
- Sunny Lake!

Original stock Ryan, independently synthesized complete lines (pinned revision, GitHub Actions CPU render) for the Big Catch fishing game. Levels, duration, SHA-256 and a speech-activity envelope were checked; no listening or speech-recognition check has been done yet.

## Ball Pet (Ryan, same pinned model and speaker)

- Welcome to Ball Pet!
- Pick your pet!
- Jelly Blob!
- Baby Dragon!
- Sleepy Hamster!
- Little Robot!
- Space Puppy!
- Your pet lives inside your ball!
- Tilt your ball to roll it around.
- Give it a shake!
- Toss it up!
- Rock it gently, like a baby.
- Hold still for a nap.
- Uh oh! Somebody's dizzy!
- Shh. It's sleeping.
- You found every move!
- Your pet loves you!
- Pick a new pet!
- Flip it over.
- Knock knock!
- Whoa, upside down!

Original stock Ryan, independently synthesized complete lines. Ryan names each pet and the five moves (tilt, shake, toss, rock, hold still) without saying colours. Decoded duration, levels and SHA-256 were checked; nobody has listened to these takes yet. The flip, knock and upside-down lines were added for the cozy-room revamp (spin reuses "Spin your ball like a top"); same checks, not listened to yet.

## Smash Shop (Ryan, same pinned model and speaker)
Rendered on a temporary GitHub Actions branch with the approved renderer (stock Ryan, pinned revision). Decoded duration, levels and SHA-256 checked; takes with extra words or long babble were rejected by duration and pause checks. No subjective audition or speech recognition is claimed.

- Welcome to the Smash Shop!
- How many smashers?
- Pick a job!
- Smash it!
- Smash when the hammer is right over the nail!
- Smash when the axe lines up with the log!
- Smash the moles. Don't hit the bunny!
- Smash as hard as you can and ring the bell!
- Smash the sword while it's glowing hot!
- Smash when the crack is on top!
- Smash the plates right in the middle!
- Bullseye!
- Great hit!
- Good hit!
- Missed it!
- Monster smash!
- Ding ding ding!
- Ouch! Watch the thumb!
- Hey, not the bunny!
- Too cold! Wait for the glow.
- Clean split!
- Stuck! Swing bigger!
- Cracked it open!
- Pass the ball to the next smasher!
- Next job!
- Last job of the day!
- Shift over! Here's the board.
- Smash Shop champion!
- Bigger smash!
- Almost rang the bell!

## Glow Rally (Ryan, same pinned model and speaker)

- Welcome to Glow Rally!
- Hold your ball like a steering wheel.
- Tilt the ball forward, away from you, to go up.
- Tilt the ball backward, toward you, to go down.
- Point for player one!
- Point for player two!
- Faster!
- Super speed!
- What a rally!
- Player one wins!
- Player two wins!
- Big paddle!

Original stock Ryan, independently synthesized complete lines from the same pinned model, in the friendly coach direction for children. Glow Rally speaks only these recordings and the existing countdown: the welcome, the steering-wheel grip and the two tilt moves (no colours in move words), each point, the speed-ups, a long rally, the bigger paddle and the winner.

### Rhythm Rescue: 13 more song titles and the color-move tips

- Yankee Doodle
- Deck the Halls
- Joy to the World
- Silent Night
- Auld Lang Syne
- Brahms' Lullaby
- Mozart's Little Night Music
- Turkish March
- Minuet in G
- Pop Goes the Weasel
- This Old Man
- Greensleeves
- Here Comes the Bride
- Tap the color that matches each note.
- Same color, right on the line!
- You got a star!
- Two stars!
- Three stars! You did it!
- The drums are back!
- The bass is back!
- The keys are back!
- The whole band is back!
- You're out!
- Welcome to Pass Party!
- Spin it!
- Toss it!
- Shake it!
- Slap it!
- Freeze! Don't move!
- Catch it nice and soft!
- Nice!
- Oh no!
- We have a Pass Party champion!
- Welcome to Spin or Bust!
- Spin the ball to spin the wheel. Then bank it, or spin again!
- Round one. Warm up!
- Round two. The stakes go up!
- Round three. High rollers!
- Final spin! Who's going all in?
- Give it a big spin!
- Big money!
- Bank it, or spin again?
- Banked!
- Double! Your turn just doubled!
- Whammy! It's all gone!
- Ouch. Whammy!
- Steal! Pick who to rob.
- Showdown! Highest toss keeps the points!
- Toss it high!
- Swap! Trade scores with anyone.
- Room vote! On three, everybody point!
- Mystery box! Keep it, or give it away.
- Jackpot!
- Oh no. It's a Whammy!
- You're on a hot streak. Somebody stop them!
- You're in the lead!
- You're up!
- Lost it all!
- All in! Here we go!
- Playing it safe.
- Drink up! Two sips.
- Give out your sips!
- Wins Spin or Bust!
- That's the game!
- Ay.
- Bee.
- See.
- Dee.
- Ee.
- Eff.
- Jee.
- Aitch.
- Eye.
- Jay.
- Kay.
- Ell.
- Em.
- En.
- Oh.
- Pee.
- Cue.
- Are.
- Ess.
- Tee.
- You.
- Vee.
- Double-you.
- Ex.
- Why.
- Zee.
