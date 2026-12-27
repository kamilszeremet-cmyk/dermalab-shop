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

function potasuj(lista, los) {
  const w = [...lista];
  for (let i = w.length - 1; i > 0; i--) {
    const j = Math.floor(los() * (i + 1));
    [w[i], w[j]] = [w[j], w[i]];
  }
  return w;
}

export class Ramowka {
  /**
   * @param {string} klucz
   * @param {{id:string, dl:number, dalej?:boolean}[]} pozycje  dalej = następna część poprzedniej pozycji, leci zaraz po niej
   */
  constructor(klucz, pozycje) {
    this.klucz = klucz;
    this.pozycje = pozycje.map((p) => ({ ...p, dl: p.dl > 0 ? p.dl : DOMYSLNA_DLUGOSC }));
    this.suma = this.pozycje.reduce((a, p) => a + p.dl, 0);
    this.przesuniecie = this.suma ? skrot(klucz) % this.suma : 0;
    this.polowy = this.#polowy();
    // Przy kilku nagraniach tasowanie tylko skracałoby przerwy między powtórkami, więc kolejność jest stała.
    this.staly = this.polowy[0].bloki.length + this.polowy[1].bloki.length < 6;
    this.pamiec = new Map();
  }

  // Obieg składa się z dwóch połówek o zbliżonym czasie. Najpierw leci pierwsza, potem druga, każda tasowana osobno.
  // Dzięki temu między dwiema emisjami tego samego nagrania zawsze mija cała druga połówka.
  // Części jednej całości siedzą w jednym bloku i lecą po kolei.
  #polowy() {
    const bloki = [];
    this.pozycje.forEach((p, i) => {
      if (!p.dalej || !i) bloki.push({ dl: 0, numery: [] });
      bloki.at(-1).numery.push(i);
      bloki.at(-1).dl += p.dl;
    });
    const polowy = [{ dl: 0, bloki: [] }, { dl: 0, bloki: [] }];
    for (const blok of bloki.sort((a, b) => b.dl - a.dl)) {
      const p = polowy[0].dl <= polowy[1].dl ? polowy[0] : polowy[1];
      p.bloki.push(blok.numery);
      p.dl += blok.dl;
    }
    return polowy;
  }

  /** Numery pozycji w kolejności nadawania w danym obiegu. */
  #kolejnosc(cykl) {
    let k = this.pamiec.get(cykl);
    if (!k) {
      const los = losowe(skrot(`${this.klucz}/${this.staly ? 'stale' : cykl}`));
      k = this.polowy.flatMap((p) => potasuj(p.bloki, los)).flat();
      if (this.pamiec.size > 24) this.pamiec.clear();
      this.pamiec.set(cykl, k);
    }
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
