// Telewizor: kanały, pilot, magnetowid i wszystko, co widać na ekranie.
import { kanaly, numery, grupy, sasiedni, nastepnyZeZnacznikiem, przedLaty, kanalNagrania, nagranie, czyMartwe, oznaczMartwe } from './program.js';
import { NAGRANIA } from './kanaly.js';
import { IMIENINY } from './imieniny.js';
import { Odtwarzacz } from './youtube.js';
import { Snieg, Dzwiek } from './efekty.js';
import { KanalInfo } from './kanal-info.js';
import { grajMuzyczke } from './muzyka.js';
import { Telegazeta } from './telegazeta.js';
import { godzina, kiedySlownie, minuty } from './teksty.js';

const $ = (s) => document.querySelector(s);
const sekundy = () => Date.now() / 1000;
const el = {
  telewizor: $('#telewizor'), ekran: $('#ekran'), kineskop: $('#kineskop'), obraz: $('#obraz'),
  snieg: $('#snieg'), info: $('#info'), plansza: $('#plansza'), telegazeta: $('#telegazeta'), gesty: $('#gesty'),
  numer: $('#osd-numer'), nazwa: $('#osd-nazwa'), dol: $('#osd-dol'),
  pasek: $('#pasek'), kasety: $('#kasety'), karteczka: $('#karteczka'), zaslon: $('#zaslon'),
  vcrStan: $('#vcr-stan'), vcrCzas: $('#vcr-czas'), vcrPauza: $('#vcr-pauza'), glos: $('#glos'),
};

/* ---------- pamięć ---------- */

const zapamietane = (() => {
  try { return JSON.parse(localStorage.getItem('kablowka90')) || {}; } catch { return {}; }
})();

const stan = {
  wlaczony: false,
  nr: kanaly.has(zapamietane.nr) ? zapamietane.nr : 1,
  poprzedni: null,
  glosnosc: zapamietane.glosnosc ?? 60,
  cisza: false,
  ciszaWymuszona: false, // przeglądarka nie pozwoliła zagrać z dźwiękiem
  tasma: false, // magnetowid: leci od początku, a nie według zegara
  pauza: false,
  gramy: null,
  wpadki: 0, // nieudane nagrania pod rząd
  podejrzane: [], // do skreślenia, gdy okaże się, że inne działają
  kadry: zapamietane.kadry || {},
  zegarUstawiony: !!zapamietane.zegarUstawiony,
  drzemka: 0,
};

function zapisz() {
  const { nr, glosnosc, kadry, zegarUstawiony } = stan;
  try { localStorage.setItem('kablowka90', JSON.stringify({ nr, glosnosc, kadry, zegarUstawiony })); } catch { /* tryb prywatny */ }
}

const zegary = {}; // nazwane setTimeouty, żeby każdy dało się odwołać
function zaChwile(nazwa, ms, co) {
  clearTimeout(zegary[nazwa]);
  zegary[nazwa] = setTimeout(co, ms);
}
const odwolaj = (...nazwy) => nazwy.forEach((n) => clearTimeout(zegary[n]));

/* ---------- części ---------- */

const snieg = new Snieg(el.snieg);
const dzwiek = new Dzwiek();
const odtwarzacz = new Odtwarzacz(el.obraz, zdarzenie);
const imieniny = (d) => IMIENINY[d.getMonth()][d.getDate() - 1];
const info = new KanalInfo(el.info, {
  teraz: () => numery.filter((n) => n > 0).map((n) => {
    const k = kanaly.get(n);
    return { nr: n, nazwa: k.nazwa, tytul: k.teraz().tytul };
  }),
  imieniny, przedLaty,
});
let muzyczka = null;
const telegazeta = new Telegazeta(el.telegazeta, {
  kanaly, numery, nagranie, imieniny, przedLaty, kanalNagrania,
  ileNagran: Object.keys(NAGRANIA).length,
  naKanal: (nr) => { zamknijTelegazete(); nastaw(nr); },
  odPoczatku: (nr, id) => { zamknijTelegazete(); puscKasete(nr, id); },
  zamknij: () => zamknijTelegazete(),
});

/* ---------- napisy na ekranie ---------- */

function osd(numer, nazwa = '', ms = 3200) {
  el.numer.textContent = numer;
  el.nazwa.textContent = nazwa;
  zaChwile('osd', ms, () => { el.numer.textContent = ''; el.nazwa.textContent = ''; });
}

