// All drawing: the sheet from above, house rings, granite stones, brush
// trails, the club scoreboard, weight meter and every overlay screen.
import { VIEW, SHEET, STONE_R, TEAMS, WEIGHT_ZONES, weightName, STONES_PER_TEAM } from './config.js';
import { liveStones, shotStone, stonesLeft } from './state.js';
import { predictPath } from './physics.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
// Pebbled ice, seeded so the sheet looks the same every visit.
const PEBBLES = Array.from({ length: 900 }, (_, i) => {
  const r = Math.sin(i * 127.1) * 43758.5453, r2 = Math.sin(i * 311.7) * 12543.21;
  return { x: SHEET.left + (r - Math.floor(r)) * (SHEET.right - SHEET.left),
           y: SHEET.top + (r2 - Math.floor(r2)) * (SHEET.bottom - SHEET.top), s: 1 + (i % 3) };
});

export function buttonsFor(game) {
  const base = [
    { id: 'mode', x: 1012, y: 660, w: 118, h: 34, label: game.mode === 'ai' ? 'VS AI' : '2 PLAYERS' },
    { id: 'ends', x: 1138, y: 660, w: 52, h: 34, label: `${game.endsTotal} ENDS` },
    { id: 'sound', x: 1198, y: 660, w: 52, h: 34, label: game.muted ? 'MUTE' : 'SOUND' },
    { id: 'restart', x: 1108, y: 8, w: 146, h: 28, label: '↻ RESTART (R)' },
  ];
  if (game.screen === 'title') return [
    { id: 'playAi', x: 120, y: 470, w: 230, h: 52, label: '▶  PLAY vs AI' },
    { id: 'play2p', x: 366, y: 470, w: 230, h: 52, label: '▶  2 PLAYERS' },
    { id: 'ends', x: 120, y: 536, w: 230, h: 40, label: `MATCH: ${game.endsTotal} ENDS` },
    { id: 'sound', x: 366, y: 536, w: 230, h: 40, label: game.muted ? 'SOUND: OFF' : 'SOUND: ON' },
  ];
  if (game.screen === 'endSummary') return [
    { id: 'nextEnd', x: 520, y: 548, w: 240, h: 50, label: 'NEXT END  ▶' }];
  if (game.screen === 'matchEnd') return [
    { id: 'again', x: 520, y: 548, w: 240, h: 50, label: 'PLAY AGAIN  ▶' }];
  return base;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

function drawSheet(ctx) {
  // Wooden boards and the club banner.
  ctx.fillStyle = '#0b1626'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const board = ctx.createLinearGradient(0, SHEET.top - 26, 0, SHEET.bottom + 26);
  board.addColorStop(0, '#7a4a26'); board.addColorStop(0.5, '#96602f'); board.addColorStop(1, '#6d3f1f');
  ctx.fillStyle = board;
  roundRect(ctx, SHEET.left - 18, SHEET.top - 22, SHEET.right - SHEET.left + 36, SHEET.bottom - SHEET.top + 44, 18); ctx.fill();
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.55, '#eef7ff'); ice.addColorStop(1, '#d7ebfa');
  ctx.fillStyle = ice; ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.fillStyle = 'rgba(120,170,220,0.35)';
  for (const p of PEBBLES) ctx.fillRect(p.x, p.y, p.s, p.s);
  // Faint lane shading and the club crest frozen into the ice.
  ctx.fillStyle = 'rgba(90,150,215,0.07)';
  for (let i = 0; i < 6; i++) if (i % 2) ctx.fillRect(SHEET.left + i * 202, SHEET.top, 202, SHEET.bottom - SHEET.top);
  ctx.beginPath(); ctx.arc(600, SHEET.teeY, 118, 0, 6.29);
  ctx.strokeStyle = 'rgba(29,111,209,0.16)'; ctx.lineWidth = 10; ctx.stroke();
  ctx.beginPath(); ctx.arc(600, SHEET.teeY, 88, 0, 6.29);
  ctx.strokeStyle = 'rgba(215,38,61,0.13)'; ctx.lineWidth = 7; ctx.stroke();
  text(ctx, 'H & H', 600, SHEET.teeY - 8, 44, 'rgba(29,80,140,0.20)', 'center');
  text(ctx, 'EST. ON ICE', 600, SHEET.teeY + 30, 15, 'rgba(29,80,140,0.22)', 'center');
  // Centre and tee lines.
  ctx.strokeStyle = 'rgba(40,90,160,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.teeY); ctx.lineTo(SHEET.right, SHEET.teeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, SHEET.top); ctx.lineTo(SHEET.teeX, SHEET.bottom); ctx.stroke();
  // Hog lines and back line.
  for (const [x, color, w] of [[SHEET.nearHogX, '#d7263d', 7], [SHEET.farHogX, '#d7263d', 7], [SHEET.backX, '#33506e', 4]]) {
    ctx.fillStyle = color; ctx.fillRect(x - w / 2, SHEET.top, w, SHEET.bottom - SHEET.top);
  }
  text(ctx, 'HOG LINE', SHEET.farHogX, SHEET.bottom - 16, 13, '#a01830', 'center');
  text(ctx, 'HACK', SHEET.hackX, SHEET.teeY + 62, 13, '#5f83a6', 'center');
  // The house: 12, 8 and 4 foot rings and the button.
  const rings = [[SHEET.houseR, '#1d6fd1'], [SHEET.ring8, '#ffffff'], [SHEET.ring4, '#d7263d'], [SHEET.buttonR, '#ffffff']];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, 6.29); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, 5, 0, 6.29); ctx.fillStyle = '#33506e'; ctx.fill();
  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33506e';
  roundRect(ctx, SHEET.hackX - 34, SHEET.teeY - 30, 30, 16, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 34, SHEET.teeY + 14, 30, 16, 5); ctx.fill();
  text(ctx, 'HAMMER & HOUSE CURLING CLUB', 218, SHEET.bottom - 20, 15, 'rgba(29,80,140,0.55)', 'center');
  // Pennants along the far board.
  for (let i = 0; i < 16; i++) {
    const x = 90 + i * 74;
    ctx.fillStyle = i % 2 ? '#d7263d' : '#1d6fd1';
    ctx.beginPath(); ctx.moveTo(x, SHEET.bottom + 4); ctx.lineTo(x + 26, SHEET.bottom + 4);
    ctx.lineTo(x + 13, SHEET.bottom + 20); ctx.closePath(); ctx.fill();
  }
}

