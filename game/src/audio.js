// Sound, synthesised with WebAudio: no audio files, no network. A short
// blip per event, each with its own pitch, and a little two-note chime for
// the Festival. The first user gesture creates the context, so browsers that
// block sound before interaction stay silent until the player starts.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function blip(frequency, seconds, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const when = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 0.6), when + seconds);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    bumper() {
      blip(220, 0.12, 'square', 0.12);
    },
    target() {
      blip(660, 0.09, 'sine', 0.14);
    },
    ramp() {
      blip(520, 0.1, 'sine', 0.14);
      setTimeout(() => blip(780, 0.12, 'sine', 0.12), 70);
    },
    rollover() {
      blip(880, 0.08, 'sine', 0.1);
    },
    sling() {
      blip(180, 0.08, 'square', 0.1);
    },
    flipper() {
      blip(140, 0.05, 'square', 0.06);
    },
    drain() {
      blip(320, 0.3, 'sawtooth', 0.1);
    },
    launch() {
      blip(440, 0.15, 'sine', 0.12);
    },
    festival() {
      blip(523, 0.12, 'sine', 0.14);
      setTimeout(() => blip(659, 0.12, 'sine', 0.14), 110);
      setTimeout(() => blip(784, 0.2, 'sine', 0.14), 220);
    },
  };
}
