// Kanał 0: plansze informacyjne kablówki, 320×240, jak puszczane z Amigi w piwnicy bloku.
import { DNI, MIESIACA, OGLOSZENIA, KOMUNIKATY, PASEK, godzina, kiedySlownie } from './teksty.js';
import { spokojnie } from './efekty.js';

const W = 320;
const H = 240;
const GORA = 24; // belka z zegarem
const DOL = 216; // tu zaczyna się pasek z tekstem

// Font Unscii nie ma dolnego cudzysłowu, więc na tych planszach są zwykłe.
const plaski = (t) => t.replace(/[„”]/g, '"');

function plotno() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')];
}

// Kolor z palety 4096 (po cztery bity na składową).
const amiga = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(15, Math.round(x))).toString(16)).join('');

function napis(g, t, x, y, kolor, { skala = 1, do: wyrownaj = 'left' } = {}) {
  g.font = `${16 * skala}px Unscii, monospace`;
  g.textAlign = wyrownaj;
  g.fillStyle = '#000';
  g.fillText(t, x + skala, y + skala);
  g.fillStyle = kolor;
  g.fillText(t, x, y);
}

function zawin(tekst, znakow) {
  const wiersze = [''];
  for (const slowo of plaski(tekst).split(' ')) {
    const proba = (wiersze.at(-1) + ' ' + slowo).trim();
    if (proba.length > znakow && wiersze.at(-1)) wiersze.push(slowo);
    else wiersze[wiersze.length - 1] = proba;
  }
  return wiersze;
}
const utnij = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

const TLA = {
  granat: [[0, 0, 5], [3, 1, 9], [9, 2, 8]],
  morski: [[0, 2, 4], [0, 6, 7], [1, 3, 9]],
  bordo: [[4, 0, 1], [9, 1, 2], [3, 0, 5]],
  zielen: [[0, 2, 1], [1, 6, 3], [0, 3, 5]],
};

function namalujTlo(nazwa) {
  const [c, g] = plotno();
  const p = TLA[nazwa];
  for (let y = 0; y < H; y += 2) {
    const x = (y / H) * (p.length - 1);
    const i = Math.min(p.length - 2, Math.floor(x));
    const f = x - i;
    g.fillStyle = amiga(...p[i].map((v, k) => v + (p[i + 1][k] - v) * f));
    g.fillRect(0, y, W, 2);
  }
  return c;
}

function naglowek(g, tekst, kolor) {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(16, 34, W - 32, 22);
  g.fillStyle = kolor;
  g.fillRect(16, 34, 4, 22);
  napis(g, tekst, 28, 50, kolor);
}

export class KanalInfo {
  /** @param {{teraz:()=>{nr:number,nazwa:string,tytul:string}[], imieniny:(d:Date)=>string, przedLaty:(d:Date)=>any[]}} zrodla */
  constructor(cel, zrodla) {
    this.cel = cel;
    cel.width = W;
    cel.height = H;
    this.g = cel.getContext('2d', { alpha: false });
    this.zrodla = zrodla;
    this.tla = {};
    this.klatka = 0;
    this.pasek = plaski(PASEK.join('  ***  ') + '  ***  ');
  }

  async start() {
    if (this.klatka) return;
    this.klatka = -1;
    await Promise.all(['16px Unscii', '56px Logo'].map((f) => document.fonts.load(f, 'KABLÓWKA'))).catch(() => {});
    if (this.klatka !== -1) return; // ktoś zdążył przełączyć
    this.kolejka = this.#program();
    this.scena = null;
    this.poprzednia = performance.now();
    this.x = W;
    const krok = (t) => {
      this.klatka = requestAnimationFrame(krok);
      this.#klatka(t);
    };
    this.klatka = requestAnimationFrame(krok);
  }

  stop() {
    if (this.klatka > 0) cancelAnimationFrame(this.klatka);
    this.klatka = 0;
  }