function drawStone(ctx, s, game) {
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.92, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(20,50,90,0.30)'; ctx.fill();
  const body = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  body.addColorStop(0, '#f4f6f8'); body.addColorStop(0.55, '#b9c2cc'); body.addColorStop(1, '#77828e');
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 6.29); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = '#4c565f'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = s.id * 2.3 + i * 0.9;
    ctx.fillRect(s.x + Math.cos(a) * 11, s.y + Math.sin(a) * 11, 2, 2);
  }
  // Coloured handle, turning with the stone's rotation.
  const team = TEAMS[s.team];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 6.29); ctx.fillStyle = team.handle; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, -11, -3.4, 22, 6.8, 3.4); ctx.fillStyle = team.dark; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.29); ctx.fillStyle = '#e8edf2'; ctx.fill();
  ctx.restore();
  if (s.number) text(ctx, String(s.number), s.x + 13, s.y - 13, 11, '#33506e', 'center');
  const shot = shotStone(game);
  if (shot && shot.id === s.id && game.screen !== 'title') {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6 + Math.sin(game.time * 4) * 1.6, 0, 6.29);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'SHOT', s.x, s.y - STONE_R - 17, 12, '#9a7200', 'center');
  }
}

function drawBrushTrail(ctx, game) {
  // Frosty sweep marks: the visible trail the brooms leave on the ice.
  for (const mark of game.brushTrail) {
    ctx.save(); ctx.translate(mark.x, mark.y);
    ctx.globalAlpha = 0.38 * mark.life;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 10, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,150,210,0.75)'; ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(-20, i * 4); ctx.lineTo(20, i * 4 + 3); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // The stone's own polished track.
  for (const s of liveStones(game)) {
    if (s.trail.length < 2) continue;
    ctx.beginPath(); ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
  }
}

