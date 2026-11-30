// Nusa Bara — all sound is synthesized with WebAudio. No audio files, no
// network: every chop, howl, crackle and stinger is an oscillator or noise
// shaped in code. Silent until the player first interacts (browser policy).
export function createSounds() {
  let ctx = null;
  let muted = false;
  let fireTimer = 0;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = c.createGain();
    gain.gain.value = vol || 0.15;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    chop() { noise(0.09, 0.22, 900); tone(140, 0.08, 'triangle', 0.14, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 880); tone(990, 0.12, 'sine', 0.07, 1320); },
    hit() { noise(0.12, 0.25, 700); tone(110, 0.12, 'square', 0.1, 55); },
    bite() { tone(220, 0.18, 'sawtooth', 0.14, 90); noise(0.1, 0.18, 600); },
    howl() { tone(520, 1.1, 'sine', 0.09, 780); tone(780, 0.9, 'sine', 0.05, 520); },
    wolfDown() { tone(330, 0.4, 'sawtooth', 0.1, 110); },
    craft() { tone(440, 0.1, 'triangle', 0.1); tone(554, 0.1, 'triangle', 0.1); tone(659, 0.16, 'triangle', 0.1); },
    build() { noise(0.2, 0.2, 500); tone(180, 0.15, 'triangle', 0.12, 120); },
    splash() { noise(0.35, 0.14, 1800); },
    eat() { tone(300, 0.08, 'sine', 0.1, 420); tone(420, 0.1, 'sine', 0.08, 560); },
    dawn() { tone(392, 0.5, 'sine', 0.08, 523); tone(523, 0.6, 'sine', 0.07, 659); },
    dusk() { tone(392, 0.5, 'sine', 0.08, 311); tone(311, 0.7, 'sine', 0.07, 233); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.08), i * 160)); },
    // Campfire crackle, called every frame while a fire is near.
    fire(dt) {
      fireTimer -= dt;
      if (fireTimer <= 0) {
        fireTimer = 0.12 + Math.random() * 0.25;
        noise(0.05, 0.05 + Math.random() * 0.05, 2400);
      }
    },
  };
}
