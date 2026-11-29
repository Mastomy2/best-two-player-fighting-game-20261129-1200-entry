// Tiny synthesized sound effects: no audio files, no network. A WebAudio
// oscillator blip per event, created lazily on the first user gesture (browsers
// refuse audio before one). Silent when audio is unavailable.

export function createSound() {
  let context = null;

  function audio() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function blip(freq, dur, type, gain, slide) {
    const ctx = audio();
    if (ctx === null || ctx.state === 'suspended') {
      if (ctx !== null) ctx.resume().catch(() => {});
      return;
    }
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), ctx.currentTime + dur);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Sound is garnish: never break the game.
    }
  }

  return {
    /** Arm the context from a user gesture so later blips are allowed. */
    unlock() {
      audio();
    },
    hit() { blip(190, 0.09, 'square', 0.16, 70); },
    heavy() { blip(120, 0.16, 'square', 0.22, 45); },
    block() { blip(660, 0.05, 'triangle', 0.12, 520); },
    blast() { blip(420, 0.22, 'sawtooth', 0.14, 140); },
    jump() { blip(300, 0.08, 'sine', 0.08, 520); },
    ko() { blip(90, 0.5, 'sawtooth', 0.24, 35); },
    round() { blip(520, 0.12, 'triangle', 0.14, 780); },
  };
}