function drawBroom(ctx, x, y, wobble) {
  ctx.save(); ctx.translate(x, y + wobble); ctx.rotate(-0.5);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(46, -58); ctx.stroke();
  roundRect(ctx, -24, -6, 48, 13, 5); ctx.fillStyle = '#f5b301'; ctx.fill();
  ctx.strokeStyle = '#c98f04'; ctx.lineWidth = 2;
  for (let i = -20; i <= 20; i += 5) {
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + 2, 15); ctx.stroke();
  }
  ctx.restore();
}

function drawScoreboard(ctx, game) {
  ctx.fillStyle = '#10233c'; ctx.fillRect(0, 0, VIEW.w, 76);
  ctx.fillStyle = '#f5b301'; ctx.fillRect(0, 76, VIEW.w, 3);
  text(ctx, 'HAMMER & HOUSE', 26, 26, 21, '#ffffff');
  text(ctx, 'CURLING', 26, 54, 15, '#8fb8dd');
  // Team blocks with score, stones left and the hammer.
  const block = (team, x) => {
    const t = TEAMS[team];
    roundRect(ctx, x, 8, 252, 60, 10); ctx.fillStyle = '#18324f'; ctx.fill();
    ctx.fillStyle = t.handle; roundRect(ctx, x, 8, 12, 60, 6); ctx.fill();
    text(ctx, t.name, x + 24, 27, 19, '#ffffff');
    text(ctx, String(game.scores[team]), x + 232, 38, 40, '#ffffff', 'right');
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      ctx.beginPath(); ctx.arc(x + 30 + i * 19, 54, 7, 0, 6.29);
      ctx.fillStyle = i < stonesLeft(game, team) ? t.handle : '#2c4a68'; ctx.fill();
      ctx.strokeStyle = '#0b1626'; ctx.stroke();
    }
    if (game.hammer === team) {
      roundRect(ctx, x + 148, 42, 52, 20, 6); ctx.fillStyle = '#f5b301'; ctx.fill();
      text(ctx, 'HAMMER', x + 174, 53, 11, '#4a3600', 'center');
    }
    if (game.turn === team && (game.screen === 'aim' || game.screen === 'sliding')) {
      ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 3;
      roundRect(ctx, x, 8, 252, 60, 10); ctx.stroke();
    }
  };
  block('ruby', 300); block('sapphire', 728);
  roundRect(ctx, 566, 8, 148, 60, 10); ctx.fillStyle = '#f5b301'; ctx.fill();
  text(ctx, `END ${Math.min(game.end, game.endsTotal)} / ${game.endsTotal}`, 640, 30, 21, '#3a2b00', 'center');
  const turnName = TEAMS[game.turn].name;
  text(ctx, game.screen === 'title' ? 'TO THE BUTTON' : `${turnName} TO THROW`, 640, 55, 13, '#5c4600', 'center');
  text(ctx, game.mode === 'ai' ? 'YOU ARE RUBY' : 'LOCAL MATCH', 1096, 22, 14, '#8fb8dd', 'right');
  text(ctx, `STONE ${game.thrown[game.turn] + (game.screen === 'sliding' ? 0 : 1)} OF ${STONES_PER_TEAM}`, 1096, 46, 13, '#5f83a6', 'right');
  for (const b of buttonsFor(game)) {
    if (b.y >= 76) continue;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = game.hoverButton === b.id ? '#24507e' : '#18324f'; ctx.fill();
    ctx.strokeStyle = '#33597f'; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 13, '#dceefb', 'center');
  }
}

