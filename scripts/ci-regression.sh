#!/usr/bin/env bash
# Fast, dependency-free baseline checks of active production flows.
set -euo pipefail
cd "$(dirname "$0")/.."
tests=(
  instruction-gate connection-ux bluetooth-reconnect
  ballz-voice connection-guide-timing connect-intro-ball-skip toss-to-skip
  guided-cinema putt-space-prompt more-games-focus racing-game-flow
  basketball-game-flow court-games full-court-live arcade-shot-clarity arcade-shootout-flow basketball-score-perfect arcade-music master-sound
  putt-controls console-home-navigation bowling-controls bowling-physics
  my-ball-menu direct-color-menu sports-hud-polish live-coach gesture-legend red-is-right
)
for test in "${tests[@]}"; do
  printf '\n=== %s ===\n' "$test"
  node "tests/$test.cjs"
done
printf '\nAll %s active-flow regression suites passed.\n' "${#tests[@]}"

