// Match state: ends, hammer, score, stones and the shot being played.
import { SHEET, STONES_PER_TEAM, DEFAULT_ENDS, otherTeam } from './config.js';

let stoneSeq = 0;
export function makeStone(team, x, y) {
  return {
    id: ++stoneSeq, team, x, y, vx: 0, vy: 0, spin: 0, rot: Math.random() * 6.28,
    moving: false, gone: false, touched: false, trail: [], number: 0,
  };
}

export function createGame() {
  return {
    screen: 'title',            // title | aim | sliding | endSummary | matchEnd
    mode: 'ai',                 // ai | twoPlayer
    endsTotal: DEFAULT_ENDS,
    end: 1, hammer: 'ruby', turn: 'sapphire',
    scores: { ruby: 0, sapphire: 0 }, endScores: [],
    stones: [], thrownStone: null,
    thrown: { ruby: 0, sapphire: 0 },
    aimAngle: 0, power: 0.5, charging: false, chargeDir: 1, spin: 1,
    sweeping: false, sweepHeat: 0, brushTrail: [], particles: [],
    message: '', messageUntil: 0, lastShotNote: '',
    aiTimer: 0, aiPlan: null, restTimer: 0, muted: false,
    frozen: false, time: 0, hoverButton: null,
  };
}

export function startMatch(game) {
  game.end = 1; game.hammer = 'ruby';
  game.scores = { ruby: 0, sapphire: 0 }; game.endScores = [];
  startEnd(game);
}

export function startEnd(game) {
  game.stones = []; game.thrownStone = null; game.brushTrail = []; game.particles = [];
  game.thrown = { ruby: 0, sapphire: 0 };
  game.turn = otherTeam(game.hammer); // the hammer throws last
  game.screen = 'aim'; game.power = 0.5; game.aimAngle = 0; game.aiPlan = null;
  game.message = `End ${game.end} — ${game.hammer === 'ruby' ? 'Ruby' : 'Sapphire'} has the hammer`;
  game.messageUntil = game.time + 3.2;
}

export const stonesLeft = (game, team) => STONES_PER_TEAM - game.thrown[team];
export const liveStones = (game) => game.stones.filter((s) => !s.gone);
export const distToButton = (s) => Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY);
export const inHouse = (s) => distToButton(s) <= SHEET.houseR + 17;

// Real curling scoring: only the team closest to the button scores, one
// point for each of its stones nearer than the opponents' best.
export function scoreEnd(game) {
  const inPlay = liveStones(game).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inPlay.length) return { team: null, points: 0, counting: [] };
  const winner = inPlay[0].team;
  const bestOther = inPlay.find((s) => s.team !== winner);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  const counting = inPlay.filter((s) => s.team === winner && distToButton(s) < limit);
  return { team: winner, points: counting.length, counting };
}

// Who is counting right now, for the live "shot stone" marker.
export function shotStone(game) {
  const inPlay = liveStones(game).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  return inPlay[0] || null;
}
