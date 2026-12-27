// Kablogazeta: telegazeta 40×25 znaków. Numery stron działają, kolorowe guziki też.
import { DNI_SKROT, MIESIAC_SKROT, OGLOSZENIA, KOMUNIKATY, zegar, godzina, kiedySlownie } from './teksty.js';
import { spokojnie } from './efekty.js';

const KOL = 40;
const WIER = 25;

/* ---------- mozaika: znaki 2×3 punkty ---------- */

const LITERY = {
  K: ['XX..XX', 'XX..XX', 'XX.XX.', 'XXXX..', 'XXX...', 'XXXX..', 'XX.XX.', 'XX..XX', 'XX..XX'],
  A: ['.XXXX.', 'XXXXXX', 'XX..XX', 'XX..XX', 'XXXXXX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX'],
  B: ['XXXXX.', 'XXXXXX', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX..XX', 'XX..XX', 'XXXXXX', 'XXXXX.'],
  L: ['XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XXXXXX', 'XXXXXX'],
  O: ['.XXXX.', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXXX', '.XXXX.'],
  G: ['.XXXXX', 'XXXXXX', 'XX....', 'XX....', 'XX.XXX', 'XX..XX', 'XX..XX', 'XXXXXX', '.XXXXX'],
  Z: ['XXXXXX', 'XXXXXX', '....XX', '...XX.', '..XX..', '.XX...', 'XX....', 'XXXXXX', 'XXXXXX'],
  E: ['XXXXXX', 'XXXXXX', 'XX....', 'XX....', 'XXXXX.', 'XX....', 'XX....', 'XXXXXX', 'XXXXXX'],
  T: ['XXXXXX', 'XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
};
const LOGO = LITERY.K.map((_, w) => [...'KABLOGAZETA'].map((l) => LITERY[l][w]).join('.'));

const MALUCH = [
  '..............XXXXXXXXXXXX..............',
  '............XXX....XX....XXX............',
  '...........XX......XX......XX...........',
  '..........XX.......XX.......XX..........',
  '.........XX........XX........XXX........',
  '.....XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX....',
  '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX..',
  '..XXXXXXXXXXXXXXXXXXX..XXXXXXXXXXXXXXXX.',
  '..XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.',
  '..XXXXX....XXXXXXXXXXXXXXXXXXX....XXXXX.',
  '..XXXX.XXXX.XXXXXXXXXXXXXXXXX.XXXX.XXXX.',
  '......XXXXXX.................XXXXXX.....',
  '......XX..XX.................XX..XX.....',
  '......XXXXXX.................XXXXXX.....',
  '.......XXXX...................XXXX......',
];

function znakMozaiki(v) {
  if (v === 0) return ' ';
  if (v === 63) return '█';
  if (v === 21) return '▌';
  if (v === 42) return '▐';
  return String.fromCodePoint(0x1fb00 + v - 1 - (v > 21 ? 1 : 0) - (v > 42 ? 1 : 0));
}

function mozaika(wzor) {
  const wynik = [];
  for (let y = 0; y < wzor.length; y += 3) {
    let w = '';
    for (let x = 0; x < wzor[0].length; x += 2) {
      let v = 0;
      for (let b = 0; b < 6; b++) if (wzor[y + (b >> 1)]?.[x + (b & 1)] === 'X') v |= 1 << b;
      w += znakMozaiki(v);
    }
    wynik.push(w);
  }
  return wynik;
}

/* ---------- kartka ---------- */

// Kolory jak w prawdziwym teletekście: k czarny, r, g, y, b, m, c, w.
class Kartka {
  constructor() {
    this.pola = Array.from({ length: WIER }, () => Array.from({ length: KOL }, () => ({ z: ' ', f: 'w', b: 'k', l: null, d: false })));
  }

  tlo(w, b, od = 0, doo = KOL) {
    for (let k = od; k < doo; k++) this.pola[w][k].b = b;
    return this;
  }

  pisz(w, k, tekst, f = 'w', b) {
    for (const z of tekst) {
      if (k >= KOL) break;
      const p = this.pola[w][k++];
      p.z = z;
      p.f = f;
      if (b) p.b = b;
    }
    return k;
  }

  srodek(w, tekst, f, b) {
    return this.pisz(w, Math.floor((KOL - tekst.length) / 2), tekst, f, b);
  }

  /** Nagłówek podwójnej wysokości, zajmuje wiersze w i w+1. */
  tytul(w, tekst, f = 'y', b = 'b') {
    this.tlo(w, b).tlo(w + 1, b);
    this.pisz(w, 1, tekst, f);
    for (let k = 0; k < KOL; k++) this.pola[w][k].d = true;
    return w + 3;
  }

  akapit(w, k, szer, tekst, f) {
    let linia = '';
    for (const slowo of tekst.split(' ')) {
      if (linia && (linia + ' ' + slowo).length > szer) {
        this.pisz(w++, k, linia, f);
        linia = slowo;
      } else linia = linia ? linia + ' ' + slowo : slowo;
    }
    this.pisz(w++, k, linia, f);
    return w;
  }

  link(w, od, doo, cel) {
    for (let k = od; k < doo; k++) this.pola[w][k].l = cel;
    return this;
  }

  /** Pozycja spisu: „Tytuł ......... 110”, klikalna w całej szerokości. */
  pozycja(w, tekst, nr, f = 'w') {
    this.pisz(w, 2, tekst, f);
    const od = 3 + tekst.length;
    this.pisz(w, od, '.'.repeat(Math.max(0, 34 - od)), 'b');
    this.pisz(w, 35, String(nr), 'y');
    return this.link(w, 1, KOL - 1, { strona: nr });
  }
}

const utnij = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

/* ---------- strony ---------- */

export class Telegazeta {
  /**
   * @param {HTMLElement} el
   * @param {{kanaly:Map<number,any>, numery:number[], imieniny:(d:Date)=>string, przedLaty:(d:Date)=>any[], kanalNagrania:(id:string)=>any,
   *          naKanal:(nr:number)=>void, odPoczatku:(nr:number, id:string)=>void, zamknij:()=>void, ileNagran:number}} most
   */
  constructor(el, most) {
    this.el = el;
    this.most = most;
    this.nr = 100;
    this.pod = 0;
    this.podstron = 1;
    this.wpis = '';
    this.otwarta = false;
    this.siatka = document.createElement('div');
    this.siatka.className = 'tg-siatka';
    el.append(this.siatka);
    this.siatka.addEventListener('click', (e) => {
      const cel = e.target.closest('[data-cel]');
      if (cel) this.#idz(JSON.parse(cel.dataset.cel));
    });
    new ResizeObserver(() => this.#skaluj()).observe(el);
  }

  #skaluj() {
    const { clientWidth: w, clientHeight: h } = this.el;
    if (w && h) this.siatka.style.transform = `scale(${w / 480}, ${h / 500})`; // 40×12 na 25×20
  }

  /** Wszystkie numery, pod którymi coś jest (do guzików CH+ i CH−). */
  get strony() {
    return [100, 110, 120, 200, 210, 300, 310, 400, 500, ...this.most.numery.filter((n) => n > 0).map((n) => 500 + n), 777];
  }

  otworz(nr = this.nr) {
    this.otwarta = true;
    this.el.hidden = false;
    this.#skaluj();
    this.wpis = '';
    this.idzDo(nr);
    clearInterval(this.tykanie);
    this.tykanie = setInterval(() => this.#tyk(), 1000);
  }

  zamknij() {
    this.otwarta = false;
    this.el.hidden = true;
    clearInterval(this.tykanie);
    clearInterval(this.mielenie);
  }

  cyfra(c) {
    if (this.wpis.length === 3) this.wpis = '';
    if (!this.wpis && (c === '0' || c === '9')) return; // strony są od 100 do 899
    this.wpis += c;
    if (this.wpis.length === 3) {
      const nr = +this.wpis;
      this.wpis = '';
      this.idzDo(nr);
    } else this.#numerWNaglowku(this.wpis.padEnd(3, '-'));
  }

  sasiednia(krok) {
    const s = this.strony;
    this.idzDo(krok > 0 ? s.find((n) => n > this.nr) ?? s[0] : s.findLast((n) => n < this.nr) ?? s.at(-1));
  }

  kolor(k) {
    this.idzDo({ r: 110, g: 200, y: 500, b: 100 }[k]);
  }

  losowa() {
    const s = this.strony;
    this.idzDo(s[Math.floor(Math.random() * s.length)]);
  }

  idzDo(nr) {
    this.nr = nr;
    this.pod = 0;
    this.odPodstrony = 0;
    clearInterval(this.mielenie);
    if (spokojnie.matches) return this.#pokaz();
    // Nadajnik nadaje strony po kolei, więc trzeba chwilę poczekać na swoją.
    let i = 0;
    const start = 100 + Math.floor(Math.random() * 600);
    this.#numerWNaglowku(String(start));
    this.mielenie = setInterval(() => {
      if (++i > 8) {
        clearInterval(this.mielenie);
        this.#pokaz();
      } else this.#numerWNaglowku(String(start + i * 7 + (i % 3)));
    }, 45);
  }

  #idz(cel) {
    if (cel.strona) this.idzDo(cel.strona);
    else if (cel.pod) this.#podstrona(1);
    else if (cel.id) this.most.odPoczatku(cel.kanal, cel.id);
    else if ('kanal' in cel) this.most.naKanal(cel.kanal);
    else if (cel.zamknij) this.most.zamknij();
  }

  #podstrona(krok) {
    this.pod = (this.pod + krok + this.podstron) % this.podstron;
    this.odPodstrony = 0;
    this.#pokaz();
  }

  #tyk() {
    const z = this.siatka.querySelector('.tg-zegar');
    if (z) z.textContent = zegar(new Date());
    this.odPodstrony = (this.odPodstrony || 0) + 1;
    if (this.odPodstrony >= 18 && this.podstron > 1 && !this.wpis) this.#podstrona(1);
    else if (this.odPodstrony % 30 === 0 && (this.nr === 110 || this.nr > 500)) this.#pokaz();
  }

  #numerWNaglowku(t) {
    const n = this.siatka.querySelector('.tg-numer');
    if (n) n.textContent = t;
  }

  /* ---------- treść ---------- */

  #pokaz() {
    const k = new Kartka();
    this.podstron = 1;
    const { nr } = this;
    if (nr === 100) this.#s100(k);
    else if (nr === 110) this.#s110(k);
    else if (nr === 120) this.#s120(k);
    else if (nr === 200) this.#lista(k, 'OGŁOSZENIA DROBNE', OGLOSZENIA, MALUCH);
    else if (nr === 210) this.#lista(k, 'KOMUNIKATY', KOMUNIKATY);
    else if (nr === 300) this.#s300(k);
    else if (nr === 310) this.#s310(k);
    else if (nr === 400) this.#s400(k);
    else if (nr === 500) this.#s500(k);
    else if (nr === 777) this.#s777(k);
    else if (nr > 500 && this.most.kanaly.has(nr - 500)) this.#program(k, this.most.kanaly.get(nr - 500));
    else this.#brak(k);
    this.#stopka(k);
    this.#rysuj(k);
  }

  #dzielNaPodstrony(lista, ile) {
    this.podstron = Math.max(1, Math.ceil(lista.length / ile));
    this.pod %= this.podstron;
    return lista.slice(this.pod * ile, (this.pod + 1) * ile);
  }

  #licznikPodstron(k, w = 22) {
    if (this.podstron < 2) return;
    const t = `${this.pod + 1}/${this.podstron} dalej →`;
    k.pisz(w, KOL - 1 - t.length, t, 'c');
    k.link(w, KOL - 2 - t.length, KOL, { pod: 1 });
  }

  #stopka(k) {
    [['Teraz', 'r', 'w', 110], ['Ogłosz.', 'g', 'k', 200], ['Program', 'y', 'k', 500], ['Spis', 'b', 'w', 100]].forEach(([t, b, f, nr], i) => {
      k.tlo(24, b, i * 10, i * 10 + 10);
      k.pisz(24, i * 10 + 1, t, f);
      k.link(24, i * 10, i * 10 + 10, { strona: nr });
    });
  }

  #s100(k) {
    for (let w = 1; w <= 5; w++) k.tlo(w, 'b');
    mozaika(LOGO).forEach((t, i) => k.pisz(2 + i, 1, t, i === 1 ? 'w' : 'y'));
    const d = new Date();
    const im = this.most.imieniny(d);
    k.srodek(7, utnij(`Imieniny: ${im}`, 38), 'c');
    k.pozycja(9, 'Teraz w telewizji', 110);
    k.pozycja(11, 'W tych dniach, przed laty', 120);
    k.pozycja(13, 'Program wszystkich kanałów', 500);
    k.pozycja(15, 'Ogłoszenia drobne', 200);
    k.pozycja(16, 'Komunikaty administracji', 210);
    k.pozycja(18, 'Pilot: który guzik od czego', 300);
    k.pozycja(19, 'Naprawa telewizora', 310);
    k.pozycja(20, 'O stronie', 400);
    k.pozycja(21, 'Napisy dla niesłyszących', 777);
    k.pisz(23, 2, 'Numer strony wpisz z pilota.', 'g');
  }

  #s110(k) {
    const w0 = k.tytul(1, 'TERAZ W TELEWIZJI');
    const lista = this.most.numery.filter((n) => n > 0);
    this.#dzielNaPodstrony(lista, 18).forEach((n, i) => {
      const kanal = this.most.kanaly.get(n);
      const t = kanal.teraz();
      const w = w0 + i;
      k.pisz(w, 1, String(n).padStart(2, ' '), 'y');
      k.pisz(w, 4, utnij(kanal.nazwa, 14), 'c');
      k.pisz(w, 19, utnij(t.tytul, 20), 'w');
      k.link(w, 0, KOL, { kanal: n });
    });
    this.#licznikPodstron(k);
  }

  #s120(k) {
    let w = k.tytul(1, 'W TYCH DNIACH, PRZED LATY', 'w', 'r');
    const lista = this.most.przedLaty(new Date());
    if (!lista.length) {
      k.akapit(w + 1, 2, 36, 'W tym tygodniu nikt nic nie nagrał. Pewnie skończyły się kasety.', 'w');
      return;
    }
    for (const r of this.#dzielNaPodstrony(lista, 6)) {
      const kanal = this.most.kanalNagrania(r.id);
      k.pisz(w, 2, kiedySlownie(r.kiedy), 'y');
      if (r.stacja) k.pisz(w, KOL - 2 - r.stacja.length, r.stacja, 'c');
      k.pisz(w + 1, 2, utnij(r.tytul, 36), 'w');
      k.link(w, 0, KOL, { kanal: kanal.nr, id: r.id }).link(w + 1, 0, KOL, { kanal: kanal.nr, id: r.id });
      w += 3;
    }
    k.pisz(22, 2, 'Dotknij, a puszczę', 'g');
    this.#licznikPodstron(k);
  }

  #lista(k, tytul, teksty, obrazek) {
    let w = k.tytul(1, tytul);
    const strony = [];
    const kolejka = [...teksty];
    if (obrazek) strony.push(kolejka.splice(0, 3)); // obok obrazka mieści się mniej
    while (kolejka.length) strony.push(kolejka.splice(0, 4));
    this.podstron = strony.length;
    this.pod %= this.podstron;
    if (obrazek && this.pod === 0) {
      mozaika(obrazek).forEach((t, i) => k.pisz(w + i, 10, t, 'r'));
      w += 6;
    }
    strony[this.pod].forEach((t, i) => {
      w = k.akapit(w, 2, 36, t, i % 2 ? 'c' : 'w') + 1;
    });
    this.#licznikPodstron(k);
  }

  #s300(k) {
    const w0 = k.tytul(1, 'PILOT');
    [
      ['CH+  CH-', 'kanał w górę, w dół'],
      ['VOL+ VOL-', 'głośniej, ciszej'],
      ['0-9', 'numer kanału albo strony'],
      ['TXT', 'telegazeta'],
      ['LOS', 'losowy kanał'],
      ['zZz', 'drzemka, od 15 do 90 min'],
      ['⇄', 'poprzedni kanał'],
    ].forEach(([g, o], i) => {
      k.pisz(w0 + i, 2, g.replace('⇄', '←→'), 'y');
      k.pisz(w0 + i, 13, o, 'w');
    });
    let w = w0 + 8;
    [['r', 'reklamy'], ['g', 'bajki i gry'], ['y', 'muzyka'], ['b', 'sport']].forEach(([b, o], i) => {
      const kol = i % 2 ? 21 : 2;
      const ww = w + Math.floor(i / 2);
      k.tlo(ww, b, kol, kol + 3);
      k.pisz(ww, kol + 4, o, 'w');
    });
    w += 3;
    k.pisz(w, 2, 'NA EKRANIE', 'c');
    k.pisz(w + 1, 2, 'Palcem w górę lub w dół: kanał.', 'w');
    k.pisz(w + 2, 2, 'W lewo lub w prawo: głośność.', 'w');
    k.pisz(w + 3, 2, 'Dotknięcie: co leci i skąd.', 'w');
    k.pisz(w + 4, 2, 'Dwa razy: cały ekran.', 'w');
    k.pisz(w + 6, 2, 'Klawiatura: strzałki, cyfry,', 'g');
    k.pisz(w + 7, 2, 'R los, M cisza, F ekran, T tekst.', 'g');
  }

  #s310(k) {
    let w = k.tytul(1, 'NAPRAWA TELEWIZORA', 'w', 'r');
    [
      'Poruszać anteną. Nie pomoże, ale widać zaangażowanie.',
      'Wyłączyć i włączyć.',
      'Walnąć otwartą dłonią w obudowę. Z boku, z wyczuciem.',
      'Zawołać ojca. Ojciec powtórzy punkt 3, tylko mocniej.',
      'Zapytać sąsiada, czy u niego też.',
    ].forEach((t, i) => {
      k.pisz(w, 2, `${i + 1}.`, 'y');
      w = k.akapit(w, 5, 33, t, 'w') + 1;
    });
    k.akapit(w, 2, 36, 'Punkty 2 i 3 działają naprawdę.', 'g');
  }

  #s400(k) {
    let w = k.tytul(1, 'O STRONIE');
    w = k.akapit(w, 2, 36, `${this.most.numery.length - 1} kanałów, ${this.most.ileNagran} nagrań z lat 90, zgranych przez ludzi z domowych kaset i wrzuconych na YouTube.`, 'w') + 1;
    w = k.akapit(w, 2, 36, 'Ramówka liczy się z zegara: o tej samej porze każdy widzi to samo.', 'c') + 1;
    w = k.akapit(w, 2, 36, 'Nagrania lecą prosto z YouTube. Prawa mają nadawcy i twórcy, a zasługi ci, którzy nie nagrali na tym wesela kuzyna.', 'w') + 1;
    w = k.akapit(w, 2, 36, 'Strona fanowska, nie jest związana z żadną z pokazywanych stacji.', 'y') + 1;
    k.akapit(w, 2, 36, 'Pomysł podpatrzony na cable99.live.', 'g');
  }

  #s500(k) {
    const w0 = k.tytul(1, 'PROGRAM KANAŁÓW', 'k', 'y');
    const lista = this.most.numery.filter((n) => n > 0);
    const strona = this.#dzielNaPodstrony(lista, 36);
    strona.forEach((n, i) => {
      const kol = i < 18 ? 0 : 20;
      const w = w0 + (i % 18);
      k.pisz(w, kol + 1, String(500 + n), 'y');
      k.pisz(w, kol + 5, utnij(this.most.kanaly.get(n).nazwa, 14), 'w');
      k.link(w, kol, kol + 20, { strona: 500 + n });
    });
    this.#licznikPodstron(k);
  }

  #program(k, kanal) {
    const w0 = k.tytul(1, utnij(`${kanal.nr} ${kanal.nazwa.toUpperCase()}`, 38), 'w', 'm');
    const teraz = Date.now() / 1000;
    kanal.ramowka.od(teraz, Math.min(16, Math.max(6, kanal.id.length))).forEach((slot, i) => {
      const r = this.most.nagranie(slot.id);
      const w = w0 + i;
      k.pisz(w, 1, godzina(new Date(slot.start * 1000)), i ? 'c' : 'g');
      k.pisz(w, 7, utnij(r.tytul, 28), i ? 'w' : 'g');
      if (r.kiedy) k.pisz(w, 36, `${r.kiedy.slice(2, 4)}`.padStart(3, "'"), 'y');
      k.link(w, 0, KOL, { kanal: kanal.nr, id: slot.id });
    });
    k.pisz(22, 1, 'Dotknij, a puszczę od początku', 'g');
    k.pisz(22, 33, ' WŁĄCZ', 'w', 'r');
    k.link(22, 32, KOL, { kanal: kanal.nr });
  }

  #s777(k) {
    k.tytul(1, 'NAPISY', 'y', 'b');
    k.srodek(8, 'NAPISY NIEDOSTĘPNE', 'w');
    k.akapit(11, 4, 32, 'Lektor czyta wszystkie role, łącznie z dziećmi i wybuchami.', 'c');
    k.srodek(16, 'Tłumaczenie i napisy: szwagier', 'y');
  }

  #brak(k) {
    k.srodek(8, `STRONA ${this.nr}`, 'y');
    k.srodek(10, 'NIE JEST NADAWANA', 'w');
    k.akapit(14, 5, 30, 'Można poczekać. W 1994 też się czekało i też nic z tego nie było.', 'c');
    k.srodek(19, 'Spis stron: 100', 'g');
    k.link(19, 8, 32, { strona: 100 });
  }

  /* ---------- rysowanie ---------- */

  #rysuj(k) {
    const d = new Date();
    const fragment = document.createDocumentFragment();

    const gora = document.createElement('div');
    gora.className = 'tg-w';
    const dodaj = (t, klasa) => {
      const s = document.createElement('span');
      s.textContent = t;
      s.className = klasa;
      gora.append(s);
    };
    dodaj(' ', 'f-w b-k');
    dodaj(String(this.nr), 'f-w b-k tg-numer');
    dodaj('  KABLOGAZETA  ', 'f-g b-k');
    dodaj(`${DNI_SKROT[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${MIESIAC_SKROT[d.getMonth()]}  `, 'f-w b-k');
    dodaj(zegar(d), 'f-y b-k tg-zegar');
    fragment.append(gora);

    for (let w = 1; w < WIER; w++) {
      const wiersz = document.createElement('div');
      wiersz.className = 'tg-w';
      if (this.#dolnaPolowka(k, w)) wiersz.classList.add('tg-pod');
      let i = 0;
      while (i < KOL) {
        // ciąg pól o tym samym celu = jeden przycisk, w środku kawałki w jednym kolorze
        const cel = k.pola[w][i].l;
        const kluczCelu = cel && JSON.stringify(cel);
        let rodzic = wiersz;
        if (cel) {
          rodzic = document.createElement('button');
          rodzic.type = 'button';
          rodzic.dataset.cel = kluczCelu;
          rodzic.className = 'tg-l';
          wiersz.append(rodzic);
        }
        while (i < KOL && (k.pola[w][i].l && JSON.stringify(k.pola[w][i].l)) === kluczCelu) {
          const p = k.pola[w][i];
          let t = '';
          while (i < KOL && k.pola[w][i].f === p.f && k.pola[w][i].b === p.b && k.pola[w][i].d === p.d
            && (k.pola[w][i].l && JSON.stringify(k.pola[w][i].l)) === kluczCelu) t += k.pola[w][i++].z;
          const s = document.createElement('span');
          s.className = `f-${p.f} b-${p.b}${p.d ? ' tg-duze' : ''}`;
          s.textContent = t;
          rodzic.append(s);
        }
      }
      fragment.append(wiersz);
    }
    this.siatka.replaceChildren(fragment);
    this.el.setAttribute('aria-label', `Telegazeta, strona ${this.nr}`);
  }

  #dolnaPolowka(k, w) {
    return w > 1 && k.pola[w - 1][0].d;
  }
}
