// Procedural sound, no audio files: a two-oscillator engine that follows the
// throttle, looped surf noise, and gulls that call at random over the lagoon.
// Everything is built lazily on the first user gesture, so autoplay rules never
// block the game; M toggles it.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let surfGain = null;
  let muted = false;
  let gullTimer = 4;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      // Engine: a low sawtooth plus a detuned twin, through a low-pass filter.
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      engineOsc2 = context.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 31;
      const osc2Gain = context.createGain();
      osc2Gain.gain.value = 0.4;
      engineOsc.connect(filter);
      engineOsc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      engineOsc2.start();
      // Surf: looped white noise through a slow-breathing low-pass filter.
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const surfFilter = context.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 320;
      surfGain = context.createGain();
      surfGain.gain.value = 0.05;
      noise.connect(surfFilter);
      surfFilter.connect(surfGain);
      surfGain.connect(context.destination);
      noise.start();
    } catch {
      context = null;
    }
  }

  /** A gull cry: two quick descending sine glides. */
  function gullCry() {
    if (!context || muted) return;
    const now = context.currentTime;
    for (let i = 0; i < 2; i += 1) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1150, now + i * 0.22);
      osc.frequency.exponentialRampToValueAtTime(720, now + i * 0.22 + 0.16);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.18);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(now + i * 0.22);
      osc.stop(now + i * 0.22 + 0.2);
    }
  }

  /** A soft chime when a ring or delivery scores. */
  function chime() {
    if (!context || muted) return;
    const now = context.currentTime;
    [660, 880, 1320].forEach((freq, i) => {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.5);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.55);
    });
  }

  /** A dull thud for a crash or a hard splash. */
  function thud() {
    if (!context || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  /**
   * Called every frame while playing: the engine follows the throttle, the surf
   * breathes with the waves, and gulls call now and then when the plane is high.
   */
  function update(dt, throttle, speed, alt, playing) {
    if (!context) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
    if (muted || !playing) {
      if (engineGain) engineGain.gain.value = 0;
      if (surfGain) surfGain.gain.value = 0;
      return;
    }
    const target = 0.02 + throttle * 0.075 + speed * 0.0004;
    engineGain.gain.setTargetAtTime(target, context.currentTime, 0.1);
    engineOsc.frequency.setTargetAtTime(52 + throttle * 68 + speed * 0.4, context.currentTime, 0.1);
    engineOsc2.frequency.setTargetAtTime(26 + throttle * 34, context.currentTime, 0.1);
    surfGain.gain.setTargetAtTime(0.035 + 0.02 * Math.sin(performance.now() / 1400), context.currentTime, 0.3);
    gullTimer -= dt;
    if (gullTimer <= 0) {
      gullTimer = 5 + Math.random() * 9;
      if (alt > 40) gullCry();
    }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { ensure, update, chime, thud, toggleMute };
}
