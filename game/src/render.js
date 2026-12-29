// Drawing Aurora Curling from above: pebbled ice, the house rings, granite
// stones with red and gold handles, the sweeping brush and its trail, and a
// scoreboard that always shows the end, the hammer and the score.

import { VIEW, SHEET, CENTER_Y, HOUSE, HACK_X, HOG_X, BACK_X, STONE_R, predictPath, inHouse } from './physics.js';

export const TEAM_STYLE = {
  red: { name: 'RED', main: '#d7263d', dark: '#8f1224', light: '#ff7a8a' },
  gold: { name: 'GOLD', main: '#f2b705', dark: '#9a7200', light: '#ffd94d' },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

// Deterministic pebble texture so the ice looks the same every frame.
const pebbles = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    pebbles.push({ x: SHEET.x + rand() * SHEET.w, y: SHEET.y + rand() * SHEET.h, r: 0.8 + rand() * 1.8, a: 0.05 + rand() * 0.13 });
  }
}

export function drawArena(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#0d2138'); bg.addColorStop(0.5, '#102a47'); bg.addColorStop(1, '#081728');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Aurora ribbons over the rink, the game's namesake.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 32) {
      const y = 18 + band * 13 + Math.sin(x / 210 + band * 1.7) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,170,0.30)', 'rgba(80,180,255,0.22)', 'rgba(170,110,255,0.16)'][band];
    ctx.lineWidth = 7 - band * 1.6;
    ctx.stroke();
  }
}

export function drawSheet(ctx) {
  ctx.save();
  roundRect(ctx, SHEET.x - 8, SHEET.y - 8, SHEET.w + 16, SHEET.h + 16, 22);
  ctx.fillStyle = '#5b7d99';
  ctx.fill();
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16);
  const ice = ctx.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.55, '#cfe7f8'); ice.addColorStop(1, '#e6f3fd');
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.clip();
  for (const p of pebbles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${p.a + 0.12})`; ctx.fill();
  }
  // Guard zone tint between hog line and house.
  ctx.fillStyle = 'rgba(90,160,220,0.10)';
  ctx.fillRect(HOG_X, SHEET.y, HOUSE.x - HOUSE.rings[0] - HOG_X, SHEET.h);
  // Lines: centre, hog, tee, back, and the hack footholds.
  ctx.strokeStyle = 'rgba(40,90,140,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x, CENTER_Y); ctx.lineTo(SHEET.x + SHEET.w, CENTER_Y); ctx.stroke();
  ctx.strokeStyle = '#c92a3a'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(HOG_X, SHEET.y); ctx.lineTo(HOG_X, SHEET.y + SHEET.h); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,90,140,0.7)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(BACK_X, SHEET.y); ctx.lineTo(BACK_X, SHEET.y + SHEET.h); ctx.stroke();
  ctx.fillStyle = '#274b63';
  roundRect(ctx, HACK_X - 34, CENTER_Y - 30, 12, 24, 4); ctx.fill();
  roundRect(ctx, HACK_X - 34, CENTER_Y + 8, 12, 24, 4); ctx.fill();
  text(ctx, 'HOG LINE', HOG_X, SHEET.y + 20, 15, 'rgba(160,30,45,0.85)', 'center');
  text(ctx, 'HACK', HACK_X - 6, CENTER_Y + 62, 15, 'rgba(39,75,99,0.8)', 'center');
  ctx.strokeStyle = 'rgba(40,90,140,0.28)'; ctx.lineWidth = 2.5;
  for (const dy of [-HOUSE.rings[0], HOUSE.rings[0]]) {
    ctx.beginPath(); ctx.moveTo(SHEET.x, CENTER_Y + dy); ctx.lineTo(SHEET.x + SHEET.w, CENTER_Y + dy); ctx.stroke();
  }
  text(ctx, 'GUARD ZONE', (HOG_X + HOUSE.x - HOUSE.rings[0]) / 2, SHEET.y + 20, 15, 'rgba(39,75,99,0.75)', 'center');
  drawHouse(ctx);
  ctx.restore();
}

export function drawHouse(ctx) {
  const rings = [
    [HOUSE.rings[0], '#2b6cb0'], [HOUSE.rings[1], '#f4f9fd'],
    [HOUSE.rings[2], '#d7263d'], [HOUSE.rings[3], '#f4f9fd'],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#12314d'; ctx.fill();
  text(ctx, 'THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.rings[0] - 18, 16, 'rgba(39,75,99,0.85)', 'center');
}

export function drawStone(ctx, stone, highlighted = false) {
  const style = TEAM_STYLE[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Soft shadow, then the polished granite body.
  ctx.beginPath(); ctx.ellipse(4, 7, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,45,70,0.35)'; ctx.fill();
  const body = ctx.createRadialGradient(-7, -8, 4, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#9fb2c1'); body.addColorStop(0.65, '#64798c'); body.addColorStop(1, '#3d5064');
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = highlighted ? '#ffffff' : 'rgba(10,30,50,0.55)';
  ctx.lineWidth = highlighted ? 3.5 : 2; ctx.stroke();
  // Team-coloured top and the handle the skip turns for curl.
  ctx.beginPath(); ctx.arc(0, 0, STONE_R * 0.66, 0, Math.PI * 2);
  ctx.fillStyle = style.main; ctx.fill();
  ctx.strokeStyle = style.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.rotate(stone.angle);
  roundRect(ctx, -13, -4.5, 26, 9, 4.5);
  ctx.fillStyle = style.dark; ctx.fill();
  roundRect(ctx, -13, -4.5, 26, 4, 2);
  ctx.fillStyle = style.light; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#eef5fb'; ctx.fill();
  ctx.restore();
}

// The swept path stays visible as a polished trail with brush streaks.
export function drawBrushTrail(ctx, trail, now) {
  for (const mark of trail) {
    const age = Math.min(1, (now - mark.born) / 9000);
    const alpha = 0.34 * (1 - age) + 0.10;
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    roundRect(ctx, -15, -11, 30, 22, 8); ctx.fill();
    ctx.strokeStyle = `rgba(120,180,225,${alpha + 0.18})`;
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(-12, i * 6); ctx.lineTo(12, i * 6); ctx.stroke();
    }
    ctx.restore();
  }
}

// The broom itself, scrubbing side to side just ahead of the stone.
export function drawBrush(ctx, stone, now) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const scrub = Math.sin(now / 55) * 17;
  const bx = stone.x + ux * (STONE_R + 22) - uy * scrub;
  const by = stone.y + uy * (STONE_R + 22) + ux * scrub;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(74, -58); ctx.stroke();
  roundRect(ctx, -17, -15, 34, 30, 6);
  ctx.fillStyle = '#ffb703'; ctx.fill();
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,55,0,0.75)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(-14, i * 6); ctx.lineTo(14, i * 6); ctx.stroke();
  }
  ctx.restore();
  return { x: bx, y: by, angle: Math.atan2(uy, ux) };
}

export function drawAimGuide(ctx, state) {
  const speed = 180 + (state.charging || state.shotMode ? state.power : 62) / 100 * 340;
  const points = predictPath(state.aimAngle, speed, state.curlDir);
  points.forEach((p, i) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3.2, 6.5 - i * 0.16), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(215,38,61,${0.85 - i * 0.045})`; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  // Broom target where the skip calls the line.
  const tx = HACK_X + Math.cos(state.aimAngle) * 760;
  const ty = CENTER_Y + Math.sin(state.aimAngle) * 760;
  ctx.strokeStyle = '#12314d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(tx, ty, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - 19, ty); ctx.lineTo(tx + 19, ty);
  ctx.moveTo(tx, ty - 19); ctx.lineTo(tx, ty + 19); ctx.stroke();
}

function drawHammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#a9743a';
  roundRect(ctx, -3, -2, 6, 24, 3); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, -13, -13, 26, 12, 3); ctx.fill();
  ctx.restore();
}

function drawStoneDots(ctx, x, y, left, team) {
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(x + i * 19, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? TEAM_STYLE[team].main : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
}

// The scoreboard is always on screen: end, both scores, who holds the
// hammer (last stone), and how many stones each team has left this end.
export function drawScoreboard(ctx, state) {
  roundRect(ctx, 36, 34, VIEW.w - 72, 58, 14);
  ctx.fillStyle = 'rgba(7,24,42,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'AURORA CURLING', 58, 63, 25, '#eaf6ff');
  const mid = VIEW.w / 2;
  text(ctx, `END ${state.end}/${state.endsTotal}`, mid - 265, 63, 24, '#9fd8ff', 'center');
  text(ctx, `RED ${state.scores.red}`, mid - 118, 63, 27, TEAM_STYLE.red.light, 'center');
  text(ctx, '—', mid - 38, 63, 24, '#cfe7f8', 'center');
  text(ctx, `${state.scores.gold} GOLD`, mid + 52, 63, 27, TEAM_STYLE.gold.light, 'center');
  const hammerStyle = TEAM_STYLE[state.hammer];
  drawHammerIcon(ctx, mid + 168, 58, hammerStyle.main);
  text(ctx, `HAMMER: ${hammerStyle.name}`, mid + 188, 63, 21, hammerStyle.light);
  drawStoneDots(ctx, VIEW.w - 252, 52, state.stonesLeft.red, 'red');
  drawStoneDots(ctx, VIEW.w - 252, 76, state.stonesLeft.gold, 'gold');
}

export function drawBottomBar(ctx, state) {
  roundRect(ctx, 36, VIEW.h - 52, VIEW.w - 72, 42, 12);
  ctx.fillStyle = 'rgba(7,24,42,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, state.message, 56, VIEW.h - 31, 19, '#eaf6ff');
  if (state.phase === 'aim' || state.phase === 'charge') {
    // Power meter with draw / take-out weight zones marked.
    const x = VIEW.w - 470, y = VIEW.h - 43, w = 300;
    roundRect(ctx, x, y, w, 18, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#37d99a'); grad.addColorStop(0.62, '#ffd94d'); grad.addColorStop(1, '#ff5964');
    roundRect(ctx, x, y, Math.max(18, w * state.power / 100), 18, 9);
    ctx.fillStyle = grad; ctx.fill();
    text(ctx, 'DRAW', x + w * 0.42, y + 9, 12, '#12314d', 'center');
    text(ctx, 'TAKE-OUT', x + w * 0.85, y + 9, 12, '#12314d', 'center');
    text(ctx, `POWER ${Math.round(state.power)}%`, x - 14, y + 9, 16, '#eaf6ff', 'right');
    const curlLabel = state.curlDir > 0 ? 'CURL ↷ (D)' : 'CURL ↶ (A)';
    text(ctx, curlLabel, VIEW.w - 56, VIEW.h - 31, 17, '#9fd8ff', 'right');
  } else if (state.sweeping) {
    text(ctx, 'SWEEPING!', VIEW.w - 56, VIEW.h - 31, 22, '#ffd94d', 'right');
  } else {
    text(ctx, 'R restart · M mute · H help', VIEW.w - 56, VIEW.h - 31, 15, '#9fc3dd', 'right', 600);
  }
}

export function drawBanner(ctx, title, subtitle, accent = '#ffd94d') {
  const w = 640, h = 132, x = (VIEW.w - w) / 2, y = 150;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(7,24,42,0.90)'; ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, title, VIEW.w / 2, y + 46, 38, '#ffffff', 'center');
  text(ctx, subtitle, VIEW.w / 2, y + 94, 20, '#cfe7f8', 'center', 600);
}

// Per-end score table, shown at the end of the match (and in one screenshot).
export function drawScoreTable(ctx, state) {
  const w = 520, h = 236, x = (VIEW.w - w) / 2 - 120, y = 196;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(7,24,42,0.93)'; ctx.fill();
  ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'SCOREBOARD', x + w / 2, y + 34, 28, '#ffffff', 'center');
  const colX = [x + 92, x + 190, x + 262, x + 334, x + 406, x + 478];
  text(ctx, 'TEAM', colX[0], y + 76, 17, '#9fc3dd', 'center');
  for (let e = 0; e < state.endsTotal; e++) {
    text(ctx, `E${e + 1}`, colX[e + 1], y + 76, 17, '#9fc3dd', 'center');
  }
  text(ctx, 'TOTAL', colX[5], y + 76, 17, '#ffd94d', 'center');
  ['red', 'gold'].forEach((team, row) => {
    const ry = y + 118 + row * 46;
    text(ctx, TEAM_STYLE[team].name, colX[0], ry, 21, TEAM_STYLE[team].light, 'center');
    for (let e = 0; e < state.endsTotal; e++) {
      const entry = state.endScores[e];
      const value = entry ? String(entry[team]) : '·';
      text(ctx, value, colX[e + 1], ry, 21, '#eaf6ff', 'center');
    }
    text(ctx, String(state.scores[team]), colX[5], ry, 24, '#ffd94d', 'center');
    if (state.hammer === team) drawHammerIcon(ctx, colX[0] - 52, ry - 4, TEAM_STYLE[team].main);
  });
  text(ctx, state.bannerSub || 'Click or press R for a new match', x + w / 2, y + h - 26, 17, '#cfe7f8', 'center', 600);
}

export function drawHelp(ctx) {
  const w = 700, h = 300, x = (VIEW.w - w) / 2, y = 180;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(7,24,42,0.94)'; ctx.fill();
  ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'HOW TO PLAY', VIEW.w / 2, y + 36, 28, '#ffffff', 'center');
  const lines = [
    'Mouse aims the line · hold mouse or Space to charge power',
    'Release to throw · A / D choose curl direction (↶ ↷)',
    'While your stone slides, hold Space or mouse to SWEEP:',
    'sweeping makes it run farther and hold a straighter line',
    'Closest stone to the button scores; only one team scores per end',
    'The hammer team throws last — win the end, lose the hammer',
    'Draw into the house, guard it, or take out GOLD stones',
    '4 ends · 6 stones each per end · R restart · M mute',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, y + 82 + i * 27, 18, '#eaf6ff', 'center', 600));
}

// One full frame. `state` is the game state owned by main.js.
export function drawGame(ctx, state, now) {
  drawArena(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail, now);
  if (state.phase === 'aim' || state.phase === 'charge') drawAimGuide(ctx, state);
  for (const stone of state.stones) {
    if (stone.live) drawStone(ctx, stone, state.countingIds.has(stone.id));
  }
  if (state.aimStone) drawStone(ctx, state.aimStone, true);
  if (state.sweeping && state.activeStone) drawBrush(ctx, state.activeStone, now);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  if (state.showHelp) drawHelp(ctx);
  else if (state.phase === 'scoreTable') drawScoreTable(ctx, state);
  else if (state.banner) drawBanner(ctx, state.banner, state.bannerSub || '', state.bannerAccent);
}
