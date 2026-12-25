#!/usr/bin/env bash
# Fast, dependency-free baseline checks of active production flows.
set -euo pipefail
cd "$(dirname "$0")/.."
tests=(
  instruction-gate connection-ux bluetooth-reconnect
  ballz-voice connection-guide-timing connect-intro-ball-skip toss-to-skip
  guided-cinema putt-space-prompt more-games-focus more-games-full-screen racing-game-flow
  basketball-game-flow court-games full-court-live arcade-shot-clarity arcade-shootout-flow arcade-showtime arcade-physics basketball-score-perfect arcade-music master-sound
  putt-controls console-home-navigation bowling-controls bowling-physics bowling-duo
  my-ball-menu direct-color-menu sports-hud-polish live-coach move-card gesture-legend red-is-right
  eight-ballz math-lab rhythm-rescue big-catch pet glow-rally pause-menu
)
for test in "${tests[@]}"; do
  printf '\n=== %s ===\n' "$test"
  node "tests/$test.cjs"
done
printf '\nAll %s active-flow regression suites passed.\n' "${#tests[@]}"

# Every other suite runs too, so older tests cannot silently go stale.
# Skipped: export-reports needs a private device recording as an argument;
# arcade-visual-preview, world-visual-preview and pet-visual-preview need a running Chrome and have their own workflows.
skip=" ${tests[*]} export-reports arcade-visual-preview world-visual-preview pet-visual-preview "
extra=0
for file in tests/*.cjs; do
  name="$(basename "$file" .cjs)"
  [[ "$skip" == *" $name "* ]] && continue
  printf '\n=== %s ===\n' "$name"
  node "$file"
  extra=$((extra + 1))
done
printf '\nAll %s remaining suites passed.\n' "$extra"