function komunikat(tekst, ms = 2600) {
  if (typeof tekst === 'string') el.dol.textContent = tekst;
  else el.dol.replaceChildren(...tekst);
  zaChwile('dol', ms, () => { el.dol.textContent = stan.ciszaWymuszona ? 'BEZ DŹWIĘKU: DOTKNIJ EKRANU' : ''; });
}

function pokazGlosnosc() {
  if (stan.cisza) return komunikat('WYCISZONY', 1800);
  const belka = document.createElement('i');
  belka.className = 'belka';
  belka.style.setProperty('--ile', `${stan.glosnosc}%`);
  komunikat(['GŁOŚNOŚĆ ', belka], 1800);
}

/** Co leci. Przy zmianie kanału sam tytuł, po dotknięciu ekranu wszystko. */
function pokazPasek(ms, caly = true) {
  const g = stan.gramy;
  if (!g || !stan.wlaczony || telegazeta.otwarta) return;
  el.pasek.classList.toggle('maly', !caly);
  const n = g.nagranie;
  $('#p-tytul').textContent = n.tytul;
  const autor = n.autor || odtwarzacz.autor();
  $('#p-skad').textContent = [n.stacja, kiedySlownie(n.kiedy)].filter(Boolean).join(', ');
  $('#p-autor').textContent = autor ? `Wrzucił: ${autor}` : '';
  const potem = stan.tasma ? g.kanal.ramowka.nastepny(g.slot) : nastepnyWedlugZegara();
  $('#p-potem').textContent = `Potem: ${nagranie(potem.id).tytul}`;
  odswiezPostep();
  el.pasek.hidden = false;
  zaChwile('pasek', ms, schowajPasek);
}
function schowajPasek() {
  odwolaj('pasek');
  el.pasek.hidden = true;
}
function odswiezPostep() {
  const g = stan.gramy;
  if (!g) return;
  const czas = odtwarzacz.czas();
  const dl = odtwarzacz.dlugosc() || g.nagranie.dl;
  $('#p-postep').firstElementChild.style.width = dl ? `${Math.min(100, (czas / dl) * 100)}%` : '0';
  $('#p-youtube').href = `https://www.youtube.com/watch?v=${g.id}${czas > 5 ? `&t=${Math.floor(czas)}s` : ''}`;
}

function plansza(linia1, linia2 = '') {
  $('#plansza-1').textContent = linia1;
  $('#plansza-2').textContent = linia2;
  $('#plansza-zegar').textContent = godzina(new Date());
  el.plansza.removeAttribute('hidden');
  bezSniegu();
  dzwiek.tonKontrolny();
  zaChwile('podpowiedz', 1500, () => jestPlansza() && komunikat('WALNIJ W OBUDOWĘ, SPRÓBUJĘ JESZCZE RAZ', 8000));
}
const schowajPlansze = () => el.plansza.setAttribute('hidden', '');
const jestPlansza = () => !el.plansza.hasAttribute('hidden');

function zeSniegiem(szum = 1) {
  el.snieg.hidden = false;
  snieg.start();
  dzwiek.szum(stan.cisza ? 0 : szum);
}
function bezSniegu() {
  el.snieg.hidden = true;
  snieg.stop();
  dzwiek.szum(0);
}

/* ---------- zasilanie ---------- */

function wlacz(nr = stan.nr) {
  if (stan.wlaczony) return;
  stan.wlaczony = true;
  dzwiek.start();
  dzwiek.glosnosc(stan.glosnosc, stan.cisza);
  odtwarzacz.glosnosc(stan.glosnosc, stan.cisza);
  dzwiek.wlaczenie();
  document.body.classList.add('wlaczony');
  el.kineskop.classList.remove('gasnie');
  el.kineskop.classList.add('rozgrzewa');
  zaChwile('kineskop', 600, () => el.kineskop.classList.remove('rozgrzewa'));
  el.karteczka.hidden = true;
  stan.nr = nr;
  nastaw(nr);
}

