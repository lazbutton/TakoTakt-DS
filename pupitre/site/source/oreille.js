// Le fil du son du navigateur : il fait tourner le moteur, à sa fréquence, et dit à la page où en est le morceau.
class Oreille extends AudioWorkletProcessor {
  constructor({ processorOptions: { octets, morceau, etat, pos } }) {
    super(); this.m = new Moteur(new WebAssembly.Module(octets), morceau); this.m.regler(etat); this.m.pos = pos; this.G = new Float32Array(BLOC); this.D = new Float32Array(BLOC); this.i = BLOC; this.pas = FREQ / sampleRate; this.r = 1; this.h = new Float32Array(4); this.tour = 0;
    this.port.onmessage = ({ data }) => { if (data.pos !== undefined) this.m.pos = data.pos; if (data.etat) this.m.regler(data.etat); };
  }
  suivante() { if (this.i === BLOC) { this.m.bloc(this.G, this.D); this.i = 0; } const h = this.h; h[0] = h[1]; h[2] = h[3]; h[1] = this.G[this.i]; h[3] = this.D[this.i++]; }
  process(_, [[g, d]]) {
    const h = this.h; for (let k = 0; k < g.length; k++) { while (this.r >= 1) { this.r -= 1; this.suivante(); } g[k] = h[0] + (h[1] - h[0]) * this.r; if (d) d[k] = h[2] + (h[3] - h[2]) * this.r; this.r += this.pas; }
    if (++this.tour % 6 === 0) this.port.postMessage({ pos: this.m.pos, t: currentTime + g.length / sampleRate, joue: this.m.e.joue }); return true;
  }
}
registerProcessor('oreille', Oreille);
