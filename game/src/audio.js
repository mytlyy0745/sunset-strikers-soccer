// All sound is synthesized with WebAudio — no audio files to ship.
// Whistle, boot thump, crowd roar and UI clicks, each a few oscillators
// and filtered noise. Silent until the player first interacts, so the
// browser's autoplay rules are never fought.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
}

function tone(freq, seconds, type, gainValue, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

function noise(seconds, filterFreq, gainValue) {
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
}

// A boot meeting the ball: low thump, pitch rises with shot power.
export function playKick(power) {
  tone(150 + power * 90, 0.09, 'sine', 0.7, 60);
  noise(0.06, 900, 0.25);
}

// The referee's whistle: two-tone pea whistle, long for full time.
export function playWhistle(long) {
  tone(2350, long ? 0.9 : 0.28, 'square', 0.12);
  tone(2480, long ? 0.9 : 0.28, 'square', 0.08);
  if (long) {
    setTimeout(() => tone(2350, 0.7, 'square', 0.12), 1000);
  }
}

// The crowd erupts: a swell of noise that falls away over two seconds.
export function playCheer() {
  noise(2.2, 700, 0.55);
  noise(1.4, 1400, 0.3);
}

// A soft click for menu buttons and kickoff.
export function playClick() {
  tone(660, 0.06, 'triangle', 0.25, 880);
}
