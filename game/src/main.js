// Hammer & House — game loop, input, turn flow and shot commentary.
// Aim with the mouse, hold to charge the weight, release to throw, then
// hold again to sweep. Ruby is you; Sapphire is the AI skip (or player two).
import { VIEW, SHEET, TEAMS, otherTeam, weightName } from './config.js';
import { createGame, startMatch, startEnd, makeStone, scoreEnd, shotStone, liveStones } from './state.js';
import { launchStone, stepPhysics, allResting } from './physics.js';
import { chooseAiShot } from './ai.js';
import { draw, buttonsFor } from './render.js';
import { setupShot } from './shots.js';
import * as sound from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const game = createGame();
game.mouse = { x: SHEET.teeX, y: SHEET.teeY };
let scale = 1, offsetX = 0, offsetY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  offsetX = (canvas.width - VIEW.w * scale) / 2;
  offsetY = (canvas.height - VIEW.h * scale) / 2;
}
addEventListener('resize', resize); resize();

const isAiTurn = () => game.mode === 'ai' && game.turn === 'sapphire';
function say(message, seconds = 3) {
  game.message = message; game.messageUntil = game.time + seconds;
  status.textContent = message;
}

function beginTurn() {
  game.screen = 'aim'; game.power = 0.5; game.aimAngle = 0; game.charging = false;
  game.sweeping = false; game.thrownStone = null;
  if (isAiTurn()) {
    game.aiPlan = chooseAiShot(game, 'sapphire');
    game.aiTimer = 1.15;
    game.aimAngle = game.aiPlan.angle; game.power = game.aiPlan.power; game.spin = game.aiPlan.spin;
    say(game.aiPlan.note, 2.6);
  } else {
    const who = game.mode === 'ai' ? 'Your stone' : `${TEAMS[game.turn].name} to throw`;
    say(`${who} — aim, hold for weight, release`, 2.6);
  }
}

function throwStone(angle, power, spin) {
  const stone = makeStone(game.turn, SHEET.hackX, SHEET.teeY);
  stone.number = game.thrown[game.turn] + 1;
  game.stones.push(stone); game.thrownStone = stone;
  game.thrown[game.turn] += 1;
  launchStone(stone, angle, power, spin);
  game.screen = 'sliding'; game.charging = false; game.restTimer = 0;
  game.power = power; game.spin = spin;
  game.shotWeight = weightName(power);
  say(`${TEAMS[game.turn].name} throws — ${game.shotWeight.toLowerCase()} weight`, 2.2);
  sound.click();
}

function spray(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.28, v = 30 + Math.random() * 130;
    game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.5, size: 2 + Math.random() * 3, color });
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'hit') {
      sound.clack(event.force);
      spray(event.x, event.y, Math.min(22, 5 + event.force / 14), '#ffffff');
      if (event.force > 210) say('Crack! Granite on granite', 1.8);
    }
    if (event.type === 'removed') {
      spray(event.stone.x, event.stone.y, 10, '#bcd9f2');
      say(event.why === 'hog'
        ? `${TEAMS[event.stone.team].name} stone hogged — removed`
        : `${TEAMS[event.stone.team].name} stone is out of play`, 2.4);
    }
  }
}

function finishEnd() {
  const result = scoreEnd(game);
  const entry = { ruby: 0, sapphire: 0 };
  if (result.team) entry[result.team] = result.points;
  game.endScores.push(entry);
  game.scores.ruby += entry.ruby; game.scores.sapphire += entry.sapphire;
  // The hammer passes to the team that did not score; a blank end keeps it.
  if (result.team) game.hammer = otherTeam(result.team);
  const matchOver = game.end >= game.endsTotal;
  game.screen = matchOver ? 'matchEnd' : 'endSummary';
  sound.chime(result.team === 'ruby' || (game.mode === 'twoPlayer' && !!result.team));
  say(result.team ? `${TEAMS[result.team].name} scores ${result.points}` : 'Blank end', 4);
}

function afterRest() {
  const shot = shotStone(game);
  if (shot) say(`${TEAMS[shot.team].name} holds shot stone`, 2.2);
  if (game.thrown.ruby >= 6 && game.thrown.sapphire >= 6) { finishEnd(); return; }
  game.turn = otherTeam(game.turn);
  beginTurn();
}

function update(dt) {
  game.time += dt;
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  if (game.screen === 'aim') {
    if (isAiTurn() && game.aiPlan) {
      game.aiTimer -= dt;
      if (game.aiTimer <= 0) {
        const plan = game.aiPlan; game.aiPlan = null;
        throwStone(plan.angle, plan.power, plan.spin);
        game.aiSweepUntil = game.time + (plan.kind === 'draw' || plan.kind === 'freeze' ? 2.4 : 0.7);
      }
    } else if (game.charging) {
      game.power += game.chargeDir * dt * 0.62;
      if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
      if (game.power <= 0.04) { game.power = 0.04; game.chargeDir = 1; }
    }
  }
  if (game.screen === 'sliding') {
    if (isAiTurn()) game.sweeping = game.time < (game.aiSweepUntil || 0);
    handleEvents(stepPhysics(game, dt));
    const speed = game.thrownStone ? Math.hypot(game.thrownStone.vx, game.thrownStone.vy) : 0;
    sound.setRumble(speed, game.sweeping);
    if (allResting(game)) {
      game.restTimer += dt;
      if (game.restTimer > 0.85) { game.sweeping = false; sound.setRumble(0, false); afterRest(); }
    } else game.restTimer = 0;
  } else sound.setRumble(0, false);
}

