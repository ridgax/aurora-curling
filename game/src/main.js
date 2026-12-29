// Aurora Curling: you are RED against the GOLD skip over 4 ends.
// Aim with the mouse, hold to charge the weight, release to throw, then
// sweep your stone home. The hammer team throws last each end; winning an
// end hands the hammer over, so last-stone advantage keeps changing hands.

import {
  VIEW, CENTER_Y, HOUSE, HACK_X, HOG_X, makeStone, stepStones, allStopped,
  stoneSpeed, scoreEnd, speedForDistance, distanceToButton, inHouse,
} from './physics.js';
import { drawGame, drawBrush } from './render.js';
import { applyShotScene } from './shots.js';
import {
  unlockAudio, playStoneClick, playRelease, updateSlideSound,
  stopSlideSound, playEndChime, setMuted, isMuted,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const STONES_PER_END = 6;
const ENDS_TOTAL = 4;
const PLAYER = 'red';
const RIVAL = 'gold';

function freshState() {
  return {
    phase: 'aim', // aim | charge | slide | aiWait | endBanner | scoreTable
    end: 1, endsTotal: ENDS_TOTAL,
    scores: { red: 0, gold: 0 }, endScores: [],
    hammer: PLAYER, turn: RIVAL,
    stones: [], aimStone: null, activeStone: null,
    stonesLeft: { red: STONES_PER_END, gold: STONES_PER_END },
    thrown: { red: 0, gold: 0 },
    aimAngle: 0, power: 0, powerDir: 1, charging: false, curlDir: 1,
    sweeping: false, sweepHeld: false, trail: [],
    message: '', banner: '', bannerSub: '', bannerAccent: '#ffd94d',
    countingIds: new Set(), showHelp: false, shotMode: null,
    aiTimer: 0, bannerTimer: 0, lastTrailAt: 0,
  };
}

let state = freshState();

function announce(message) {
  state.message = message;
  if (statusEl) statusEl.textContent = message;
}

// Throw order for an end: the team without the hammer leads off, then the
// teams alternate, so the hammer team always throws the very last stone.
function nextThrower() {
  const leader = state.hammer === PLAYER ? RIVAL : PLAYER;
  const total = state.thrown.red + state.thrown.gold;
  if (total >= STONES_PER_END * 2) return null;
  return total % 2 === 0 ? leader : (leader === PLAYER ? RIVAL : PLAYER);
}

function beginTurn() {
  const thrower = nextThrower();
  if (!thrower) { finishEnd(); return; }
  state.turn = thrower;
  state.activeStone = null;
  state.sweeping = false;
  if (thrower === PLAYER) {
    state.phase = 'aim';
    state.power = 0;
    state.aimStone = makeStone(PLAYER, HACK_X, CENTER_Y);
    announce(state.thrown.red === STONES_PER_END - 1 && state.hammer === PLAYER
      ? 'Last stone with the hammer — make it count!'
      : 'Your throw — mouse aims, A/D curl, hold for power');
  } else {
    state.phase = 'aiWait';
    state.aiTimer = 0.9;
    state.aimStone = makeStone(RIVAL, HACK_X, CENTER_Y);
    announce('GOLD skip is reading the house…');
  }
}

function throwStone(team, angle, speed, spin) {
  const stone = makeStone(team, HACK_X, CENTER_Y);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.thrown = true;
  state.stones.push(stone);
  state.thrown[team]++;
  state.stonesLeft[team] = STONES_PER_END - state.thrown[team];
  state.aimStone = null;
  state.activeStone = stone;
  state.phase = 'slide';
  playRelease();
  announce(team === PLAYER
    ? 'Away it goes — hold SPACE or mouse to sweep it home!'
    : 'GOLD throws — watch the curl…');
}

// The GOLD skip: take out your shot stone when it sits in the house,
// otherwise draw toward the button behind any guard. Human-like misses
// come from small angle and weight errors.
function planAiThrow() {
  const playerStones = state.stones
    .filter((s) => s.live && s.team === PLAYER && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const goldBest = state.stones
    .filter((s) => s.live && s.team === RIVAL && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  let targetX = HOUSE.x, targetY = HOUSE.y, weight = 1.0, intent = 'draw';
  const lastStone = state.thrown.gold === STONES_PER_END - 1;
  if (playerStones.length && (!goldBest || distanceToButton(playerStones[0]) < distanceToButton(goldBest))) {
    if (Math.random() < (lastStone ? 0.85 : 0.6)) {
      targetX = playerStones[0].x; targetY = playerStones[0].y;
      weight = 1.22; intent = 'take-out';
    }
  } else if (goldBest && Math.random() < 0.55) {
    // Already counting: put a guard in front of the house.
    targetX = HOUSE.x - 235; targetY = CENTER_Y + (Math.random() * 90 - 45);
    weight = 1.0; intent = 'guard';
  }
  if (intent === 'draw') {
    targetX += Math.random() * 36 - 18;
    targetY += Math.random() * 56 - 28;
  }
  const dx = targetX - HACK_X, dy = targetY - CENTER_Y;
  const spin = dy > 8 ? -1 : 1; // curl back toward the centre line
  // Aim wide of the target: the stone curls back across the line late.
  const angle = Math.atan2(dy, dx) + (Math.random() * 0.02 - 0.01) - spin * 0.085;
  const speed = speedForDistance(Math.hypot(dx, dy)) * weight * (0.97 + Math.random() * 0.06);
  return { angle, speed, spin, intent };
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const entry = { red: 0, gold: 0 };
  if (result.team) {
    entry[result.team] = result.points;
    state.scores[result.team] += result.points;
    // Winning the end hands the hammer to the other team.
    state.hammer = result.team === PLAYER ? RIVAL : PLAYER;
  }
  state.endScores.push(entry);
  state.countingIds = new Set(result.counting.map((s) => s.id));
  playEndChime(Boolean(result.team));
  if (state.end >= ENDS_TOTAL) {
    state.phase = 'scoreTable';
    const winner = state.scores.red === state.scores.gold ? null
      : (state.scores.red > state.scores.gold ? 'RED' : 'GOLD');
    state.bannerSub = winner
      ? `${winner} wins the match ${state.scores.red}–${state.scores.gold} · click or press R to play again`
      : `A tied match ${state.scores.red}–${state.scores.gold} · click or press R to play again`;
    announce(state.bannerSub);
    return;
  }
  state.phase = 'endBanner';
  state.bannerTimer = 4.2;
  state.banner = result.team
    ? `END ${state.end} — ${result.team.toUpperCase()} SCORES ${result.points}`
    : `END ${state.end} — BLANK END`;
  state.bannerSub = result.team
    ? `Closest to the button counts · ${state.hammer.toUpperCase()} takes the hammer`
    : `Nobody in the house · ${state.hammer.toUpperCase()} keeps the hammer`;
  state.bannerAccent = result.team === PLAYER ? '#ff7a8a' : '#ffd94d';
  announce(`${state.banner}. Click to start End ${state.end + 1}.`);
}

function startNextEnd() {
  state.end++;
  state.stones = [];
  state.trail = [];
  state.thrown = { red: 0, gold: 0 };
  state.stonesLeft = { red: STONES_PER_END, gold: STONES_PER_END };
  state.countingIds = new Set();
  state.banner = '';
  beginTurn();
}

function restartMatch() {
  const shotMode = state.shotMode;
  state = freshState();
  state.shotMode = shotMode;
  beginTurn();
}

// A stone that stops short of the hog line never entered play: remove it.
function clearDeadStones() {
  for (const stone of state.stones) {
    if (stone.live && stoneSpeed(stone) === 0 && stone.x < HOG_X && stone.thrown) {
      stone.live = false;
    }
  }
}

function update(dt, now) {
  if (state.shotMode) return; // posed screenshot scenes stay put
  if (state.phase === 'charge') {
    state.power += state.powerDir * dt * 62;
    if (state.power >= 100) { state.power = 100; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
  }
  if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const plan = planAiThrow();
      throwStone(RIVAL, plan.angle, plan.speed, plan.spin);
      announce(plan.intent === 'take-out'
        ? 'GOLD goes for the take-out!'
        : plan.intent === 'guard' ? 'GOLD puts up a guard…' : 'GOLD draws toward the button…');
    }
  }
  if (state.phase === 'slide') {
    const active = state.activeStone;
    const aiSweeps = active && active.team === RIVAL &&
      stoneSpeed(active) > 60 && stoneSpeed(active) < 190;
    state.sweeping = Boolean(active && stoneSpeed(active) > 8 &&
      ((active.team === PLAYER && state.sweepHeld) || aiSweeps));
    stepStones(state.stones, dt, state.sweeping ? active.id : -1, playStoneClick);
    if (state.sweeping && now - state.lastTrailAt > 90) {
      state.lastTrailAt = now;
      const brush = drawBrush(ctx, active, now); // position only; redrawn in frame
      state.trail.push({ x: brush.x, y: brush.y, angle: brush.angle, born: now });
      if (state.trail.length > 90) state.trail.splice(0, state.trail.length - 90);
    }
    updateSlideSound(active ? stoneSpeed(active) : 0, state.sweeping);
    if (allStopped(state.stones)) {
      stopSlideSound();
      state.sweeping = false;
      clearDeadStones();
      state.activeStone = null;
      beginTurn();
    }
  }
  if (state.phase === 'endBanner') {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) startNextEnd();
  }
  state.trail = state.trail.filter((mark) => now - mark.born < 12000);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.w,
    y: (event.clientY - rect.top) / rect.height * VIEW.h,
  };
}