function drawAim(ctx, game) {
  if (game.screen !== 'aim') return;
  const path = predictPath(game, game.aimAngle, game.power, game.spin);
  ctx.fillStyle = TEAMS[game.turn].handle;
  path.points.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.25 + 0.55 * (i / Math.max(1, path.points.length));
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.29); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Where the stone should come to rest — or the stone it will meet.
  ctx.beginPath(); ctx.arc(path.end.x, path.end.y, STONE_R, 0, 6.29);
  ctx.strokeStyle = path.hit ? '#f5b301' : TEAMS[game.turn].handle; ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  if (path.hit) text(ctx, 'CONTACT!', path.end.x, path.end.y - 32, 15, '#9a7200', 'center');
  drawBroom(ctx, path.end.x + 34, path.end.y, Math.sin(game.time * 3) * 3);
  // The stone in the hack, handle turning to show the chosen curl.
  const ready = { id: 999, team: game.turn, x: SHEET.hackX, y: SHEET.teeY, rot: game.spin * 0.7 + Math.sin(game.time * 2) * 0.15, number: game.thrown[game.turn] + 1 };
  drawStone(ctx, ready, game);
}

function drawBottomBar(ctx, game) {
  ctx.fillStyle = '#10233c'; ctx.fillRect(0, 648, VIEW.w, 72);
  // Weight meter with the sport's own calls.
  text(ctx, 'WEIGHT', 26, 668, 14, '#8fb8dd');
  text(ctx, weightName(game.power), 26, 694, 20, '#f5b301');
  const mx = 150, mw = 560;
  let edge = 0;
  const zoneColors = ['#3f7fbf', '#2e9e6b', '#e08a1e', '#d7263d'];
  WEIGHT_ZONES.forEach((zone, i) => {
    const w = (Math.min(zone.to, 1) - edge) * mw;
    ctx.fillStyle = zoneColors[i]; ctx.fillRect(mx + edge * mw, 664, w, 22);
    text(ctx, zone.label, mx + edge * mw + w / 2, 675, 11, '#ffffff', 'center');
    edge = Math.min(zone.to, 1);
  });
  const needleX = mx + game.power * mw;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(needleX - 2, 658, 4, 34);
  ctx.beginPath(); ctx.moveTo(needleX - 8, 658); ctx.lineTo(needleX + 8, 658); ctx.lineTo(needleX, 648); ctx.closePath(); ctx.fill();
  // Handle / curl indicator (the sweep call takes its place while sliding).
  if (game.screen !== 'sliding') text(ctx, 'HANDLE', 742, 668, 14, '#8fb8dd');
  text(ctx, game.spin > 0 ? 'IN-TURN  ↷ curls down' : 'OUT-TURN  ↶ curls up', 742, 694, 16, '#ffffff');
  // Sweep call.
  if (game.screen === 'sliding') {
    const hot = game.sweeping;
    roundRect(ctx, 742, 656, 250, 30, 8); ctx.fillStyle = hot ? '#f5b301' : '#18324f'; ctx.fill();
    text(ctx, hot ? 'SWEEPING! straighter + farther' : 'HOLD MOUSE / SPACE TO SWEEP', 867, 672, 14, hot ? '#3a2b00' : '#cfe4f7', 'center');
  }
  text(ctx, 'Mouse aim · hold & release: weight · Q/E handle · hold while sliding: sweep · R restart', 26, 712, 12.5, '#5f83a6');
  for (const b of buttonsFor(game)) {
    if (b.y < 648) continue;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = game.hoverButton === b.id ? '#24507e' : '#18324f'; ctx.fill();
    ctx.strokeStyle = '#33597f'; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 12, '#dceefb', 'center');
  }
}

function drawOverlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,20,38,0.88)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 2.5; ctx.stroke();
}

function drawTitle(ctx, game) {
  drawOverlayPanel(ctx, 84, 150, 560, 446);
  text(ctx, 'HAMMER & HOUSE', 120, 205, 44, '#ffffff');
  text(ctx, 'A curling match on one sheet of ice', 120, 242, 19, '#f5b301', 'left', 'normal');
  const lines = [
    'Closest stone to the button scores the end.',
    'The team that loses the end takes the hammer —',
    'last stone, and the best seat in the house.',
    '',
    'AIM      mouse (the dots show the curl)',
    'WEIGHT   hold mouse / Space, release to throw',
    'HANDLE   Q / E chooses which way it breaks',
    'SWEEP    hold while it slides: farther, straighter',
    'KEYS     ←/→ line · ↑/↓ weight · Enter throws',
  ];
  lines.forEach((line, i) => text(ctx, line, 120, 282 + i * 21, 16, '#cfe4f7', 'left', 'normal'));
  for (const b of buttonsFor(game)) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = b.id.startsWith('play') ? '#d7263d' : '#18324f'; ctx.fill();
    if (game.hoverButton === b.id) { ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 18, '#ffffff', 'center');
  }
}

