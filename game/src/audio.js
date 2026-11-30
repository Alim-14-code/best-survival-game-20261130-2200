// audio.js — tiny WebAudio oscillator blips only. No audio files, no
// network. The context is created on the first user gesture (browsers
// require that), and every sound is a short enveloped tone.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const SOUNDS = {
    chop: () => { tone(180, 0.09, 'square', 0.12, 90); tone(90, 0.07, 'triangle', 0.1, 60); },
    stone: () => { tone(420, 0.06, 'square', 0.09, 240); tone(620, 0.05, 'square', 0.06, 380); },
    pick: () => { tone(660, 0.09, 'sine', 0.12, 880); },
    cut: () => { tone(520, 0.07, 'triangle', 0.09, 340); },
    craft: () => { tone(440, 0.1, 'sine', 0.12); setTimeout(() => tone(660, 0.14, 'sine', 0.12), 90); },
    deny: () => { tone(160, 0.16, 'sawtooth', 0.08, 110); },
    swing: () => { tone(300, 0.12, 'sine', 0.07, 140); },
    spear: () => { tone(220, 0.1, 'sawtooth', 0.09, 480); },
    hurt: () => { tone(140, 0.22, 'sawtooth', 0.14, 70); },
    kill: () => { tone(520, 0.1, 'triangle', 0.12, 260); setTimeout(() => tone(780, 0.16, 'triangle', 0.1), 80); },
    howl: () => { tone(320, 0.9, 'sine', 0.05, 520); },
    growl: () => { tone(85, 0.5, 'sawtooth', 0.06, 60); },
    sleep: () => { tone(392, 0.25, 'sine', 0.1); setTimeout(() => tone(523, 0.3, 'sine', 0.1), 200); },
    pickup: () => { tone(880, 0.07, 'sine', 0.08, 1174); },
    eat: () => { tone(500, 0.08, 'sine', 0.1, 700); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.11), i * 130)); },
    over: () => { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.1), i * 180)); },
  };

  return {
    unlock() { ensure(); },
    play(name) {
      const fn = SOUNDS[name];
      if (fn) fn();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
  };
}