// ---- input ---------------------------------------------------------------
function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}
const buttonAt = (p) => buttonsFor(game).find((b) =>
  p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);

function pressButton(id) {
  sound.click();
  if (id === 'playAi') { game.mode = 'ai'; startMatch(game); beginTurn(); }
  if (id === 'play2p') { game.mode = 'twoPlayer'; startMatch(game); beginTurn(); }
  if (id === 'mode') {
    game.mode = game.mode === 'ai' ? 'twoPlayer' : 'ai';
    say(game.mode === 'ai' ? 'You are Ruby, Sapphire is the AI' : 'Two players, one sheet');
    if (game.screen === 'aim') beginTurn(); // re-arm whoever throws next
  }
  if (id === 'ends') { game.endsTotal = game.endsTotal === 2 ? 4 : game.endsTotal === 4 ? 6 : 2; say(`Match length: ${game.endsTotal} ends`); }
  if (id === 'sound') { game.muted = !game.muted; sound.setMuted(game.muted); }
  if (id === 'restart') { startMatch(game); beginTurn(); }
  if (id === 'nextEnd') { game.end += 1; startEnd(game); beginTurn(); }
  if (id === 'again') { startMatch(game); beginTurn(); }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event); game.mouse = p;
  game.hoverButton = buttonAt(p)?.id || null;
  if (game.screen === 'aim' && !isAiTurn() && p.x > SHEET.hackX + 60) {
    const angle = Math.atan2(p.y - SHEET.teeY, p.x - SHEET.hackX);
    game.aimAngle = Math.max(-0.24, Math.min(0.24, angle));
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  const button = buttonAt(p);
  if (button) { pressButton(button.id); return; }
  if (game.screen === 'aim' && !isAiTurn()) { game.charging = true; game.chargeDir = 1; game.power = 0.04; }
  if (game.screen === 'sliding' && !isAiTurn()) game.sweeping = true;
});
addEventListener('pointerup', () => {
  if (game.screen === 'aim' && game.charging && !isAiTurn())
    throwStone(game.aimAngle, game.power, game.spin);
  game.charging = false;
  if (!isAiTurn()) game.sweeping = false;
});
addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'q') game.spin = -1;
  if (key === 'e') game.spin = 1;
  if (key === 'm') pressButton('sound');
  if (key === 'r' && game.screen !== 'title') pressButton('restart');
  if (game.screen === 'title' && (key === 'enter' || key === ' ')) pressButton('playAi');
  if ((game.screen === 'endSummary' || game.screen === 'matchEnd') && key === 'enter')
    pressButton(game.screen === 'endSummary' ? 'nextEnd' : 'again');
  if (game.screen === 'aim' && !isAiTurn()) {
    if (key === 'arrowleft' || key === 'a') game.aimAngle = Math.max(-0.24, game.aimAngle - 0.006);
    if (key === 'arrowright' || key === 'd') game.aimAngle = Math.min(0.24, game.aimAngle + 0.006);
    if (key === 'arrowup' || key === 'w') game.power = Math.min(1, game.power + 0.02);
    if (key === 'arrowdown' || key === 's') game.power = Math.max(0.04, game.power - 0.02);
    if (key === 'enter') throwStone(game.aimAngle, game.power, game.spin);
    if (key === ' ' && !game.charging) { game.charging = true; game.chargeDir = 1; game.power = 0.04; }
  }
  if (game.screen === 'sliding' && !isAiTurn() && (key === ' ' || key === 's')) game.sweeping = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
});
addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    if (game.screen === 'aim' && game.charging && !isAiTurn())
      throwStone(game.aimAngle, game.power, game.spin);
    game.charging = false;
    if (!isAiTurn()) game.sweeping = false;
  }
  if (event.key.toLowerCase() === 's' && !isAiTurn()) game.sweeping = false;
});

// Title backdrop: a dressed house so the sheet is alive before the match.
function dressTitle() {
  const demo = [['ruby', -30, -24], ['sapphire', 40, 30], ['ruby', -95, 70], ['sapphire', 95, -70], ['ruby', 120, 95]];
  demo.forEach(([team, dx, dy], i) => {
    const stone = makeStone(team, SHEET.teeX + dx, SHEET.teeY + dy);
    stone.number = i + 1; game.stones.push(stone);
  });
}
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) setupShot(game, shotName); else dressTitle();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!game.frozen) update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1626'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { game, liveStones };