function drawScoreTable(ctx, game, title, subtitle) {
  drawOverlayPanel(ctx, 390, 170, 500, 430);
  text(ctx, title, 640, 218, 34, '#ffffff', 'center');
  text(ctx, subtitle, 640, 254, 17, '#f5b301', 'center', 'normal');
  const colW = Math.min(46, 240 / Math.max(1, game.endScores.length));
  text(ctx, 'END', 470, 300, 14, '#8fb8dd', 'center');
  game.endScores.forEach((_, i) => text(ctx, String(i + 1), 578 + i * colW, 300, 15, '#8fb8dd', 'center'));
  text(ctx, 'TOTAL', 838, 300, 14, '#8fb8dd', 'center');
  ['ruby', 'sapphire'].forEach((team, row) => {
    const y = 340 + row * 44;
    ctx.fillStyle = TEAMS[team].handle; roundRect(ctx, 408, y - 16, 14, 32, 4); ctx.fill();
    text(ctx, TEAMS[team].name, 432, y, 15, '#ffffff');
    game.endScores.forEach((score, i) =>
      text(ctx, String(score[team]), 578 + i * colW, y, 18, '#cfe4f7', 'center'));
    text(ctx, String(game.scores[team]), 838, y, 26, '#ffffff', 'center');
  });
  text(ctx, 'Only the team closest to the button scores the end.', 640, 446, 15, '#8fb8dd', 'center', 'normal');
  text(ctx, `Hammer next: ${TEAMS[game.hammer].name} — last stone of the end`, 640, 474, 16, '#cfe4f7', 'center', 'normal');
  for (const b of buttonsFor(game)) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fillStyle = '#d7263d'; ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 19, '#ffffff', 'center');
  }
}

export function draw(ctx, game) {
  drawSheet(ctx);
  drawBrushTrail(ctx, game);
  for (const s of liveStones(game)) drawStone(ctx, s, game);
  drawAim(ctx, game);
  if (game.sweeping && game.thrownStone?.moving) {
    const s = game.thrownStone;
    drawBroom(ctx, s.x + 56, s.y - 30, Math.sin(game.time * 26) * 11);
    drawBroom(ctx, s.x + 56, s.y + 30, Math.cos(game.time * 26) * 11);
  }
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, game);
  drawBottomBar(ctx, game);
  if (game.message && game.time < game.messageUntil && game.screen !== 'title') {
    ctx.font = `bold 21px ${FONT}`;
    const w = ctx.measureText(game.message).width + 44;
    roundRect(ctx, 640 - w / 2, 104, w, 40, 20);
    ctx.fillStyle = 'rgba(8,20,38,0.85)'; ctx.fill();
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, game.message, 640, 125, 21, '#ffffff', 'center');
  }
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'endSummary') {
    const last = game.endScores[game.endScores.length - 1];
    const who = last.ruby === last.sapphire ? 'Blank end — hammer stays put'
      : `${last.ruby > last.sapphire ? 'Ruby' : 'Sapphire'} scores ${Math.max(last.ruby, last.sapphire)}`;
    drawScoreTable(ctx, game, `END ${game.end} COMPLETE`, who);
  }
  if (game.screen === 'matchEnd') {
    const winner = game.scores.ruby === game.scores.sapphire ? 'A DRAW ON THE ICE'
      : `${game.scores.ruby > game.scores.sapphire ? 'RUBY' : 'SAPPHIRE'} WINS THE MATCH`;
    drawScoreTable(ctx, game, winner, `Final score ${game.scores.ruby} — ${game.scores.sapphire}`);
  }
}