function wylacz() {
  if (!stan.wlaczony) return;
  stan.wlaczony = false;
  odwolaj('stroj', 'odslon', 'porazka', 'bufor', 'osd', 'dol', 'wpis', 'pasek', 'cichnie', 'podpowiedz');
  stan.gramy = null;
  stan.tasma = false;
  stan.pauza = false;
  stan.wpis = '';
  odtwarzacz.stop();
  zatrzymajInfo();
  zamknijTelegazete();
  odslon(false);
  schowajPasek();
  [el.numer, el.nazwa, el.dol].forEach((e) => { e.textContent = ''; });
  dzwiek.wylaczenie();
  ustawDrzemke(0);
  document.body.classList.remove('wlaczony');
  el.kineskop.classList.add('gasnie');
  zaChwile('kineskop', 420, () => {
    el.kineskop.classList.remove('gasnie');
    schowajPlansze();
    bezSniegu();
    el.karteczka.hidden = false;
  });
  document.title = 'Kablówka 90';
  odswiezMagnetowid();
}

/* ---------- strojenie ---------- */

function zatrzymajInfo() {
  info.stop();
  el.info.hidden = true;
  muzyczka?.stop();
  muzyczka = null;
}

function nastaw(nr) {
  if (!stan.wlaczony) return wlacz(nr);
  if (nr !== stan.nr) {
    stan.poprzedni = stan.nr;
    stan.nr = nr;
  }
  stan.tasma = false;
  zapisz();
  przygotujEkran();
  const kanal = kanaly.get(nr);
  osd(nr, kanal ? (kanal.info ? '' : kanal.nazwa) : 'BRAK STACJI');
  el.glos.textContent = kanal ? `Kanał ${nr}, ${kanal.nazwa}` : `Kanał ${nr}, brak stacji`;
  document.title = `${nr} ${kanal?.nazwa ?? 'Brak stacji'} · Kablówka 90`;
  history.replaceState(null, '', `#${nr}`);
  zaznaczKasete(nr);
  if (!kanal) {
    zaChwile('cichnie', 5000, () => dzwiek.szum(0.25)); // pusty kanał ma prawo szumieć, ale bez przesady
    return;
  }
  // Przy przelatywaniu po kanałach nie wczytujemy każdego po drodze.
  zaChwile('stroj', 260, () => (kanal.info ? pokazInfo() : naZywo()));
}

/** Śnieg na ekran, wszystko inne precz. */
function przygotujEkran() {
  odwolaj('stroj', 'odslon', 'porazka', 'bufor', 'cichnie');
  stan.gramy = null;
  stan.pauza = false;
  odtwarzacz.pauza();
  zatrzymajInfo();
  schowajPlansze();
  schowajPasek();
  odslon(false);
  el.kineskop.classList.remove('stopklatka');
  zeSniegiem();
  odswiezMagnetowid();
}

function pokazInfo() {
  odtwarzacz.stop();
  el.info.hidden = false;
  info.start();
  if (dzwiek.ctx) muzyczka = grajMuzyczke(dzwiek.ctx, dzwiek.wyjscie);
  zaChwile('bufor', 260, bezSniegu);
}

function naZywo() {
  const kanal = kanaly.get(stan.nr);
  const t = sekundy();
  let slot = kanal.ramowka.wChwili(t);
  let od = t - slot.start;
  if (slot.koniec - t < 12) { // końcówki nie ma sensu zaczynać
    slot = kanal.ramowka.nastepny(slot);
    od = 0;
  }
  pusc(kanal, slot, od);
}

function nastepnyWedlugZegara() {
  const { kanal, slot } = stan.gramy;
  const wgZegara = kanal.ramowka.wChwili(sekundy());
  return wgZegara.start > slot.start ? wgZegara : kanal.ramowka.nastepny(slot);
}

/** Następne nagranie na tym samym kanale. */
function nastepne() {
  if (!stan.gramy) return;
  const { kanal } = stan.gramy;
  const slot = stan.tasma ? kanal.ramowka.nastepny(stan.gramy.slot) : nastepnyWedlugZegara();
  const spoznienie = sekundy() - slot.start;
  pusc(kanal, slot, !stan.tasma && spoznienie > 90 && spoznienie < slot.dl - 12 ? spoznienie : 0);
}

