const assert = require('node:assert/strict');
const G = require('../dist/golf-game.js');
const Tour = require('../dist/golf-tour.js');

// Find a playable route using only whole-degree, whole-percent shots.
// Search branches never change the course or the ball on the chosen route.
const fps = Number(process.env.GOLF_FPS || 60);
const observed = new Set();
function attempt(course, from, degrees, power) {
  const ball = {...from};
  G.putt(ball, degrees * Math.PI / 180, power);
  for (let frame = 0; frame < fps * 12; frame++) {
    const event = G.tick(ball, course, 1 / fps);
    if (!(ball.x >= 0 && ball.x <= G.W && ball.y >= 0 && ball.y <= G.H &&
          Number.isFinite(ball.vx) && Number.isFinite(ball.vy))) {
      assert.fail(`${course.name} escaped at ${degrees}° / ${power}% from ${JSON.stringify(from)}`);
    }
    if (event === 'water') { observed.add('water'); return null; }
    if (event === 'hole' || event === 'stop') {
      for (const key of ['looped', 'boosted', 'banks', 'rim']) {
        if (ball[key]) observed.add(key);
      }
      return {ball, event, degrees, power, distance:course.surface?.distance(ball)??G.dist(ball, course.cup)};
    }
  }
  assert.fail(`${course.name} never settled at ${degrees}° / ${power}% from ${JSON.stringify(from)}`);
}

function choose(course, ball) {
  const d = course.surface?.distance(ball)??G.dist(ball, course.cup);
  const target=course.surface?.target(ball)||course.cup;
  const aim = Math.round(Math.atan2(target.y - ball.y, target.x - ball.x) * 180 / Math.PI);
  const suggested = Math.round(G.suggestedPower(d));
  let best = null;
  for (const offset of [0, -3, 3, -9, 9, -18, 18, -32, 32, -50, 50, -75, 75, -110, 110, 180]) {
    const powers = new Set([suggested, suggested + 4, suggested - 4, 100, 78, 59, 40, 25]);
    for (const power of powers) {
      if (power < 4 || power > 100) continue;
      const shot = attempt(course, ball, aim + offset, power);
      if (!shot) continue;
      if (shot.event === 'hole') return shot;
      if (!best || shot.distance < best.distance) best = shot;
    }
    if (best && best.distance < 35) break;
  }
  return best;
}

const failures = [], counts = {};
const layouts = new Set();
for (let world = 0; world < 5; world++) {
  for (let index = 0; index < 18; index++) {
    const c = Tour.hole(world, index, 'club');
    const label = `${world + 1}.${index + 1} ${c.name}`;
    layouts.add(JSON.stringify([c.tee, c.cup, c.water, c.sand, c.bumpers, c.boosts, c.loop,
      [120,240,360,480].map(x => [c.lane(x), c.height(x)])]));
    let ball = G.newBall(c), holed = false;
    const route = [];
    for (let stroke = 1; stroke <= 8; stroke++) {
      const shot = choose(c, ball);
      if (!shot) break;
      route.push(`${shot.degrees}°/${shot.power}%`);
      ball = shot.ball;
      if (shot.event === 'hole') {
        holed = true;
        counts[stroke] = (counts[stroke] || 0) + 1;
        break;
      }
    }
    if (!holed) failures.push(`${label} at (${Math.round(ball.x)},${Math.round(ball.y)}) via ${route.join(' ')}`);
    if (process.argv.includes('--verbose')) console.log(label, route.join(' '));
  }
}
console.log(`Tour at ${fps} Hz: ${90 - failures.length}/90 holed. Routes by stroke count:`, counts);
assert.equal(failures.length, 0, 'No route found:\n' + failures.join('\n'));
assert.equal(layouts.size, 90, 'Duplicate playable layouts');
for (const key of ['water', 'looped', 'boosted', 'banks', 'rim']) {
  assert(observed.has(key), 'No trial shot exercised ' + key);
}
