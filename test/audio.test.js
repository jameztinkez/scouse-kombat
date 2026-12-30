import test from 'node:test';
import assert from 'node:assert/strict';
// A pretend sound card that writes down every note, so we can check nothing squeaks.
const notes = []; let tick, clock = 0;
const param = () => ({ value: 0, setValueAtTime(v) { this.value = v; this.first ??= v; this.top = Math.max(this.top ?? 0, v); }, linearRampToValueAtTime(v) { this.top = Math.max(this.top ?? 0, v); }, exponentialRampToValueAtTime(v) { this.top = Math.max(this.top ?? 0, v); }, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
const node = (o = {}) => ({ gain: param(), frequency: param(), Q: param(), connect: x => x, start() {}, stop() {}, ...o });
globalThis.window = { AudioContext: class { state = 'running'; sampleRate = 100; destination = {}; get currentTime() { return clock; } createGain() { return node(); } createBiquadFilter() { return node(); } createDynamicsCompressor() { return node(); } createBuffer() { return { getChannelData: () => new Float32Array(200) }; } createBufferSource() { return node(); } createOscillator() { const o = node({ start(t) { notes.push({ t, type: o.type, top: o.frequency.top }); } }); return o; } resume() {} suspend() {} } };
const real = globalThis.setInterval; globalThis.setInterval = f => { tick = f; }; const { audio } = await import('../src/audio.js'); audio.start(); globalThis.setInterval = real;
const listen = (mode, secs) => { notes.length = 0; audio.music(mode); for (const end = clock + secs; clock < end; clock += .06) tick(); return [...notes]; };
test('the music stays low and soft, and roaming has quiet spells', () => {
  for (const mode of ['roam', 'fight']) { const n = listen(mode, 130); assert.ok(n.length > 20); assert.ok(Math.max(...n.map(q => q.top)) < 600, mode); assert.ok(n.every(q => q.type !== 'square' && q.type !== 'sawtooth'), mode); if (mode === 'roam') { let gap = 0; n.forEach((q, i) => { if (i) gap = Math.max(gap, q.t - n[i - 1].t); }); assert.ok(gap > 20, 'quiet spell ' + gap); } }
});
test('moving about does not squeak', () => { for (const k of ['step', 'hook', 'grab', 'swing', 'tell', 'ui', 'thud', 'bins']) { notes.length = 0; audio.play(k); assert.ok(notes.every(q => q.top < 600), k); } });