  *#program() {
    let o = Math.floor(Math.random() * OGLOSZENIA.length);
    let k = Math.floor(Math.random() * KOMUNIKATY.length);
    let strona = 0;
    for (;;) {
      yield this.#tytul();
      yield this.#teraz(strona++);
      yield this.#kartka('OGŁOSZENIA DROBNE', OGLOSZENIA[o++ % OGLOSZENIA.length], 'granat', '#fd4');
      yield this.#teraz(strona++);
      yield this.#kartka('KOMUNIKAT ADMINISTRACJI', KOMUNIKATY[k++ % KOMUNIKATY.length], 'bordo', '#fa8');
      yield this.#teraz(strona++);
      yield this.#kartka('OGŁOSZENIA DROBNE', OGLOSZENIA[o++ % OGLOSZENIA.length], 'zielen', '#cf6');
      const rocznice = this.#rocznice();
      if (rocznice) yield rocznice;
    }
  }

  #tytul() {
    const [c, g] = plotno();
    const d = new Date();
    g.font = '56px Logo, sans-serif';
    g.textAlign = 'center';
    const chrom = g.createLinearGradient(0, 60, 0, 112);
    [[0, '#fff'], [0.46, '#8bf'], [0.5, '#124'], [0.56, '#fb6'], [1, '#ffd']].forEach(([x, k]) => chrom.addColorStop(x, k));
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#002';
    g.strokeText('KABLÓWKA', W / 2, 106, 292);
    g.fillStyle = chrom;
    g.fillText('KABLÓWKA', W / 2, 106, 292);
    napis(g, `${DNI[d.getDay()]}, ${d.getDate()} ${MIESIACA[d.getMonth()]}`, W / 2, 148, '#fff', { do: 'center' });
    const im = this.zrodla.imieniny(d);
    napis(g, `Imieniny: ${im}`, W / 2, 172, '#fd4', { do: 'center' });
    napis(g, 'Kanał informacyjny', W / 2, 200, '#8df', { do: 'center' });
    return { warstwa: c, tlo: 'granat', czas: 9000, belki: true };
  }

  #teraz(strona) {
    const [c, g] = plotno();
    const lista = this.zrodla.teraz();
    const naStronie = 5;
    const stron = Math.ceil(lista.length / naStronie);
    const s = strona % stron;
    naglowek(g, 'TERAZ W KABLÓWCE', '#8ff');
    lista.slice(s * naStronie, (s + 1) * naStronie).forEach((k, i) => {
      const y = 74 + i * 31;
      napis(g, String(k.nr).padStart(2, ' '), 16, y, '#fd4');
      napis(g, k.nazwa, 40, y, '#fff');
      napis(g, plaski(utnij(k.tytul, 32)), 40, y + 14, '#9cf');
    });
    return { warstwa: c, tlo: 'morski', czas: 11000 };
  }

  #kartka(tytul, tekst, tlo, kolor) {
    const [c, g] = plotno();
    naglowek(g, tytul, kolor);
    const wiersze = zawin(tekst, 34);
    const y0 = 128 - (wiersze.length * 22) / 2 + 16;
    wiersze.forEach((w, i) => napis(g, w, W / 2, Math.round(y0 + i * 22), '#fff', { do: 'center' }));
    return { warstwa: c, tlo, czas: 6500 + tekst.length * 38 };
  }

  #rocznice() {
    const lista = this.zrodla.przedLaty(new Date()).slice(0, 4);
    if (!lista.length) return null;
    const [c, g] = plotno();
    naglowek(g, 'W TYCH DNIACH, PRZED LATY', '#fc6');
    lista.forEach((r, i) => {
      const y = 78 + i * 36;
      napis(g, `${kiedySlownie(r.kiedy)}${r.stacja ? ', ' + r.stacja : ''}`, 24, y, '#fc6');
      napis(g, plaski(utnij(r.tytul, 35)), 24, y + 15, '#fff');
    });
    return { warstwa: c, tlo: 'bordo', czas: 11000 };
  }

  #klatka(t) {
    const { g } = this;
    const dt = Math.min(100, t - this.poprzednia);
    this.poprzednia = t;

    if (!this.scena || t - this.scena.od > this.scena.czas) {
      this.poprzedniaScena = this.scena;
      this.scena = { ...this.kolejka.next().value, od: t };
    }
    const s = this.scena;
    const wiek = t - s.od;
    this.tla[s.tlo] ??= namalujTlo(s.tlo);
    g.drawImage(this.tla[s.tlo], 0, 0);
    if (s.belki) this.#belki(t);

    // Napisy wjeżdżają paskami od lewej, tak samo znikają.
    const wejscie = spokojnie.matches ? 1 : Math.min(1, wiek / 700);
    const wyjscie = spokojnie.matches ? 0 : Math.max(0, (wiek - s.czas + 450) / 450);
    if (wejscie >= 1 && wyjscie <= 0) g.drawImage(s.warstwa, 0, 0);
    else {
      for (let i = 0; i < H / 8; i++) {
        const opoznienie = (i / (H / 8)) * 0.45;
        const szer = Math.round(W * Math.max(0, Math.min(1, (wejscie - opoznienie) / 0.55)));
        const x = Math.round(W * Math.max(0, Math.min(1, (wyjscie - opoznienie) / 0.55)));
        if (szer > x) g.drawImage(s.warstwa, x, i * 8, szer - x, 8, x, i * 8, szer - x, 8);
      }
    }

    // belka górna
    g.fillStyle = '#003';
    g.fillRect(0, 0, W, GORA - 2);
    g.fillStyle = '#48c';
    g.fillRect(0, GORA - 2, W, 2);
    napis(g, 'KABLÓWKA 90', 12, 16, '#fff');
    napis(g, godzina(new Date()), W - 12, 16, '#fd4', { do: 'right' });

    // pasek dolny
    g.fillStyle = '#003';
    g.fillRect(0, DOL, W, H - DOL);
    g.fillStyle = '#48c';
    g.fillRect(0, DOL, W, 1);
    if (spokojnie.matches) {
      napis(g, plaski(PASEK[Math.floor(t / 6000) % PASEK.length]).slice(0, 38), W / 2, DOL + 17, '#fff', { do: 'center' });
    } else {
      this.x -= dt * 0.062;
      const dl = this.pasek.length * 8;
      if (this.x < -dl) this.x += dl;
      const x = Math.round(this.x);
      g.save();
      g.beginPath();
      g.rect(0, DOL + 1, W, H - DOL);
      g.clip();
      for (let p = x; p < W; p += dl) napis(g, this.pasek, p, DOL + 17, '#ff8');
      g.restore();
    }
  }

  #belki(t) {
    const { g } = this;
    const faza = spokojnie.matches ? 0 : t / 900;
    const kolory = [[15, 4, 2], [15, 10, 1], [3, 12, 4], [2, 9, 15], [12, 4, 14]];
    kolory.forEach((k, i) => {
      const y = Math.round(120 + Math.sin(faza + i * 0.55) * 74);
      for (let j = 0; j < 12; j++) {
        const jasnosc = Math.sin(((j + 0.5) / 12) * Math.PI);
        g.fillStyle = amiga(...k.map((v) => v * jasnosc));
        g.fillRect(0, y + j, W, 1);
      }
    });
  }
}
