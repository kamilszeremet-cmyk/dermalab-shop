// Śnieg na ekranie i dźwięki telewizora. Wszystko liczone na miejscu, bez plików audio.

export const spokojnie = matchMedia('(prefers-reduced-motion: reduce)');

export class Snieg {
  constructor(plotno) {
    this.p = plotno;
    this.p.width = 192;
    this.p.height = 144;
    this.g = plotno.getContext('2d', { alpha: false });
    this.klatka = 0;
    this.ostatnio = 0;
    // Jeden duży kafel szumu, potem tylko losowe wycinki: tańsze niż liczenie każdej klatki.
    const k = document.createElement('canvas');
    k.width = 384;
    k.height = 288;
    const kg = k.getContext('2d');
    const d = kg.createImageData(k.width, k.height);
    const piksele = new Uint32Array(d.data.buffer);
    let poziom = 128;
    for (let i = 0; i < piksele.length; i++) {
      // szum lekko rozciągnięty w poziomie, jak z anteny pokojowej
      poziom = poziom * 0.35 + Math.random() * 255 * 0.65;
      const v = Math.min(255, Math.max(0, (poziom - 128) * 1.7 + 118)) | 0;
      piksele[i] = 0xff000000 | (v << 16) | (v << 8) | v;
    }
    kg.putImageData(d, 0, 0);
    this.kafel = k;
  }

  start() {
    if (this.klatka) return;
    if (spokojnie.matches) return this.#rysuj(0); // jedna nieruchoma klatka
    const krok = (t) => {
      this.klatka = requestAnimationFrame(krok);
      if (t - this.ostatnio < 42) return;
      this.ostatnio = t;
      this.#rysuj(t);
    };
    this.klatka = requestAnimationFrame(krok);
  }

  stop() {
    cancelAnimationFrame(this.klatka);
    this.klatka = 0;
  }

  #rysuj(t) {
    const { g, kafel } = this;
    const sx = (Math.random() * 192) | 0;
    const sy = (Math.random() * 144) | 0;
    g.drawImage(kafel, sx, sy, 192, 144, 0, 0, 192, 144);
    if (spokojnie.matches) return;
    const y = ((t / 14) % 220) - 60; // ciemny pas wędrujący w dół
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(0, y, 192, 46);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(0, y + 46, 192, 2);
  }
}

export class Dzwiek {
  constructor() {
    this.ctx = null;
    this.poziom = 0.6;
  }

  /** Wołane w reakcji na dotknięcie, inaczej przeglądarka nie wypuści dźwięku. */
  start() {
    if (!this.ctx) {
      const Kontekst = window.AudioContext || window.webkitAudioContext;
      if (!Kontekst) return;
      const c = (this.ctx = new Kontekst());
      this.wyjscie = c.createGain();
      this.wyjscie.gain.value = this.poziom;
      this.wyjscie.connect(c.destination);
      this.biel = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.biel.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const zrodlo = c.createBufferSource();
      zrodlo.buffer = this.biel;
      zrodlo.loop = true;
      this.szumGain = c.createGain();
      this.szumGain.gain.value = 0;
      const gora = c.createBiquadFilter();
      gora.type = 'lowpass';
      gora.frequency.value = 7200;
      zrodlo.connect(gora).connect(this.szumGain).connect(this.wyjscie);
      zrodlo.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  glosnosc(poziom, cisza) {
    this.poziom = cisza ? 0 : (poziom / 100) ** 1.4;
    if (this.ctx) this.wyjscie.gain.setTargetAtTime(this.poziom, this.ctx.currentTime, 0.02);
  }

  szum(ile) {
    if (this.ctx) this.szumGain.gain.setTargetAtTime(ile * 0.11, this.ctx.currentTime, 0.03);
  }

  #ton({ od, doo = od, czas, sila, typ = 'sine', kiedy = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + kiedy;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = typ;
    o.frequency.setValueAtTime(od, t);
    if (doo !== od) o.frequency.exponentialRampToValueAtTime(doo, t + czas);
    g.gain.setValueAtTime(sila, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + czas);
    o.connect(g).connect(this.wyjscie);
    o.start(t);
    o.stop(t + czas + 0.02);
  }

  #stuk({ czas, sila, dol, kiedy = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + kiedy;
    const z = c.createBufferSource();
    z.buffer = this.biel;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = dol;
    const g = c.createGain();
    g.gain.setValueAtTime(sila, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + czas);
    z.connect(f).connect(g).connect(this.wyjscie);
    z.start(t, Math.random());
    z.stop(t + czas + 0.02);
  }

  wlaczenie() {
    if (!this.ctx) return;
    this.#stuk({ czas: 0.05, sila: 0.5, dol: 3000 });
    this.#ton({ od: 95, doo: 42, czas: 0.32, sila: 0.5, kiedy: 0.03 });
  }

  wylaczenie() {
    if (!this.ctx) return;
    this.szum(0);
    this.#stuk({ czas: 0.05, sila: 0.45, dol: 2600 });
    this.#ton({ od: 1400, doo: 70, czas: 0.22, sila: 0.07 });
  }

  /** Klepnięcie w obudowę. */
  klep() {
    if (!this.ctx) return;
    this.#stuk({ czas: 0.16, sila: 1.1, dol: 420 });
    this.#ton({ od: 130, doo: 55, czas: 0.2, sila: 0.6 });
    this.#stuk({ czas: 0.05, sila: 0.18, dol: 5200, kiedy: 0.07 });
  }

  /** Mechanika magnetowidu. */
  magnetowid() {
    if (!this.ctx) return;
    this.#stuk({ czas: 0.05, sila: 0.4, dol: 1800 });
    this.#stuk({ czas: 0.08, sila: 0.3, dol: 900, kiedy: 0.16 });
    this.#ton({ od: 70, doo: 118, czas: 0.45, sila: 0.05, typ: 'triangle', kiedy: 0.2 });
  }

  /** Kontrolny 1 kHz, krótki, żeby nikogo nie obudzić. */
  tonKontrolny() {
    if (!this.ctx) return;
    this.#ton({ od: 1000, czas: 1.6, sila: 0.045 });
  }
}
