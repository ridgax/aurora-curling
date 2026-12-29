// Aurora Curling physics: a stone slides on pebbled ice, loses speed to
// friction, curls sideways as it slows, and knocks other stones around.
// Everything is in canvas pixels and seconds; the sheet is seen from above,
// the hack is on the left and the house (target rings) on the right.

export const VIEW = { w: 1280, h: 720 };
export const SHEET = { x: 36, y: 104, w: 1208, h: 548 };
export const CENTER_Y = SHEET.y + SHEET.h / 2;
export const HOUSE = { x: 1028, y: CENTER_Y, rings: [148, 102, 58, 20] };
export const HACK_X = 150;
export const HOG_X = 392;
export const BACK_X = HOUSE.x + 158;
export const STONE_R = 21;
export const FRICTION = 62;        // px/s^2 on unswept ice
export const SWEPT_FRICTION = 29;  // sweeping polishes the path: stone runs farther
export const CURL_ACCEL = 17;      // sideways pull from the stone's rotation

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 1, angle: Math.random() * Math.PI, live: true, thrown: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return distanceToButton(stone) <= HOUSE.rings[0] + STONE_R * 0.4;
}

// Advance every live stone by dt. `sweepingId` is the stone being swept:
// it feels less friction and its curl is held straighter, which is how a
// sweeper bends the line back toward the broom.
export function stepStones(stones, dt, sweepingId = -1, onHit = null) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const stone of stones) {
      if (!stone.live) continue;
      const speed = stoneSpeed(stone);
      if (speed <= 0) continue;
      const swept = stone.id === sweepingId;
      // Curl grows as the stone slows, the way a real stone bends late.
      const curlScale = Math.min(1, 150 / Math.max(speed, 40));
      const curl = stone.spin * CURL_ACCEL * curlScale * (swept ? 0.4 : 1);
      stone.vx += (-stone.vy / speed) * curl * h;
      stone.vy += (stone.vx / speed) * curl * h;
      const decel = (swept ? SWEPT_FRICTION : FRICTION) * h;
      const newSpeed = Math.max(0, stoneSpeed(stone) - decel);
      if (newSpeed < 5) { stone.vx = 0; stone.vy = 0; continue; }
      const keep = newSpeed / stoneSpeed(stone);
      stone.vx *= keep; stone.vy *= keep;
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.angle += stone.spin * h * (0.6 + speed / 300);
      if (stone.y < SHEET.y + 6 || stone.y > SHEET.y + SHEET.h - 6 ||
          stone.x > BACK_X + 34 || stone.x < SHEET.x - 10) {
        stone.live = false; stone.vx = 0; stone.vy = 0; // out of play
      }
    }
    collideStones(stones, onHit);
  }
}

// Equal-mass elastic collisions with a little energy loss: a take-out
// transfers most of the thrown stone's speed to the stone it hits.
export function collideStones(stones, onHit = null) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      if (onHit) onHit(Math.min(1, rel / 260));
    }
  }
}

export function allStopped(stones) {
  return stones.every((s) => !s.live || stoneSpeed(s) === 0);
}

// Predict the thrown stone's path for the aiming dots, using the same
// friction and curl the real throw will feel (collisions ignored).
export function predictPath(angle, speed, spin) {
  const ghost = makeStone('red', HACK_X, CENTER_Y);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [];
  for (let t = 0; t < 14 && stoneSpeed(ghost) > 0 && ghost.live; t += 1 / 30) {
    stepStones([ghost], 1 / 30);
    if (Math.round(t * 30) % 3 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  return points;
}

// End scoring: only the team with the stone closest to the button scores,
// one point for each of its stones nearer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!live.length) return { team: null, points: 0, counting: [] };
  const winner = live[0].team;
  const opponentBest = live.find((s) => s.team !== winner);
  const limit = opponentBest ? distanceToButton(opponentBest) : Infinity;
  const counting = live.filter((s) => s.team === winner && distanceToButton(s) < limit);
  return { team: winner, points: counting.length, counting };
}

// Speed that (unswept) just reaches a target distance: v = sqrt(2 * a * d).
export function speedForDistance(distance) {
  return Math.sqrt(2 * FRICTION * Math.max(distance, 1));
}