function pusc(kanal, slot, od) {
  for (let i = 0; czyMartwe(slot.id) || stan.podejrzane.includes(slot.id); i++) {
    if (i >= kanal.id.length) {
      stan.gramy = null;
      return plansza('PRZERWA W NADAWANIU', 'PRZEPRASZAMY ZA USTERKI');
    }
    slot = kanal.ramowka.nastepny(slot);
    od = 0;
  }
  stan.gramy = { kanal, slot, id: slot.id, od, ruszylo: false, nagranie: nagranie(slot.id) };
  stan.pauza = false;
  schowajPlansze();
  zeSniegiem();
  el.kineskop.classList.remove('stopklatka');
  el.obraz.classList.toggle('przyciety', kadrNagrania(slot.id));
  odtwarzacz.graj(slot.id, od);
  // Długo nie rusza? Może YouTube puszcza reklamę: wtedy trzeba widzieć guzik „Pomiń”.
  zaChwile('odslon', 6500, () => { odslon(true); komunikat('TO PEWNIE REKLAMA YOUTUBE, MOŻNA JĄ POMINĄĆ', 6000); });
  zaChwile('porazka', 40000, () => nieudane(null));
  odswiezMagnetowid();
}

/** Magnetowid: konkretne nagranie od początku. */
function puscKasete(nr, id) {
  if (!stan.wlaczony) return;
  const kanal = kanaly.get(nr);
  if (nr !== stan.nr) nastaw(nr);
  else przygotujEkran();
  odwolaj('stroj');
  stan.tasma = true;
  dzwiek.magnetowid();
  const t = sekundy();
  const slot = kanal.ramowka.od(t, kanal.id.length * 2 + 1).find((s) => s.id === id) ?? kanal.ramowka.wChwili(t);
  pusc(kanal, slot, 0);
}

/* ---------- co mówi YouTube ---------- */

function zdarzenie(typ, dane) {
  const g = stan.gramy;
  if (typ === 'brak') {
    stan.gramy = null;
    odwolaj('odslon', 'porazka');
    if (stan.wlaczony) plansza('BRAK SYGNAŁU', 'YOUTUBE NIE ODPOWIADA');
    return;
  }
  if (!stan.wlaczony || !g) return;
  switch (typ) {
    case 'gra':
      odwolaj('odslon', 'porazka', 'bufor');
      if (!g.ruszylo) {
        g.ruszylo = true;
        stan.wpadki = 0;
        stan.podejrzane.splice(0).forEach(oznaczMartwe); // to działa, więc tamte naprawdę zniknęły
        if (el.kineskop.classList.contains('odslony')) odslon(false);
        pokazPasek(6000, false);
      }
      stan.pauza = false;
      el.kineskop.classList.remove('stopklatka');
      zaChwile('bufor', 220, bezSniegu); // pierwsze klatki mają na sobie napisy YouTube
      break;
    case 'buforuje':
      if (g.ruszylo) zaChwile('bufor', 1800, () => zeSniegiem(0.3));
      break;
    case 'pauza':
      if (!g.ruszylo) break;
      stan.pauza = true;
      el.kineskop.classList.add('stopklatka');
      break;
    case 'koniec':
      nastepne();
      break;
    case 'zablokowany':
      stan.ciszaWymuszona = true;
      odtwarzacz.glosnosc(stan.glosnosc, true);
      odtwarzacz.wznow();
      komunikat('BEZ DŹWIĘKU: DOTKNIJ EKRANU', 4000);
      break;
    case 'blad':
      nieudane(dane);
      break;
  }
  odswiezMagnetowid();
}

function nieudane(kod) {
  const g = stan.gramy;
  if (!g) return;
  odwolaj('odslon', 'porazka', 'bufor');
  odslon(false);
  if (kod === 153) {
    stan.gramy = null;
    return plansza('YOUTUBE NIE WPUSZCZA', 'BŁĄD 153: ZŁY ADRES STRONY');
  }
  if ([2, 100, 101, 150].includes(kod)) stan.podejrzane.push(g.id);
  if (++stan.wpadki > 7) {
    stan.wpadki = 0;
    stan.podejrzane = []; // skoro nie działa nic, to nie wina nagrań
    stan.gramy = null;
    return plansza('PRZERWA W NADAWANIU', 'PRZEPRASZAMY ZA USTERKI');
  }
  nastepne();
}

/* ---------- pilot ---------- */