function startCharge() {
  if (state.phase !== 'aim') return;
  state.phase = 'charge';
  state.charging = true;
  state.power = 0;
  state.powerDir = 1;
}

function releaseThrow() {
  if (state.phase !== 'charge') return;
  state.charging = false;
  const speed = 180 + state.power / 100 * 340;
  throwStone(PLAYER, state.aimAngle, speed, state.curlDir);
}

canvas.addEventListener('pointermove', (event) => {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const p = canvasPoint(event);
  const angle = Math.atan2(p.y - CENTER_Y, Math.max(p.x - HACK_X, 60));
  state.aimAngle = Math.max(-0.34, Math.min(0.34, angle));
});

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  if (state.shotMode) return;
  if (state.phase === 'endBanner') { startNextEnd(); return; }
  if (state.phase === 'scoreTable') { restartMatch(); return; }
  if (state.phase === 'slide') { state.sweepHeld = true; return; }
  canvas.setPointerCapture(event.pointerId);
  startCharge();
});

canvas.addEventListener('pointerup', () => {
  state.sweepHeld = false;
  releaseThrow();
});

window.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') state.curlDir = -1;
  if (key === 'd' || key === 'arrowright') state.curlDir = 1;
  if (key === 'arrowup') state.aimAngle = Math.max(-0.34, state.aimAngle - 0.012);
  if (key === 'arrowdown') state.aimAngle = Math.min(0.34, state.aimAngle + 0.012);
  if (key === 'r') restartMatch();
  if (key === 'm') { setMuted(!isMuted()); announce(isMuted() ? 'Sound off (M)' : 'Sound on (M)'); }
  if (key === 'h') state.showHelp = !state.showHelp;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) {
      if (state.phase === 'slide') state.sweepHeld = true;
      else if (state.phase === 'endBanner') startNextEnd();
      else if (state.phase === 'scoreTable') restartMatch();
      else startCharge();
    }
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') {
    state.sweepHeld = false;
    releaseThrow();
  }
});

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.h * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && ['aim', 'sweep', 'house', 'score'].includes(shot)) {
  applyShotScene(state, shot, performance.now());
  announce(state.message);
} else {
  beginTurn();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt, now);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
