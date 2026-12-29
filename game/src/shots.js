// Deterministic screenshot scenes (?shot=cover|aim|takeout|score): each one
// sets up a real position and drives the real physics, then freezes, so a
// screenshot is a true render of the game mid-match.
import { SHEET } from './config.js';
import { makeStone, startMatch } from './state.js';
import { launchStone, stepPhysics } from './physics.js';

function place(game, team, x, y, number) {
  const stone = makeStone(team, x, y);
  stone.number = number; stone.rot = number * 0.8;
  game.stones.push(stone);
  return stone;
}

// A believable mid-match house: guards out front, stones counting inside.
function seedHouse(game) {
  place(game, 'ruby', SHEET.teeX - 118, SHEET.teeY - 104, 2);     // guard
  place(game, 'sapphire', SHEET.teeX - 96, SHEET.teeY + 84, 2);   // guard
  place(game, 'sapphire', SHEET.teeX - 26, SHEET.teeY - 30, 3);   // in the 4-foot
  place(game, 'ruby', SHEET.teeX + 34, SHEET.teeY + 22, 3);       // counting second
  place(game, 'ruby', SHEET.teeX - 66, SHEET.teeY + 96, 4);       // top of the 8-foot
  place(game, 'sapphire', SHEET.teeX + 88, SHEET.teeY - 62, 4);   // edge of the 12-foot
  place(game, 'ruby', SHEET.teeX + 118, SHEET.teeY + 96, 5);
  game.thrown = { ruby: 5, sapphire: 4 };
}

function midMatch(game) {
  startMatch(game);
  game.end = 3; game.endsTotal = 4; game.hammer = 'sapphire';
  game.scores = { ruby: 4, sapphire: 3 };
  game.endScores = [{ ruby: 2, sapphire: 0 }, { ruby: 2, sapphire: 3 }];
  game.turn = 'ruby';
  seedHouse(game);
}

export function setupShot(game, name) {
  game.frozen = true;
  if (name === 'aim') {
    midMatch(game);
    game.screen = 'aim'; game.turn = 'ruby';
    game.aimAngle = 0.052; game.power = 0.35; game.spin = -1;
    game.message = 'Ruby to throw — draw weight, out-turn handle';
    game.messageUntil = 999;
    return;
  }
  if (name === 'takeout') {
    midMatch(game);
    game.screen = 'sliding'; game.turn = 'ruby';
    const stone = place(game, 'ruby', SHEET.hackX, SHEET.teeY, 6);
    game.thrownStone = stone; game.thrown.ruby = 6;
    launchStone(stone, -0.051, 0.80, 1);
    game.power = 0.80; game.spin = 1;
    for (let t = 0; t < 1.80; t += 1 / 60) stepPhysics(game, 1 / 60);
    game.message = 'Takeout weight — Sapphire shot stone in danger';
    game.messageUntil = 999;
    return;
  }
  if (name === 'score') {
    midMatch(game);
    game.endScores.push({ ruby: 0, sapphire: 2 });
    game.scores = { ruby: 4, sapphire: 5 };
    game.hammer = 'ruby'; game.screen = 'endSummary';
    game.message = ''; game.messageUntil = 0;
    return;
  }
  // cover: a draw sliding in with the brooms down and a brush trail behind it
  midMatch(game);
  game.screen = 'sliding'; game.turn = 'ruby';
  const stone = place(game, 'ruby', SHEET.hackX, SHEET.teeY, 6);
  game.thrownStone = stone; game.thrown.ruby = 6;
  launchStone(stone, -0.056, 0.355, 1);
  game.power = 0.355; game.spin = 1;
  for (let t = 0; t < 2.72; t += 1 / 60) {
    game.sweeping = t > 1.9; // brooms down for the last stretch into the house
    stepPhysics(game, 1 / 60);
  }
  game.sweeping = true;
  game.message = 'Sweep! Ruby draws for shot stone — Sapphire holds the hammer';
  game.messageUntil = 999;
}