function oddajDzwiek() {
  if (!stan.ciszaWymuszona) return false;
  stan.ciszaWymuszona = false;
  odtwarzacz.glosnosc(stan.glosnosc, stan.cisza);
  odtwarzacz.wznow();
  el.dol.textContent = '';
  return true;
}

function zmienGlosnosc(o) {
  stan.glosnosc = Math.max(0, Math.min(100, stan.glosnosc + o));
  if (o > 0) stan.cisza = false;
  stan.ciszaWymuszona = false;
  zastosujGlosnosc();
}
function wycisz() {
  stan.cisza = !stan.cisza;
  stan.ciszaWymuszona = false;
  zastosujGlosnosc();
}
function zastosujGlosnosc() {
  odtwarzacz.glosnosc(stan.glosnosc, stan.cisza);
  dzwiek.glosnosc(stan.glosnosc, stan.cisza);
  if (!el.snieg.hidden) dzwiek.szum(stan.cisza ? 0 : 1);
  pokazGlosnosc();
  zapisz();
}

function cyfra(c) {
  if (telegazeta.otwarta) return telegazeta.cyfra(c);
  stan.wpis = (stan.wpis || '') + c;
  if (stan.wpis.length === 2) {
    const nr = +stan.wpis;
    stan.wpis = '';
    odwolaj('wpis');
    return nastaw(nr);
  }
  osd(`${c}-`, '', 1700);
  zaChwile('wpis', 1500, () => {
    const nr = +stan.wpis;
    stan.wpis = '';
    nastaw(nr);
  });
}

function przeskocz(krok) {
  if (telegazeta.otwarta) return telegazeta.sasiednia(krok);
  nastaw(sasiedni(stan.nr, krok));
}

function losuj() {
  if (telegazeta.otwarta) return telegazeta.losowa();
  const inne = numery.filter((n) => n !== stan.nr && n !== 0);
  nastaw(inne[Math.floor(Math.random() * inne.length)]);
}

const TAGI = { r: 'reklamy', g: 'bajki', y: 'muzyka', b: 'sport' };
function kolor(k) {
  if (telegazeta.otwarta) return telegazeta.kolor(k);
  nastaw(nastepnyZeZnacznikiem(TAGI[k], stan.nr));
}

function przelaczTelegazete() {
  if (telegazeta.otwarta) return zamknijTelegazete();
  schowajPasek();
  osd('');
  document.body.classList.add('z-telegazeta');
  telegazeta.otworz();
}
function zamknijTelegazete() {
  if (!telegazeta.otwarta) return;
  telegazeta.zamknij();
  document.body.classList.remove('z-telegazeta');
}

const DRZEMKI = [0, 15, 30, 60, 90];
function ustawDrzemke(min) {
  stan.drzemka = min;
  odwolaj('drzemka');
  if (min) zaChwile('drzemka', min * 60000, wylacz);
}
function drzemka() {
  ustawDrzemke(DRZEMKI[(DRZEMKI.indexOf(stan.drzemka) + 1) % DRZEMKI.length]);
  komunikat(stan.drzemka ? `DRZEMKA: ZGASNĘ ZA ${stan.drzemka} MIN` : 'DRZEMKA WYŁĄCZONA');
}

async function pelnyEkran() {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (el.ekran.classList.contains('udawany')) return udawanyEkran(false);
  if (el.ekran.requestFullscreen) {
    try {
      await el.ekran.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape').catch(() => {});
      return;
    } catch { /* niżej plan B */ }
  }
  udawanyEkran(true); // iPhone nie daje pełnego ekranu niczemu poza filmem
}
function udawanyEkran(tak) {
  el.ekran.classList.toggle('udawany', tak);
  document.body.classList.toggle('pelny', tak);
}

/* ---------- magnetowid ---------- */

function pauza() {
  if (!stan.gramy) return;
  if (stan.pauza) {
    stan.pauza = false;
    stan.tasma = true; // po pauzie jesteśmy już w tyle za ramówką
    el.kineskop.classList.remove('stopklatka');
    odtwarzacz.wznow();
  } else odtwarzacz.pauza();
}

function odPoczatku() {
  if (!stan.gramy) return;
  const { kanal, slot } = stan.gramy;
  stan.tasma = true;
  dzwiek.magnetowid();
  pusc(kanal, slot, 0);
}

function przewinDalej() {
  if (!stan.gramy) return;
  stan.tasma = true;
  dzwiek.magnetowid();
  nastepne();
}

