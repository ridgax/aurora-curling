// Screenshot scenes (?shot=aim|sweep|house|score): real game states posed
// mid-match so the cover images show the sheet, the house, both teams'
// stones, a brush trail, and the end / hammer / score scoreboard at once.
// They are drawn by the same renderer as live play; nothing is composited.

import { makeStone, HOUSE, CENTER_Y } from './physics.js';

function placed(team, dx, dy, angle) {
  const stone = makeStone(team, HOUSE.x + dx, HOUSE.y + dy);
  stone.angle = angle;
  stone.thrown = true;
  return stone;
}

// A polished sweep path arcing into the house, left by the last stone.
function sweepTrailIntoHouse(now) {
  const trail = [];
  for (let i = 0; i <= 17; i++) {
    const t = i / 17;
    trail.push({
      x: 470 + t * 520,
      y: CENTER_Y + 92 - Math.sin(t * Math.PI * 0.72) * 118 + t * 26,
      angle: -0.16 + t * 0.1,
      born: now - (1 - t) * 2600,
    });
  }
  return trail;
}

function houseStones() {
  return [
    placed('red', -18, 26, 0.7),     // shot stone, near the button
    placed('gold', 44, -38, 2.1),
    placed('red', 78, 52, 1.4),
    placed('gold', -86, -64, 0.2),
    placed('gold', -196, 58, 2.8),   // guard in front of the house
    placed('red', -238, -44, 1.0),   // guard
  ];
}

export function applyShotScene(state, shot, now) {
  state.shotMode = shot;
  state.scores = { red: 3, gold: 2 };
  state.endScores = [{ red: 2, gold: 0 }, { red: 1, gold: 2 }];
  state.trail = sweepTrailIntoHouse(now);
  state.stones = houseStones();
  state.stonesLeft = { red: 3, gold: 3 };

  if (shot === 'aim') {
    state.end = 3;
    state.hammer = 'red';
    state.phase = 'charge';
    state.power = 64;
    state.aimAngle = -0.045;
    state.curlDir = 1;
    state.aimStone = makeStone('red', 150, CENTER_Y);
    state.message = 'Your throw — hold to charge, release to draw';
  } else if (shot === 'sweep') {
    state.end = 3;
    state.hammer = 'red';
    state.phase = 'slide';
    const runner = makeStone('red', 618, CENTER_Y + 64);
    runner.vx = 215; runner.vy = -26; runner.angle = 0.9; runner.thrown = true;
    state.stones.push(runner);
    state.activeStone = runner;
    state.sweeping = true;
    // Dense fresh brush marks right behind the broom.
    for (let i = 0; i < 14; i++) {
      state.trail.push({
        x: runner.x - 30 - i * 26, y: runner.y + 8 + i * 3.4,
        angle: -0.12, born: now - i * 130,
      });
    }
    state.message = 'SWEEP! Hold SPACE / mouse — sweeping carries it farther, straighter';
  } else if (shot === 'house') {
    state.end = 3;
    state.hammer = 'gold';
    state.phase = 'endBanner';
    state.stones.push(
      placed('red', 12, -64, 2.4), placed('gold', 104, 8, 0.5),
      placed('red', -52, 96, 1.9), placed('gold', -128, 18, 2.9),
      placed('red', 58, 108, 0.1), placed('gold', -24, -112, 1.2),
    );
    state.stonesLeft = { red: 0, gold: 0 };
    state.scores = { red: 5, gold: 2 };
    state.endScores.push({ red: 2, gold: 0 });
    state.countingIds = new Set([state.stones[0].id, state.stones[6].id]);
    state.banner = 'END 3 — RED SCORES 2';
    state.bannerSub = 'Closest to the button wins the end · GOLD takes the hammer';
    state.message = 'End over — click to start End 4, GOLD throws last with the hammer';
  } else if (shot === 'score') {
    state.end = 4;
    state.hammer = 'gold';
    state.phase = 'scoreTable';
    state.scores = { red: 6, gold: 4 };
    state.endScores = [
      { red: 2, gold: 0 }, { red: 1, gold: 2 },
      { red: 2, gold: 0 }, { red: 1, gold: 2 },
    ];
    state.stonesLeft = { red: 0, gold: 0 };
    state.bannerSub = 'RED wins the match 6–4 · click or press R to play again';
    state.message = 'Match over — RED 6, GOLD 4 · the hammer decided the last end';
  }
  return state;
}
