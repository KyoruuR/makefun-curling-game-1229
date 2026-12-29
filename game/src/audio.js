// WebAudio synth only: stone rumble, granite clack, broom swish, chimes.
let ctx = null, rumble = null, rumbleGain = null, muted = false;

export function setMuted(value) { muted = value; if (rumbleGain) rumbleGain.gain.value = 0; }
export const isMuted = () => muted;

function ensureCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// The low roar of granite on pebbled ice, tied to the stone's speed.
export function setRumble(speed, sweeping) {
  if (muted || !ensureCtx()) return;
  if (!rumble) {
    rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuffer(2); rumble.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(filter).connect(rumbleGain).connect(ctx.destination);
    rumble.start();
  }
  const target = Math.min(0.16, speed / 2600) + (sweeping ? 0.035 : 0);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

export function clack(force) {
  if (muted || !ensureCtx()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1150 + Math.min(900, force * 3), t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
  gain.gain.setValueAtTime(Math.min(0.35, 0.08 + force / 900), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.16);
}

export function chime(good) {
  if (muted || !ensureCtx()) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}

export function click() {
  if (muted || !ensureCtx()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'square'; osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.08);
}