function odswiezMagnetowid() {
  const d = new Date();
  const g = stan.gramy;
  const tasma = stan.wlaczony && stan.tasma && g;
  el.vcrStan.textContent = tasma ? (stan.pauza ? 'PAUZA' : 'PLAY') : '';
  if (tasma) {
    const s = Math.floor(odtwarzacz.czas());
    el.vcrCzas.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  } else el.vcrCzas.textContent = stan.zegarUstawiony ? godzina(d) : '0:00';
  el.vcrCzas.classList.toggle('miga', !tasma && !stan.zegarUstawiony);
  document.body.classList.toggle('na-tasmie', !!tasma);
  el.vcrPauza.firstElementChild.firstElementChild.setAttribute('href', stan.pauza ? '#i-graj' : '#i-pauza');
  el.vcrPauza.setAttribute('aria-label', stan.pauza ? 'Odtwarzaj' : 'Pauza');
}

$('#wyswietlacz').addEventListener('click', () => {
  if (stan.zegarUstawiony) return;
  stan.zegarUstawiony = true;
  zapisz();
  odswiezMagnetowid();
  if (stan.wlaczony) komunikat('ZEGAR USTAWIONY. CAŁA KLATKA PATRZY.', 4000);
});

/* ---------- kadr i odsłanianie filmu ---------- */

const kadrNagrania = (id) => stan.kadry[id] ?? !!NAGRANIA[id][4];

function odslon(tak) {
  el.kineskop.classList.toggle('odslony', tak);
  el.zaslon.hidden = !tak;
  if (tak) {
    schowajPasek();
    bezSniegu();
  }
}

$('#p-kadr').addEventListener('click', () => {
  if (!stan.gramy) return;
  const { id } = stan.gramy;
  stan.kadry[id] = !kadrNagrania(id);
  el.obraz.classList.toggle('przyciety', stan.kadry[id]);
  zapisz();
  schowajPasek();
  komunikat(stan.kadry[id] ? 'KADR: PRZYCIĘTE BOKI' : 'KADR: CAŁY FILM');
});
$('#p-odslon').addEventListener('click', () => odslon(true));
el.zaslon.addEventListener('click', () => {
  odslon(false);
  if (stan.gramy && !stan.gramy.ruszylo) zeSniegiem(0.3);
});
el.pasek.addEventListener('pointerdown', () => stan.gramy && zaChwile('pasek', 10000, schowajPasek));

/* ---------- naprawa ręczna ---------- */

function klepnij() {
  if (!stan.wlaczony) return;
  dzwiek.start();
  dzwiek.klep();
  navigator.vibrate?.(35);
  el.telewizor.classList.remove('klepniety');
  void el.telewizor.offsetWidth; // restart animacji
  el.telewizor.classList.add('klepniety');
  if (jestPlansza() || (!stan.gramy && kanaly.has(stan.nr) && !kanaly.get(stan.nr).info)) {
    stan.wpadki = 0;
    stan.podejrzane = [];
    nastaw(stan.nr);
  } else if (!kanaly.has(stan.nr)) komunikat('TU NAPRAWDĘ NIC NIE MA');
}
el.telewizor.addEventListener('click', (e) => {
  if (!e.target.closest('#ekran, button')) klepnij();
});

const PO_ANTENIE = ['NIE POMOGŁO, ALE DOCENIAMY', 'TROCHĘ W LEWO... NIE, WRÓĆ', 'BYŁO DOBRZE, NIE RUSZAJ', 'STÓJ TAK I NIE ODDYCHAJ'];
$('#antena').addEventListener('click', () => {
  $('#antena').classList.toggle('przekrecona');
  if (!stan.wlaczony) return;
  dzwiek.start();
  const lecialo = el.snieg.hidden;
  if (lecialo) {
    zeSniegiem(0.6);
    zaChwile('bufor', 480, bezSniegu);
  }
  komunikat(PO_ANTENIE[Math.floor(Math.random() * PO_ANTENIE.length)]);
});

/* ---------- guziki, klawiatura, palec ---------- */

