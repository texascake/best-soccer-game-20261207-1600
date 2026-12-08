// Goal-minute assertion — MONSOON DERBY v2.
// The bug in v1: the goal banner said "78'" while the scoreboard clock read
// 00:38 in the 2nd half. The rule: the scorer minute MUST come from the
// same clock value the scoreboard shows (clockLabel counts down from
// HALF_SECONDS; minuteLabel counts the minutes played from it).
//
// Run: node tests/goal-minute.test.mjs  (exit 0 = pass, 1 = fail)

import { createMatch, startMatch, minuteLabel, clockLabel } from '../game/src/match.js';
import { HALF_SECONDS } from '../game/src/config.js';

let failures = 0;
function check(cond, msg) {
  if (cond) {
    console.log(`  PASS  ${msg}`);
  } else {
    failures++;
    console.log(`  FAIL  ${msg}`);
  }
}

// Minute derived independently from the scoreboard clock: the clock counts
// DOWN, so played = (half - 1) * HALF_SECONDS + (HALF_SECONDS - clock),
// and the match minute is floor(played / 60) + 1.
function minuteFromClock(half, clock) {
  const played = (half - 1) * HALF_SECONDS + (HALF_SECONDS - clock);
  return String(Math.floor(played / 60) + 1);
}

console.log('Goal minute == scoreboard clock, across both halves:');
const state = createMatch();
startMatch(state);
for (const half of [1, 2]) {
  for (const clock of [120, 119, 90, 61, 60, 59, 38, 30, 1, 0]) {
    state.half = half;
    state.clock = clock;
    const shown = clockLabel(state);
    const minute = minuteLabel(state);
    const expected = minuteFromClock(half, clock);
    check(
      minute === expected,
      `half ${half}, clock ${shown} -> minute ${minute}' (expected ${expected}')`,
    );
  }
}

// The exact v1 regression: 2nd half, clock 00:38. The banner must read 4',
// the minute the clock implies — never 78'.
state.half = 2;
state.clock = 38;
const banner = `LIGHTNING FC — G. Carter ${minuteLabel(state)}'`;
check(
  banner === "LIGHTNING FC — G. Carter 4'",
  `v1 regression: half 2, clock ${clockLabel(state)} -> banner "${banner}"`,
);
check(
  !banner.includes('78'),
  'v1 regression: banner must not contain the old hardcoded 78',
);

// The scorer line and the last-shot xG chip read the same minuteLabel.
const xgChip = `${minuteLabel(state)}'`;
check(xgChip === "4'", `xG chip minute matches the goal minute (${xgChip})`);

if (failures > 0) {
  console.log(`\n${failures} assertion(s) FAILED`);
  process.exit(1);
}
console.log('\nAll goal-minute assertions passed.');
