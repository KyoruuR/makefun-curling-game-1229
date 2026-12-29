// Ice physics: sliding friction, late curl from the handle, sweeping that
// carries the stone and holds its line, and granite-on-granite collisions.
import { SHEET, STONE_R, ICE, speedForPower } from './config.js';
import { liveStones } from './state.js';

export function launchStone(stone, angle, power, spin) {
  const speed = speedForPower(power);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true; stone.touched = false;
}

// One stone's slide for dt: friction opposes travel, curl bends it sideways
// (more as it slows — the classic late break), sweeping eases both.
function slideStone(game, s, dt) {
  const speed = Math.hypot(s.vx, s.vy);
  if (speed <= 0) { s.moving = false; return; }
  const swept = game.sweeping && s === game.thrownStone;
  const friction = swept ? ICE.sweptFriction : ICE.friction;
  const ux = s.vx / speed, uy = s.vy / speed;
  const curlScale = Math.min(1.8, Math.max(0.45, 260 / (speed + 120)));
  const curlAccel = s.spin * ICE.curl * curlScale * (swept ? ICE.sweptCurlShare : 1);
  // Perpendicular to travel; spin +1 breaks toward the bottom of the sheet.
  s.vx += (-friction * ux - curlAccel * uy) * dt;
  s.vy += (-friction * uy + curlAccel * ux) * dt;
  const newSpeed = Math.hypot(s.vx, s.vy);
  if (newSpeed < ICE.stopSpeed && speed < 60) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.rot += s.spin * dt * (0.6 + speed / 220);
  if (speed > 40 && (s.trail.length === 0 ||
      Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) > 14)) {
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 90) s.trail.shift();
  }
}

// Equal-mass elastic hit with a little tangential bite and spin exchange.
function collide(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = STONE_R * 2;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const closing = rvx * nx + rvy * ny;
  if (closing >= 0) return;
  const impulse = -(1 + ICE.restitution) / 2 * closing;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = b.moving = true; a.touched = b.touched = true;
  const spinSwap = (a.spin - b.spin) * 0.18;
  a.spin -= spinSwap; b.spin += spinSwap;
  events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: Math.abs(closing) });
}

// Stones that leave the sheet, cross the back line, or stop short of the
// far hog line without touching anything are removed from play.
function retireStones(game, events) {
  for (const s of liveStones(game)) {
    const outSide = s.y < SHEET.top - STONE_R || s.y > SHEET.bottom + STONE_R;
    const outBack = s.x - STONE_R > SHEET.backX;
    const hogged = !s.moving && s === game.thrownStone && !s.touched && s.x + STONE_R < SHEET.farHogX;
    if (outSide || outBack || hogged) {
      s.gone = true; s.moving = false;
      events.push({ type: 'removed', stone: s, why: hogged ? 'hog' : 'out' });
    }
  }
}

export function stepPhysics(game, dt) {
  const events = [];
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (const s of liveStones(game)) if (s.moving) slideStone(game, s, h);
    const stones = liveStones(game);
    for (let a = 0; a < stones.length; a++)
      for (let b = a + 1; b < stones.length; b++) collide(stones[a], stones[b], events);
  }
  retireStones(game, events);
  if (game.sweeping && game.thrownStone?.moving) {
    const s = game.thrownStone;
    const last = game.brushTrail[game.brushTrail.length - 1];
    if (!last || Math.hypot(s.x + 26 - last.x, s.y - last.y) > 17) {
      game.brushTrail.push({ x: s.x + 26, y: s.y, life: 1 });
      if (game.brushTrail.length > 90) game.brushTrail.shift();
    }
  }
  for (const mark of game.brushTrail) mark.life -= dt * 0.16;
  game.brushTrail = game.brushTrail.filter((m) => m.life > 0);
  return events;
}

export const allResting = (game) => liveStones(game).every((s) => !s.moving);

// The dotted line the skip reads: where this weight and handle will travel,
// stopping at the first stone it would meet. No sweeping assumed.
export function predictPath(game, angle, power, spin) {
  const ghost = { stones: [], thrownStone: null, sweeping: false, brushTrail: [] };
  const probe = {
    x: SHEET.hackX, y: SHEET.teeY, vx: 0, vy: 0, spin, rot: 0,
    moving: true, gone: false, touched: false, trail: [], team: game.turn,
  };
  launchStone(probe, angle, power, spin);
  ghost.stones = [probe]; ghost.thrownStone = probe;
  const points = [{ x: probe.x, y: probe.y }];
  let hit = null;
  for (let t = 0; t < 9 && probe.moving; t += 1 / 60) {
    slideStone(ghost, probe, 1 / 60);
    if (points.length === 0 || Math.hypot(probe.x - points[points.length - 1].x, probe.y - points[points.length - 1].y) > 26)
      points.push({ x: probe.x, y: probe.y });
    hit = liveStones(game).find((s) => Math.hypot(s.x - probe.x, s.y - probe.y) < STONE_R * 2);
    if (hit) break;
    if (probe.y < SHEET.top || probe.y > SHEET.bottom || probe.x > SHEET.backX) break;
  }
  return { points, end: { x: probe.x, y: probe.y }, hit };
}
