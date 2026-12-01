// LAST EMBER — every sound is synthesized with Web Audio: no audio files, no
// network, nothing to load. A chop is filtered noise, a pickup is a blip, a
// wolf's howl is a sliding sine, and the fire is looped brown noise.
let ctx = null;
let muted = false;
let fireGain = null;
let fireSource = null;

/** Create the audio context on the first user gesture (browsers require it). */
export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (fireGain) fireGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

function tone(freq, dur, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, volume = 0.15, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.09, 900, 0.22); tone(140, 0.08, 'triangle', 0.1, 70); },
  chip() { noiseBurst(0.06, 1600, 0.18); tone(320, 0.05, 'square', 0.05, 180); },
  pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
  eat() { tone(300, 0.07, 'triangle', 0.12, 220); tone(260, 0.07, 'triangle', 0.1, 190, 0.08); },
  craft() { tone(520, 0.08, 'triangle', 0.1); tone(780, 0.1, 'triangle', 0.1, null, 0.09); },
  build() { noiseBurst(0.25, 500, 0.2); tone(180, 0.3, 'triangle', 0.1, 90); },
  threw() { noiseBurst(0.12, 2400, 0.1); },
  stoneHit() { tone(200, 0.08, 'square', 0.09, 90); noiseBurst(0.05, 1200, 0.12); },
  bite() { tone(110, 0.18, 'sawtooth', 0.14, 60); noiseBurst(0.1, 700, 0.16); },
  howl() { tone(520, 1.4, 'sine', 0.07, 780); tone(780, 1.1, 'sine', 0.05, 520, 0.5); },
  dawn() { tone(392, 0.4, 'sine', 0.08); tone(523, 0.5, 'sine', 0.08, null, 0.18); tone(659, 0.6, 'sine', 0.07, null, 0.36); },
  dusk() { tone(330, 0.5, 'sine', 0.07, 262); tone(262, 0.7, 'sine', 0.06, 196, 0.25); },
  click() { tone(880, 0.05, 'sine', 0.07); },
  gameOver() { tone(220, 0.8, 'triangle', 0.1, 110); tone(165, 1.2, 'triangle', 0.09, 82, 0.4); },
};

/** Start or stop the fire crackle loop; call it when the nearest fire changes. */
export function setFireCrackle(on) {
  if (muted) on = false;
  const ac = ensureAudio();
  if (!ac) return;
  if (on && !fireSource) {
    const len = ac.sampleRate * 2;
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.998;
      data[i] = last * 3;
    }
    fireSource = ac.createBufferSource();
    fireSource.buffer = buffer;
    fireSource.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    fireGain = ac.createGain();
    fireGain.gain.value = 0.05;
    fireSource.connect(filter).connect(fireGain).connect(ac.destination);
    fireSource.start();
  } else if (!on && fireSource) {
    try { fireSource.stop(); } catch { /* already stopped */ }
    fireSource.disconnect();
    fireSource = null;
    fireGain = null;
  }
}