const GUZIKI = {
  pwr: () => (stan.wlaczony ? wylacz() : wlacz()),
  txt: przelaczTelegazete, los: losuj, zzz: drzemka, ful: pelnyEkran,
  vup: () => zmienGlosnosc(5), vdn: () => zmienGlosnosc(-5), mut: wycisz,
  cup: () => przeskocz(1), cdn: () => przeskocz(-1),
  prv: () => stan.poprzedni !== null && nastaw(stan.poprzedni),
  red: () => kolor('r'), grn: () => kolor('g'), yel: () => kolor('y'), blu: () => kolor('b'),
  rew: odPoczatku, pau: pauza, fwd: przewinDalej, zyw: () => nastaw(stan.nr),
};
for (let c = 0; c <= 9; c++) GUZIKI[`k${c}`] = () => cyfra(String(c));

function nacisnij(k) {
  dzwiek.start();
  if (!stan.wlaczony && k !== 'pwr') {
    if (k === 'ful') pelnyEkran();
    // Pilot włącza telewizor każdym guzikiem kanału, jak w każdym porządnym odbiorniku.
    if (/^k\d$/.test(k)) { wlacz(); return cyfra(k[1]); }
    return wlacz();
  }
  if (!['vup', 'vdn', 'mut'].includes(k)) oddajDzwiek();
  GUZIKI[k]?.();
}

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-k]');
  if (!g) return;
  navigator.vibrate?.(8);
  nacisnij(g.dataset.k);
});

// Przytrzymanie VOL i CH powtarza, jak w pilocie.
let powtarzanie = 0;
document.addEventListener('pointerdown', (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (!['vup', 'vdn'].includes(k)) return;
  clearInterval(powtarzanie);
  const start = Date.now();
  powtarzanie = setInterval(() => Date.now() - start > 420 && stan.wlaczony && GUZIKI[k](), 110);
});
['pointerup', 'pointercancel', 'blur'].forEach((z) => window.addEventListener(z, () => clearInterval(powtarzanie)));

const KLAWISZE = {
  ArrowUp: 'cup', PageUp: 'cup', ArrowDown: 'cdn', PageDown: 'cdn', ArrowRight: 'vup', ArrowLeft: 'vdn',
  r: 'los', m: 'mut', f: 'ful', t: 'txt', p: 'pwr', s: 'zzz', Backspace: 'prv', '+': 'vup', '-': 'vdn',
};
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const klawisz = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const naGuziku = e.target.closest?.('button, a');
  if (klawisz === 'Escape') {
    if (telegazeta.otwarta) zamknijTelegazete();
    else if (el.ekran.classList.contains('udawany')) udawanyEkran(false);
    else schowajPasek();
    return;
  }
  if (klawisz === 'i') return void (el.pasek.hidden || el.pasek.classList.contains('maly') ? pokazPasek(10000) : schowajPasek());
  if (klawisz === ' ' && !naGuziku) {
    e.preventDefault();
    return stan.wlaczony ? pauza() : wlacz();
  }
  if (klawisz === 'Enter' && !naGuziku && !stan.wlaczony) return wlacz();
  const k = /^\d$/.test(klawisz) ? `k${klawisz}` : KLAWISZE[klawisz];
  if (!k) return;
  e.preventDefault();
  if (e.repeat && !['cup', 'cdn', 'vup', 'vdn'].includes(k)) return;
  nacisnij(k);
  const guzik = document.querySelector(`#pilot [data-k="${k}"]`);
  guzik?.classList.add('wcisniety');
  setTimeout(() => guzik?.classList.remove('wcisniety'), 130);
});

