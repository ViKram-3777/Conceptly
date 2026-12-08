// All sound is synthesised here with the Web Audio API; there are no audio files.
let ctx = null;
let master = null;
let analyser = null;
let timer = 0;
let enabled = false;

const PAD = [110, 164.81, 220, 277.18];
const PLUCKS = [440, 554.37, 659.25, 739.99, 880, 1108.73];

export const getContext = () => {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
};

const buildAmbient = () => {
  const audio = getContext();
  master = audio.createGain();
  master.gain.value = 0;
  analyser = audio.createAnalyser();
  analyser.fftSize = 64;
  master.connect(analyser).connect(audio.destination);

  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 520;
  filter.connect(master);

  const drift = audio.createOscillator();
  const driftDepth = audio.createGain();
  drift.frequency.value = 0.07;
  driftDepth.gain.value = 260;
  drift.connect(driftDepth).connect(filter.frequency);
  drift.start();

  PAD.forEach((frequency, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = i % 2 ? "triangle" : "sawtooth";
    osc.frequency.value = frequency;
    osc.detune.value = (i - 1.5) * 5;
    gain.gain.value = 0.05;
    osc.connect(gain).connect(filter);
    osc.start();
  });
};

const pluck = (frequency, volume = 0.05, length = 0.9) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + length);
};

export const setSound = (on) => {
  enabled = on;
  if (on && !master) buildAmbient();
  if (!master) return;
  const audio = getContext();
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setTargetAtTime(on ? 0.7 : 0, audio.currentTime, 0.25);
  clearInterval(timer);
  if (on) {
    timer = setInterval(() => {
      if (!document.hidden) pluck(PLUCKS[Math.floor(Math.random() * PLUCKS.length)]);
    }, 900);
  }
};

// Short interface sound. Silent unless the visitor has turned sound on.
export const blip = (step = 0) => {
  if (enabled && master) pluck(PLUCKS[step % PLUCKS.length], 0.09, 0.35);
};

export const readLevels = (target) => analyser?.getByteFrequencyData(target);

document.addEventListener("visibilitychange", () => {
  if (master && enabled) {
    master.gain.setTargetAtTime(document.hidden ? 0 : 0.7, ctx.currentTime, 0.2);
  }
});
