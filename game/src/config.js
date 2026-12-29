// Hammer & House — every tuning number, rink measurement and team colour.
export const VIEW = { w: 1280, h: 720 };

// The sheet, seen from above, hack on the left and the house on the right.
export const SHEET = {
  left: 34, right: 1246, top: 92, bottom: 636,
  hackX: 128, nearHogX: 372, farHogX: 828,
  teeX: 1036, teeY: 364, backX: 1196,
  houseR: 152, ring8: 112, ring4: 72, buttonR: 34,
};
export const STONE_R = 17;
export const STONES_PER_TEAM = 6;
export const DEFAULT_ENDS = 4;

// Ice physics: a draw-weight stone slides about 900px and curls late.
export const ICE = {
  friction: 84,          // px/s^2 of deceleration on clean ice
  sweptFriction: 70,     // sweeping warms the ice and carries the stone
  curl: 13,             // lateral acceleration scale from the handle
  sweptCurlShare: 0.32,  // sweeping also holds the line straighter
  restitution: 0.94,     // granite on granite
  stopSpeed: 5,
  minSpeed: 250, maxSpeed: 660,
};

export const TEAMS = {
  ruby:     { id: 'ruby',     name: 'RUBY',     handle: '#d7263d', dark: '#8f1626', light: '#ff7a8a' },
  sapphire: { id: 'sapphire', name: 'SAPPHIRE', handle: '#1d6fd1', dark: '#0f4486', light: '#6db3f2' },
};
export const otherTeam = (team) => (team === 'ruby' ? 'sapphire' : 'ruby');

// Weight names shown on the power meter, by share of full power.
export const WEIGHT_ZONES = [
  { to: 0.29, label: 'GUARD' },
  { to: 0.42, label: 'DRAW' },
  { to: 0.62, label: 'HIT & ROLL' },
  { to: 1.01, label: 'TAKEOUT' },
];
export const weightName = (power) => WEIGHT_ZONES.find((z) => power < z.to).label;
export const speedForPower = (power) => ICE.minSpeed + power * (ICE.maxSpeed - ICE.minSpeed);
export const powerForSpeed = (speed) => (speed - ICE.minSpeed) / (ICE.maxSpeed - ICE.minSpeed);