// Gesty na ekranie: w pionie kanały, w poziomie głośność, dotknięcie pokazuje, co leci.
let palec = null;
let ostatniDotyk = 0;
el.gesty.addEventListener('pointerdown', (e) => {
  palec = { x: e.clientX, y: e.clientY, glosnosc: stan.glosnosc, os: null };
  el.gesty.setPointerCapture(e.pointerId);
});
el.gesty.addEventListener('pointermove', (e) => {
  if (!palec) return;
  const dx = e.clientX - palec.x;
  const dy = e.clientY - palec.y;
  palec.os ??= Math.abs(dx) > 24 ? 'x' : Math.abs(dy) > 24 ? 'y' : null;
  if (palec.os === 'x') {
    const cel = Math.max(0, Math.min(100, palec.glosnosc + Math.round(dx / 14) * 5));
    if (cel !== stan.glosnosc) zmienGlosnosc(cel - stan.glosnosc);
  }
});
el.gesty.addEventListener('pointerup', (e) => {
  if (!palec) return;
  const { y, os } = palec;
  palec = null;
  dzwiek.start();
  if (os === 'x') return;
  oddajDzwiek();
  const dy = e.clientY - y;
  if (os === 'y') return void (Math.abs(dy) > 40 && przeskocz(dy < 0 ? 1 : -1));
  if (e.timeStamp - ostatniDotyk < 320) {
    ostatniDotyk = 0;
    odwolaj('dotyk');
    return void pelnyEkran();
  }
  ostatniDotyk = e.timeStamp;
  zaChwile('dotyk', 330, () => {
    if (stan.pauza) return pauza();
    if (jestPlansza()) return klepnij();
    if (!el.pasek.hidden && !el.pasek.classList.contains('maly')) return schowajPasek();
    pokazPasek(10000);
    osd(stan.nr, stan.gramy ? '' : kanaly.get(stan.nr)?.nazwa ?? 'BRAK STACJI');
  });
});
el.gesty.addEventListener('pointercancel', () => { palec = null; });

el.karteczka.addEventListener('click', () => wlacz());

/* ---------- kasety, czyli lista kanałów ---------- */

function ulozKasety() {
  const wszystko = document.createDocumentFragment();
  for (const grupa of grupy) {
    const lista = numery.map((n) => kanaly.get(n)).filter((k) => k.grupa === grupa);
    const sekcja = document.createElement('section');
    const naglowek = document.createElement('h2');
    naglowek.textContent = grupa;
    const stos = document.createElement('div');
    stos.className = 'stos';
    for (const k of lista) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kaseta e${(k.nr * 7 + 3) % 5}`;
      b.dataset.nr = k.nr;
      b.title = k.opis;
      b.innerHTML = '<span class="etykieta"><b></b><span></span></span>';
      b.querySelector('b').textContent = k.nr;
      b.querySelector('.etykieta span').textContent = k.nazwa;
      stos.append(b);
    }
    sekcja.append(naglowek, stos);
    wszystko.append(sekcja);
  }
  el.kasety.append(wszystko);
}

function zaznaczKasete(nr) {
  el.kasety.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const b = el.kasety.querySelector(`[data-nr="${nr}"]`);
  if (!b) return;
  b.setAttribute('aria-current', 'true');
  // Na dużym ekranie półka przewija się sama, na telefonie strona zostaje tam, gdzie jest palec.
  if (el.kasety.scrollHeight > el.kasety.clientHeight + 4) {
    const r = b.getBoundingClientRect();
    const p = el.kasety.getBoundingClientRect();
    if (r.top < p.top + 40 || r.bottom > p.bottom - 20) el.kasety.scrollTop += r.top - p.top - p.height / 2;
  }
}

el.kasety.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nr]');
  if (!b) return;
  navigator.vibrate?.(8);
  dzwiek.start();
  oddajDzwiek();
  zamknijTelegazete();
  nastaw(+b.dataset.nr);
});

/* ---------- start ---------- */

function zAdresu() {
  const m = location.hash.match(/^#(\d{1,2})$/);
  return m ? +m[1] : null;
}
addEventListener('hashchange', () => {
  const nr = zAdresu();
  if (nr !== null && nr !== stan.nr) nastaw(nr);
});

// Po powrocie z innej karty (telefon usypia film) wracamy do ramówki.
const telefon = matchMedia('(pointer: coarse)');
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (telefon.matches) dzwiek.ctx?.suspend();
    return;
  }
  if (!stan.wlaczony) return;
  dzwiek.ctx?.resume();
  if (stan.pauza && !stan.tasma && stan.gramy) naZywo();
});

setInterval(() => {
  if (document.hidden) return;
  odswiezMagnetowid();
  if (!el.pasek.hidden) odswiezPostep();
  if (jestPlansza()) $('#plansza-zegar').textContent = godzina(new Date());
}, 500);

ulozKasety();
stan.nr = zAdresu() ?? stan.nr;
zaznaczKasete(stan.nr);
odswiezMagnetowid();

// Dotknięcie sprzed wczytania (łapie je index.html) też się liczy.
document.onclick = null;
if (document.body.classList.contains('czeka')) wlacz();
document.body.classList.remove('czeka');
