export class KitchenSound {
  private ctx?: AudioContext;
  private sizzle?: GainNode;
  enabled = false;

  async toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.level(0);
      await this.ctx?.suspend().catch(() => undefined);
      return;
    }
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        const { ctx } = this;
        const buffer = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        filter.Q.value = .63;
        this.sizzle = ctx.createGain();
        this.sizzle.gain.value = 0;
        noise.connect(filter).connect(this.sizzle).connect(ctx.destination);
        noise.start();
      }
      await this.ctx.resume();
    } catch { this.enabled = false; }
  }

  level(value: number) {
    if (this.ctx && this.sizzle) this.sizzle.gain.setTargetAtTime(this.enabled && !document.hidden ? value*.065 : 0, this.ctx.currentTime,.12);
  }

  tap(soft = false) {
    if (this.ctx?.state !== 'running' || !this.enabled) return;
    const { ctx } = this;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*.11), ctx.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i=0;i<samples.length;i++) samples[i] = (Math.random()*2-1) * Math.exp(-i/samples.length*7);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = soft ? 1400 : 650;
    const gain = ctx.createGain();
    gain.gain.value = .085;
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }
}
