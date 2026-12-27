// Składa nagrania w kanały: lista stacji, roczniki 90–99 i ramówka każdego kanału.
import { NAGRANIA, KANALY } from './kanaly.js';
import { Ramowka } from './ramowka.js';

const TRZY_DNI = 3 * 24 * 3600 * 1000;

// Nagrania, które YouTube skasował albo zablokował, pamiętamy przez trzy dni i nie wpuszczamy do ramówki.
function wczytajMartwe() {
  try {
    const zapis = JSON.parse(localStorage.getItem('kablowka90.martwe') || '{}');
    return Object.fromEntries(Object.entries(zapis).filter(([, t]) => Date.now() - t < TRZY_DNI));
  } catch {
    return {};
  }
}
const martwe = wczytajMartwe();
const martweNaStarcie = new Set(Object.keys(martwe));

export const czyMartwe = (id) => id in martwe;
export function oznaczMartwe(id) {
  martwe[id] = Date.now();
  try { localStorage.setItem('kablowka90.martwe', JSON.stringify(martwe)); } catch { /* tryb prywatny */ }
}

export function nagranie(id) {
  const [kiedy, stacja, tytul, dl, kadr, autor] = NAGRANIA[id];
  return { id, kiedy, stacja, tytul, dl, kadr, autor };
}

// Lista nagrań kanału to „A B+C D”: B i C są częściami jednej całości i lecą po kolei.
const bloki = (id) => id.trim().split(/\s+/);

class Kanal {
  constructor({ nr, nazwa, opis, grupa, tag, id }) {
    Object.assign(this, { nr, nazwa, opis, grupa, tag });
    const wszystkie = bloki(id).map((b) => b.split('+'));
    const zywe = wszystkie.map((b) => b.filter((i) => !martweNaStarcie.has(i))).filter((b) => b.length);
    this.bloki = zywe.length ? zywe : wszystkie;
    this.id = this.bloki.flat();
  }

  get ramowka() {
    this._ramowka ??= new Ramowka(
      `kanał ${this.nr}`,
      this.bloki.flatMap((b) => b.map((id, i) => ({ id, dl: NAGRANIA[id][3], dalej: i > 0 }))),
    );
    return this._ramowka;
  }

  /** Co leci teraz (albo w chwili t, w sekundach). */
  teraz(t = Date.now() / 1000) {
    const slot = this.ramowka.wChwili(t);
    return slot && { ...nagranie(slot.id), slot };
  }
}

// Roczniki: te same nagrania ułożone latami. Z jednego kanału bierzemy najwyżej dwa dłuższe niż pół godziny,
// inaczej rok 1991 byłby prawie samym kabaretem.
const roczniki = [];
for (let rok = 1990; rok <= 1999; rok++) {
  const id = new Set();
  const wziete = new Set();
  for (const kanal of KANALY) {
    let dlugie = 0;
    for (const blok of bloki(kanal.id)) {
      const czesci = blok.split('+');
      if (wziete.has(czesci[0]) || !NAGRANIA[czesci[0]][0].startsWith(String(rok))) continue;
      wziete.add(czesci[0]);
      if (czesci.some((i) => NAGRANIA[i][3] > 1800) && ++dlugie > 2) continue;
      id.add(blok);
    }
  }
  if (id.size > 1) {
    roczniki.push({ nr: rok - 1900, nazwa: `Rok ${rok}`, opis: `Co się nagrało w ${rok}`, grupa: 'Roczniki', tag: '', id: [...id].join(' ') });
  }
}

const INFO = { nr: 0, nazwa: 'Kablówka 90', opis: 'Kanał informacyjny', grupa: 'Stacje', tag: '', info: true, id: [] };

/** nr → kanał, w kolejności numerów */
export const kanaly = new Map(
  [INFO, ...[...KANALY, ...roczniki].map((k) => new Kanal(k))].map((k) => [k.nr, k]),
);
export const numery = [...kanaly.keys()].sort((a, b) => a - b);
export const grupy = [...new Set([...kanaly.values()].map((k) => k.grupa))];

export function sasiedni(nr, krok) {
  if (krok > 0) return numery.find((n) => n > nr) ?? numery[0];
  return numery.findLast((n) => n < nr) ?? numery.at(-1);
}

/** Następny kanał o danym znaczniku (kolorowe guziki pilota), licząc od bieżącego. */
export function nastepnyZeZnacznikiem(tag, nr) {
  const pasuje = numery.filter((n) => kanaly.get(n).tag === tag);
  return pasuje.find((n) => n > nr) ?? pasuje[0];
}

/** Nagrania z datą dzienną w promieniu kilku dni od podanej (rok nieważny). */
export function przedLaty(d, promien = 3) {
  const dzien = (m, dd) => Date.UTC(2000, m - 1, dd) / 864e5;
  const dzis = dzien(d.getMonth() + 1, d.getDate());
  return Object.keys(NAGRANIA)
    .filter((i) => NAGRANIA[i][0].length === 10 && !czyMartwe(i))
    .map((i) => {
      const [, m, dd] = NAGRANIA[i][0].split('-').map(Number);
      let roznica = dzien(m, dd) - dzis;
      if (roznica > 183) roznica -= 366;
      if (roznica < -183) roznica += 366;
      return { ...nagranie(i), roznica };
    })
    .filter((r) => Math.abs(r.roznica) <= promien)
    .sort((a, b) => Math.abs(a.roznica) - Math.abs(b.roznica) || a.kiedy.localeCompare(b.kiedy));
}

/** Kanał, na którym nagranie można znaleźć (pierwszy z brzegu, roczniki na końcu). */
export function kanalNagrania(id) {
  return numery.map((n) => kanaly.get(n)).find((k) => k.id.includes(id));
}
