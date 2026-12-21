// Micro de JARVIS : regroupe le son du micro par paquets de 80 ms et les envoie à l'appli (voix temps réel).
// Fichier séparé (et non créé à la volée) pour respecter la politique de sécurité du site.
class CngMicro extends AudioWorkletProcessor {
  constructor() { super(); this.b = []; this.n = 0; }
  process(inputs) {
    const c = inputs[0] && inputs[0][0];
    if (c) {
      this.b.push(new Float32Array(c));
      this.n += c.length;
      if (this.n >= sampleRate / 12.5) {
        const o = new Float32Array(this.n);
        let k = 0;
        for (const x of this.b) { o.set(x, k); k += x.length; }
        this.port.postMessage(o, [o.buffer]);
        this.b = []; this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('cng-micro', CngMicro);
