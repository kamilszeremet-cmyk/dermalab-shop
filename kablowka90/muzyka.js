// Muzyczka kanału informacyjnego: 16 taktów w stylu modułów z Amigi, liczona na miejscu.
// Cztery ścieżki (melodia, arpeggio, bas, perkusja), 22 kHz, 8 bitów, stereo „lewo-prawo”.

const F = 22050;
const TEMPO = 112;
const S = 60 / TEMPO / 4; // szesnastka w sekundach
const TAKTY = 16;

const POLTONY = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(nuta) {
  const [, n, k, o] = nuta.match(/^([A-G])(#?)(\d)$/);
  return 440 * 2 ** ((POLTONY[n] + (k ? 1 : 0) + (+o + 1) * 12 - 69) / 12);
}

const AKORDY = {
  Am: ['A4', 'C5', 'E5'], F: ['A4', 'C5', 'F5'], C: ['G4', 'C5', 'E5'], G: ['G4', 'B4', 'D5'],
  Em: ['G4', 'B4', 'E5'], Dm: ['A4', 'D5', 'F5'], E: ['G#4', 'B4', 'E5'],
};
const BAS = { Am: 'A2', F: 'F2', C: 'C3', G: 'G2', Em: 'E2', Dm: 'D3', E: 'E2' };
const PRZEBIEG = 'Am F C G Am F G Em F G Am C Dm F E E'.split(' ');

// po osiem ósemek na takt; „-” trzyma nutę, „.” to cisza
const MELODIA = [
  'E5 - - D5 C5 - A4 -', 'C5 - - A4 F4 - A4 -', 'G4 - - C5 E5 - D5 C5', 'D5 - - - B4 - G4 -',
  'E5 - - D5 C5 - E5 -', 'F5 - - E5 C5 - A4 -', 'B4 - C5 D5 - - B4 -', 'E4 - G4 B4 - - . .',
  'A4 - C5 - F5 - E5 C5', 'D5 - - B4 G4 - B4 D5', 'E5 - - - C5 - E5 A5', 'G5 - - E5 C5 - - -',
  'F5 - E5 D5 - - A4 D5', 'C5 - - A4 F4 - A4 C5', 'B4 - - - G#4 - B4 -', 'E5 - D5 B4 G#4 - . .',
].join(' ').split(' ');

// Liczenie w kawałkach, żeby telefon nie stanął w miejscu na sekundę.
const oddech = () => new Promise((r) => setTimeout(r));

async function skomponuj() {
  const n = Math.round(TAKTY * 16 * S * F);
  const lewy = new Float32Array(n);
  const prawy = new Float32Array(n);

  // Dokłada dźwięk od chwili `od`; ogon zawija się na początek, więc pętla nie ma szwu.
  function dodaj(od, czas, panorama, probka) {
    const start = Math.round(od * F);
    const ile = Math.round(czas * F);
    for (let i = 0; i < ile; i++) {
      const v = probka(i / F, i);
      const j = (start + i) % n;
      lewy[j] += v * (1 - panorama);
      prawy[j] += v * panorama;
    }
  }
  const prostokat = (faza, wypelnienie) => (faza % 1 < wypelnienie ? 1 : -1);

  // melodia z echem
  for (let i = 0; i < MELODIA.length; i++) {
    if (MELODIA[i] === '-' || MELODIA[i] === '.') continue;
    let dl = 1;
    while (MELODIA[i + dl] === '-') dl++;
    await oddech();
    const f = hz(MELODIA[i]);
    const czas = dl * 2 * S;
    for (const [op, sila, pan] of [[0, 0.2, 0.36], [3 * S, 0.075, 0.74], [6 * S, 0.03, 0.3]]) {
      let faza = 0;
      dodaj(i * 2 * S + op, czas * 0.96, pan, (t) => {
        const drzenie = t > 0.18 ? 1 + 0.006 * Math.sin((t - 0.18) * 36) : 1;
        faza += (f * drzenie) / F;
        const obwiednia = Math.min(1, t / 0.006) * (0.55 + 0.45 * Math.exp(-t * 5)) * Math.min(1, (czas * 0.96 - t) / 0.02);
        return prostokat(faza, 0.42 + 0.1 * Math.sin(t * 2.4)) * obwiednia * sila;
      });
    }
  }

  for (const [takt, akord] of PRZEBIEG.entries()) {
    await oddech();
    const t0 = takt * 16 * S;
    const nuty = AKORDY[akord].map(hz);
    // arpeggio: trzy nuty na zmianę co 1/50 s, bo kanały były tylko cztery
    for (const kr of [0, 3, 6, 8, 11, 14]) {
      let faza = 0;
      dodaj(t0 + kr * S, 2.6 * S, 0.68, (t) => {
        faza += nuty[Math.floor(t * 50) % 3] / F;
        return prostokat(faza, 0.25) * 0.062 * Math.exp(-t * 6);
      });
    }
    // bas
    const b = hz(BAS[akord]);
    [[0, 1], [3, 1], [4, 2], [8, 1], [10, 1.5], [12, 2], [14, 1]].forEach(([kr, mnoznik]) => {
      let faza = 0;
      let pop = 0;
      dodaj(t0 + kr * S, 1.8 * S, 0.42, (t) => {
        faza += (b * mnoznik) / F;
        const pila = 2 * (faza % 1) - 1;
        pop += (pila - pop) * 0.16; // przytłumione
        return pop * 0.34 * Math.min(1, t / 0.004) * Math.exp(-t * 4.5);
      });
    });
    // perkusja
    for (let cw = 0; cw < 4; cw++) {
      if (cw % 2 === 0) {
        let faza = 0;
        dodaj(t0 + cw * 4 * S, 0.16, 0.5, (t) => {
          faza += (48 + 110 * Math.exp(-t * 34)) / F;
          return Math.sin(faza * 2 * Math.PI) * 0.42 * Math.exp(-t * 17);
        });
      } else {
        dodaj(t0 + cw * 4 * S, 0.14, 0.56, (t) =>
          ((Math.random() * 2 - 1) * 0.17 + Math.sin(t * 2 * Math.PI * 190) * 0.12) * Math.exp(-t * 24));
      }
      let pop = 0;
      for (const kr of [0, 2, 3]) {
        dodaj(t0 + (cw * 4 + kr) * S, 0.035, 0.6, (t) => {
          const x = Math.random() * 2 - 1;
          const v = x - pop; // zostają same wysokie
          pop = x;
          return v * (kr === 2 ? 0.05 : 0.028) * Math.exp(-t * 90);
        });
      }
    }
  }

  let szczyt = 0;
  for (let i = 0; i < n; i++) szczyt = Math.max(szczyt, Math.abs(lewy[i]), Math.abs(prawy[i]));
  const wzmocnienie = 0.92 / szczyt;
  for (const k of [lewy, prawy]) {
    for (let i = 0; i < n; i++) k[i] = Math.round(k[i] * wzmocnienie * 127) / 127;
  }
  return [lewy, prawy];
}

let gotowy = null;

function przygotuj(ctx) {
  gotowy ??= skomponuj().then(([l, p]) => {
    const b = ctx.createBuffer(2, l.length, F);
    b.copyToChannel(l, 0);
    b.copyToChannel(p, 1);
    return b;
  });
  return gotowy;
}

/** Gra w kółko do wywołania stop(). */
export function grajMuzyczke(ctx, wyjscie) {
  let zrodlo = null;
  let koniec = false;
  const g = ctx.createGain();
  g.gain.value = 0;
  const filtr = ctx.createBiquadFilter(); // przytłumione góry, jak z głośnika w telewizorze
  filtr.type = 'lowpass';
  filtr.frequency.value = 5200;
  filtr.connect(g).connect(wyjscie);
  przygotuj(ctx).then((bufor) => {
    if (koniec) return;
    zrodlo = ctx.createBufferSource();
    zrodlo.buffer = bufor;
    zrodlo.loop = true;
    zrodlo.connect(filtr);
    g.gain.setTargetAtTime(0.42, ctx.currentTime, 0.15);
    zrodlo.start();
  });
  return {
    stop() {
      koniec = true;
      if (!zrodlo) return;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      zrodlo.stop(ctx.currentTime + 0.2);
    },
  };
}

export { skomponuj, F as CZESTOTLIWOSC };
