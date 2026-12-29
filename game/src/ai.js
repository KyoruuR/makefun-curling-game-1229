// The Sapphire skip: reads the house, weighs draws against takeouts and
// guards by simulating each candidate on a copy of the ice, then calls the
// shot it likes best — with a human-sized wobble in the delivery.
import { SHEET, STONE_R, otherTeam } from './config.js';
import { makeStone, liveStones, distToButton, inHouse } from './state.js';
import { launchStone, stepPhysics, allResting } from './physics.js';

function cloneIce(game, team) {
  const copy = { stones: [], thrownStone: null, sweeping: false, brushTrail: [], turn: team };
  for (const s of liveStones(game)) {
    const c = makeStone(s.team, s.x, s.y);
    c.id = s.id; copy.stones.push(c);
  }
  return copy;
}

// Position value for `team`: counting stones are gold, shot stone is king,
// guards in front of the house are worth a little, hogged stones nothing.
export function evaluatePosition(stones, team) {
  const live = stones.filter((s) => !s.gone);
  const inPlay = live.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  let value = 0;
  if (inPlay.length) {
    const winner = inPlay[0].team;
    const bestOther = inPlay.find((s) => s.team !== winner);
    const limit = bestOther ? distToButton(bestOther) : Infinity;
    const counting = inPlay.filter((s) => s.team === winner && distToButton(s) < limit).length;
    value += (winner === team ? 1 : -1) * (2.2 + counting * 1.5);
    value += (winner === team ? 1 : -1) * Math.max(0, 1 - distToButton(inPlay[0]) / SHEET.houseR);
  }
  for (const s of live) {
    const sign = s.team === team ? 1 : -1;
    const d = distToButton(s);
    if (inHouse(s)) value += sign * Math.max(0, 0.55 - d / (SHEET.houseR * 2.4));
    else if (s.x > SHEET.farHogX && s.x < SHEET.teeX - 60 && Math.abs(s.y - SHEET.teeY) < 90)
      value += sign * 0.22; // a guard the other skip must reckon with
  }
  return value;
}

function simulateShot(game, team, angle, power, spin) {
  const copy = cloneIce(game, team);
  const stone = makeStone(team, SHEET.hackX, SHEET.teeY);
  copy.stones.push(stone); copy.thrownStone = stone;
  launchStone(stone, angle, power, spin);
  for (let t = 0; t < 10 && !allResting(copy); t += 1 / 60) stepPhysics(copy, 1 / 60);
  return evaluatePosition(copy.stones, team);
}

// Candidate calls: draw to the button, draw behind cover, guard the front,
// and a takeout line at every opposing stone that matters.
function candidateShots(game, team) {
  const foe = otherTeam(team);
  const calls = [];
  const aimAt = (x, y) => Math.atan2(y - SHEET.teeY, x - SHEET.hackX);
  for (const spin of [1, -1]) {
    calls.push({ kind: 'draw', angle: aimAt(SHEET.teeX, SHEET.teeY - spin * 46), power: 0.34, spin });
    calls.push({ kind: 'draw', angle: aimAt(SHEET.teeX + 40, SHEET.teeY - spin * 70), power: 0.37, spin });
    calls.push({ kind: 'guard', angle: aimAt(SHEET.farHogX + 90, SHEET.teeY - spin * 40), power: 0.24, spin });
    calls.push({ kind: 'freeze', angle: aimAt(SHEET.teeX - 30, SHEET.teeY - spin * 30), power: 0.32, spin });
  }
  for (const target of liveStones(game).filter((s) => s.team === foe && s.x > SHEET.farHogX)) {
    for (const spin of [1, -1]) {
      calls.push({ kind: 'takeout', angle: aimAt(target.x, target.y - spin * 14), power: 0.78, spin });
      calls.push({ kind: 'hit-roll', angle: aimAt(target.x, target.y - spin * 26), power: 0.55, spin });
    }
  }
  return calls;
}

export function chooseAiShot(game, team, rng = Math.random) {
  let best = null;
  for (const call of candidateShots(game, team)) {
    // Search a small grid around each call so weight and line both fit.
    for (const dAngle of [-0.012, 0, 0.012]) {
      for (const dPower of [-0.035, 0, 0.035]) {
        const angle = call.angle + dAngle, power = Math.min(1, Math.max(0.08, call.power + dPower));
        const value = simulateShot(game, team, angle, power, call.spin);
        if (!best || value > best.value) best = { ...call, angle, power, value };
      }
    }
  }
  // Delivery wobble: the skip is good, not a robot.
  best.angle += (rng() - 0.5) * 0.016;
  best.power = Math.min(1, Math.max(0.08, best.power + (rng() - 0.5) * 0.045));
  best.note = {
    draw: 'Sapphire calls the draw to the button',
    guard: 'Sapphire puts a guard out front',
    freeze: 'Sapphire freezes onto the shot stone',
    takeout: 'Sapphire calls the takeout — peel weight!',
    'hit-roll': 'Sapphire hits and rolls',
  }[best.kind];
  return best;
}
