import { synthesize } from "./IndustrialAudio.js";

// Original Web Audio score. Schedule on the audio clock so render stalls don't
// change the tempo. One gesture unlocks playback under browser autoplay rules.
const chords = [
  [38, 57, 64, 65], [34, 53, 60, 62], [41, 57, 60, 67], [36, 55, 62, 64],
  [38, 53, 60, 69], [31, 53, 58, 62], [34, 53, 60, 65], [36, 55, 62, 67],
];
const hz = note => 440 * 2 ** ((note - 69) / 12);
export class Sound {
  constructor() {
    this.music = true;
    this.effects = true;
    const unlock = () => {
      if (!window.AudioContext) return;
      if (!this.ctx) this.init();
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    };
    addEventListener("pointerdown", unlock, true);
    addEventListener("keydown", unlock, true);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else unlock();
    });
  }

  init() {
    const ctx = this.ctx = new AudioContext();
    this.score = ctx.createGain();
    this.fx = ctx.createGain();
    this.fx.connect(ctx.destination);
    this.score.connect(ctx.destination);
    this.buffers = new Map();
    this.mainEngine=this.source("burn",0,1,true);
    this.maneuver=this.source("maneuver",0,1,true);
    this.jet = this.source("motor", 0, 1, true);
    this.arc = this.source("torch", 0, 1, true);
    this.next = ctx.currentTime + .1;
    this.bar = 0;
    this.schedule();
    setInterval(() => this.schedule(), 500);
  }

  tone(bus, frequency, start, duration, volume, attack, type="sine") {
    const osc = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    osc.frequency.value = frequency;
    osc.type = type;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(.00001, start + duration);
    osc.connect(envelope).connect(bus);
    osc.start(start);
    osc.stop(start + duration);
  }

  schedule() {
    if (this.next > this.ctx.currentTime + 1) return;
    const t = Math.max(this.next, this.ctx.currentTime);
    const notes = chords[this.bar % chords.length];
    notes.forEach((note, i) => {
      this.tone(this.score, hz(note), t, 13, i ? .024 : .045, 2.6, i ? "sine" : "triangle");
    });
    const melody = this.bar % 2 ? [2,1,3] : [1,3,2,1];
    melody.forEach((i, j) => {
      this.tone(this.score, hz(notes[i]+12), t+.8+j*1.6, 4.8, .014, .06);
    });
    this.next = t + 6.4;
    this.bar++;
  }

  source(name, volume, speed, loop = false) {
    const ctx = this.ctx;
    if (!this.buffers.has(name)) {
      const samples = synthesize(name,ctx.sampleRate);
      if (!samples) return;
      const buffer = ctx.createBuffer(1,samples.length,ctx.sampleRate);
      buffer.copyToChannel(samples,0);
      this.buffers.set(name,buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = this.buffers.get(name);
    source.loop = loop;
    source.playbackRate.value = speed;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.fx);
    source.start();
    return {rate:source.playbackRate, volume:gain.gain, amount:0};
  }

  play(name) {
    if (!this.ctx || !this.effects) return;
    this.source(name,1,.96 + Math.random()*.08);
  }

  impact(speed) {
    // Contact normal speed, excluding motion parallel to the hull.
    if (!this.ctx || !this.effects || speed<.38) return;
    const force = Math.min(speed/6.4,1);
    this.source("impact",.05+.95*force,1.21-.36*force);
  }

  drive(loop, amount, level, base, range) {
    if (!loop) return;
    const power = Math.round(100*Math.min(1,Math.max(0,amount)))/100;
    if (power===loop.amount) return;
    const t = this.ctx.currentTime;
    loop.amount = power;
    loop.volume.setTargetAtTime(level*power,t,.026);
    loop.rate.setTargetAtTime(base+range*power,t,.074);
  }

  burn(amount) { this.drive(this.mainEngine,amount,.34,.69,.43); }

  thrust(amount,lateral=0) {
    this.drive(this.maneuver,lateral,.13,.8,.39);
    this.drive(this.jet,amount,.114,.75,.91);
  }

  torch(amount) {
    this.drive(this.arc,amount,.215,.72,.28);
  }

  toggle(key) {
    if (!this.ctx) return;
    this[key] = !this[key];
    const bus = key === "music" ? this.score : this.fx;
    bus.gain.setTargetAtTime(+this[key], this.ctx.currentTime, .03);
    document.getElementById(key+"-state").textContent = this[key] ? "on" : "off";
  }
}
