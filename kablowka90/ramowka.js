// Ramówka „na żywo”. Kanał to pętla nagrań, a co leci, wynika z zegara:
// kto o tej samej porze włączy ten sam kanał, zobaczy to samo miejsce tego samego nagrania.
// Każdy obieg pętli jest tasowany od nowa, ale zawsze tak samo dla danego numeru obiegu.

export const DOMYSLNA_DLUGOSC = 300; // s, gdy długość nagrania jest nieznana

function skrot(tekst) {
  let h = 2166136261;
  for (let i = 0; i < tekst.length; i++) h = Math.imul(h ^ tekst.charCodeAt(i), 16777619);
  return h >>> 0;
}

function losowe(ziarno) {
  let s = ziarno >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Ramowka {
  /** @param {string} klucz  @param {{id:string, dl:number}[]} pozycje */
  constructor(klucz, pozycje) {
    this.klucz = klucz;
    this.pozycje = pozycje.map((p) => ({ ...p, dl: p.dl > 0 ? p.dl : DOMYSLNA_DLUGOSC }));
    this.suma = this.pozycje.reduce((a, p) => a + p.dl, 0);
    this.przesuniecie = this.suma ? skrot(klucz) % this.suma : 0;
    this.pamiec = new Map();
  }

  #potasowane(cykl) {
    const n = this.pozycje.length;
    const k = [...Array(n).keys()];
    if (n < 3) return k;
    const los = losowe(skrot(`${this.klucz}/${cykl}`));
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(los() * (i + 1));
      [k[i], k[j]] = [k[j], k[i]];
    }
    return k;
  }

  // Kolejność w obiegu. To, co leciało pod koniec poprzedniego, nie może wrócić zaraz na początku:
  // takie nagrania zamieniamy miejscami z czymś ze środka. Końcówki obiegu nie ruszamy,
  // dzięki temu wystarczy znać samo tasowanie poprzedniego obiegu, bez cofania się dalej.
  #kolejnosc(cykl) {
    let k = this.pamiec.get(cykl);
    if (k) return k;
    k = this.#potasowane(cykl);
    const n = k.length;
    const m = Math.floor(n / 3);
    if (m > 0) {
      const swieze = new Set(this.#potasowane(cykl - 1).slice(n - m));
      let j = m;
      for (let i = 0; i < m; i++) {
        if (!swieze.has(k[i])) continue;
        while (swieze.has(k[j])) j++;
        [k[i], k[j]] = [k[j], k[i]];
        j++;
      }
    }
    if (this.pamiec.size > 24) this.pamiec.clear();
    this.pamiec.set(cykl, k);
    return k;
  }

  /** Co leci w chwili t (sekundy od 1970). @returns {{id:string, dl:number, start:number, koniec:number}|null} */
  wChwili(t) {
    if (!this.suma) return null;
    const x = t + this.przesuniecie;
    const cykl = Math.floor(x / this.suma);
    let start = cykl * this.suma - this.przesuniecie;
    for (const i of this.#kolejnosc(cykl)) {
      const p = this.pozycje[i];
      if (t < start + p.dl) return { ...p, start, koniec: start + p.dl };
      start += p.dl;
    }
    return this.wChwili(t + 1e-3); // zaokrąglenie na samym końcu obiegu
  }

  nastepny(slot) {
    return this.wChwili(slot.koniec + 1e-3);
  }

  /** Kolejne pozycje od chwili t, razem z tą, która trwa. */
  od(t, ile) {
    const lista = [];
    let s = this.wChwili(t);
    while (s && lista.length < ile) {
      lista.push(s);
      s = this.nastepny(s);
    }
    return lista;
  }
}
