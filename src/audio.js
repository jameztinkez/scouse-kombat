// Every sound is synthesised, so there are no audio files to load or license.
let windGain, windF, ac, master, music, sfx, noiseBuf, mode = null, step = 0, next = 0, timer, crowdGain, muted = false, tunes = true;
const PAD = [[45, 52, 57, 60], [41, 48, 57, 60], [43, 50, 55, 59], [40, 47, 56, 59]];
const hz = n => 440 * 2 ** ((n - 69) / 12);

export const audio = {
  start() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .7;
    const c = ac.createDynamicsCompressor(); master.connect(c).connect(ac.destination);
    music = ac.createGain(); music.gain.value = tunes ? .2 : 0; music.connect(master); sfx = ac.createGain(); sfx.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6; crowdGain = ac.createGain(); crowdGain.gain.value = 0; n.connect(f).connect(crowdGain).connect(sfx); n.start();
    { const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true; windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 400; windF.Q.value = .8; windGain = ac.createGain(); windGain.gain.value = 0; w.connect(windF).connect(windGain).connect(master); w.start(); }
    timer = setInterval(schedule, 60);
  },
  tunes(on) { tunes = on; if (ac) music.gain.setTargetAtTime(on ? .2 : 0, ac.currentTime, .1); },
  sleep(on) { if (ac) on ? ac.suspend() : ac.resume(); },
  toggle() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : .7, ac.currentTime, .03); if (muted) speechSynthesis?.cancel(); return muted; },
  music(m) { if (m === mode) return; mode = m; step = 0; if (ac) { next = ac.currentTime + .08; crowdGain.gain.setTargetAtTime(m === 'fight' ? .05 : 0, ac.currentTime, .5); } },
  say(text, pitch = .35, rate = .9) { if (muted || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.toLowerCase()); u.lang = 'en-GB'; u.pitch = pitch; u.rate = rate; u.volume = .9; speechSynthesis.speak(u); } catch { /* no voices installed */ } },
  cheer(v = .3, t = 1.2) { if (!ac) return; const n = ac.currentTime; crowdGain.gain.cancelScheduledValues(n); crowdGain.gain.setTargetAtTime(v, n, .06); crowdGain.gain.setTargetAtTime(mode === 'fight' ? .05 : 0, n + t, .5); },
  // air past your ears, and the whirr of a wire
  wind(v, zip) { if (!ac) return; const t = ac.currentTime; windGain.gain.setTargetAtTime(Math.min(.34, v * v * .0005 + (zip ? .12 : 0)), t, .1); windF.frequency.setTargetAtTime(zip ? 1500 + v * 60 : 260 + v * 26, t, .1); },
  play(kind) {
    if (!ac) return; const t = ac.currentTime;
    switch (kind) {
      case 'step': noise(t, .045, 900 + Math.random() * 500, .09, 'lowpass'); break;
      case 'hook': noise(t, .16, 2600, .22, 'bandpass', 900); tone(t + .1, 210, 120, .09, .2, 'sine'); break;
      case 'grab': noise(t, .07, 1100, .2, 'lowpass'); break;
      case 'bins': noise(t, .35, 700, .8, 'lowpass'); noise(t + .03, .3, 3500, .25, 'highpass'); tone(t, 110, 50, .18, .5, 'sine'); break;
      case 'spot': tone(t, 740, 740, .1, .16, 'square'); tone(t + .11, 988, 988, .2, .16, 'square'); break;
      case 'tell': tone(t, 430, 560, .1, .22, 'triangle'); break;
      case 'view': [52, 59, 64, 68, 71, 76, 83].forEach((n, i) => tone(t + i * .13, hz(n + 12), hz(n + 12), 1.6, .13, 'triangle')); break;
      case 'swing': noise(t, .11, 1700, .16, 'bandpass', 600); break;
      case 'hit': noise(t, .09, 2300, .5, 'lowpass'); tone(t, 170, 55, .13, .6, 'sine'); break;
      case 'heavy': noise(t, .2, 1500, .85, 'lowpass'); tone(t, 140, 34, .3, 1, 'sine'); noise(t, .03, 6000, .4, 'highpass'); break;
      case 'block': noise(t, .05, 3200, .3, 'bandpass'); tone(t, 320, 190, .07, .25, 'square'); break;
      case 'thud': noise(t, .2, 420, .7, 'lowpass'); tone(t, 80, 30, .22, .7, 'sine'); break;
      case 'special': tone(t, 160, 900, .28, .22, 'sawtooth'); noise(t, .3, 2600, .2, 'bandpass'); break;
      case 'bell': for (let i = 0; i < 3; i++) for (const [f, g] of [[880, .3], [1320, .16], [2217, .1]]) tone(t + i * .2, f, f, 1.1, g, 'sine'); break;
      case 'ui': tone(t, 420, 520, .07, .16, 'triangle'); break;
      case 'ambush': for (const f of [220, 233, 311, 330]) tone(t, f, f * 1.06, .9, .2, 'sawtooth'); break;
      case 'splash': noise(t, .8, 900, .7, 'lowpass'); noise(t + .1, .6, 3000, .3, 'highpass'); break;
      case 'twinkle': [1568, 2093, 2637, 3136].forEach((f, i) => tone(t + i * .07, f, f, .5, .13, 'sine')); break;
      case 'win': [57, 61, 64, 69, 73, 76].forEach((n, i) => tone(t + i * .09, hz(n + 12), hz(n + 12), .5, .2, 'square')); break;
      case 'lose': [57, 56, 55, 54].forEach((n, i) => tone(t + i * .28, hz(n), hz(n - .6), .4, .22, 'sawtooth')); break;
      case 'launch': tone(t, 200, 1900, 1.8, .22, 'sine'); noise(t, .6, 1200, .7, 'lowpass'); break;
    }
  },
};
function env(t, d, g) { const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); return a; }
function tone(t, f0, f1, d, g, type, out = sfx) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + d); o.connect(env(t, d, g)).connect(out); return o.start(t), o.stop(t + d + .02), o; }
function noise(t, d, f, g, type, q, out = sfx) { const n = ac.createBufferSource(); n.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (q) b.frequency.exponentialRampToValueAtTime(q, t + d); n.connect(b).connect(env(t, d, g)).connect(out); n.start(t, Math.random()); n.stop(t + d + .02); }
// a note that swells in and out, with the edge taken off
function soft(t, f, d, g, rise = d * .35) { const o = ac.createOscillator(), a = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); b.type = 'lowpass'; b.frequency.setValueAtTime(700, t); a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(g, t + rise); a.gain.linearRampToValueAtTime(.0001, t + d); o.connect(b).connect(a).connect(music); o.start(t); o.stop(t + d + .05); }
function schedule() {
  if (!mode || !ac || ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime;
  const fight = mode === 'fight', s16 = 60 / (fight ? 108 : 66) / 4;
  while (next < ac.currentTime + .2) {
    const i = step % 16, bar = step / 16 | 0, t = next, ch = PAD[bar % 4];
    if (fight) { // low and steady: drums and a bass line
      if (i === 0 || i === 8 || i === 10) tone(t, 120, 42, .22, .8, 'sine', music); if (i === 4 || i === 12) noise(t, .1, 900, .3, 'lowpass', 0, music);
      if (i % 4 === 2 || i === 0) soft(t, hz(ch[0] - (i === 14 ? 2 : 0)), .24, .45, .02); if (i === 0) for (const n of ch.slice(1)) soft(t, hz(n), s16 * 16, .09);
    } else if (bar % 16 < 8) { // half a minute of slow chords, then half a minute of peace
      if (i === 0) for (const n of ch) soft(t, hz(n), s16 * 19, .11); if ((i === 6 || i === 12) && Math.random() < .5) soft(t, hz(ch[1 + Math.random() * 3 | 0] + 12), 1.8, .1, .06);
    }
    next += s16; step++;
  }
}
