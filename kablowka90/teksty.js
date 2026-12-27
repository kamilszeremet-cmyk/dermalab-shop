// Teksty kanału informacyjnego i telegazety oraz polskie daty.

export const DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
export const DNI_SKROT = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'];
export const MIESIACA = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export const MIESIAC = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
export const MIESIAC_SKROT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];

const dwa = (n) => String(n).padStart(2, '0');
export const godzina = (d) => `${dwa(d.getHours())}:${dwa(d.getMinutes())}`;
export const zegar = (d) => `${godzina(d)}:${dwa(d.getSeconds())}`;
export const minuty = (s) => `${Math.floor(s / 60)}:${dwa(Math.floor(s % 60))}`;

/** '1995-06-18' → '18 czerwca 1995', '1997-07' → 'lipiec 1997', '' → 'lata 90.' */
export function kiedySlownie(kiedy) {
  const [r, m, d] = kiedy.split('-');
  if (d) return `${+d} ${MIESIACA[m - 1]} ${r}`;
  if (m) return `${MIESIAC[m - 1]} ${r}`;
  return r || 'lata 90.';
}

export const OGLOSZENIA = [
  'Sprzedam Fiata 126p, rocznik 1987. Stan dobry. Kolor ustalimy na miejscu.',
  'Zamienię pralkę Frania na cokolwiek, co się nie rusza.',
  'Zginął pilot od telewizora. Wabi się „gdzie jest pilot”.',
  'Nagrywam na wideo śluby, chrzty i mecze. Przy ślubach oddaję kasetę.',
  'Montaż anten satelitarnych. Po montażu ustawiam, po wichurze ustawiam jeszcze raz.',
  'Oddam w dobre ręce kota. Kot ma na ten temat inne zdanie.',
  'Kupię dekoder Canal+. Albo szwagra, który się zna.',
  'Sprzedam Amigę 500. Powód: przyszło świadectwo. Rodzice.',
  'Naprawa telewizorów Rubin. Straż pożarna we własnym zakresie.',
  'Korepetycje z niemieckiego. Metoda: DSF i RTL bez napisów.',
  'Wypożyczalnia kaset przypomina: kasety oddajemy przewinięte. Pan Marek wie, o co chodzi.',
  'Odstąpię miejsce w kolejce po telefon. Wniosek z 1979 roku, zadbany, jeden właściciel.',
  'Ustawiam zegarki w magnetowidach. Referencje: cała klatka B.',
  'Kto w 1994 pożyczył „Terminatora”, może już nie oddawać. Chcę tylko zapytać dlaczego.',
  'Sprzedam meblościankę na wysoki połysk. Kryształy w cenie, wspomnienia zabieram.',
];

export const KOMUNIKATY = [
  'W związku z wymianą wzmacniacza kanały 12-18 mogą śnieżyć. Kanały 1-11 śnieżą bez związku.',
  'Abonentów z klatki C prosimy o niepodłączanie się do klatki B.',
  'Kasa czynna w poniedziałki 9:00-9:30. Przerwa śniadaniowa 9:00-9:30.',
  'Przerwa techniczna potrwa do odwołania. Odwołanie nastąpi po przerwie.',
  'Zebranie lokatorów w sprawie anteny zbiorczej odbędzie się mimo frekwencji.',
  'Od pierwszego podwyżka abonamentu. Uzasadnienie podamy po podwyżce.',
  'Pan, który wczoraj o 23:40 odłączył całą klatkę, proszony jest o podłączenie.',
];

export const PASEK = [
  'KABLÓWKA 90',
  'NADAJEMY Z KASET VHS, BO NIC INNEGO NIE OCALAŁO',
  'POZDRAWIAMY WSZYSTKICH W TRASIE I NA NOCNYCH ZMIANACH',
  'PRZYPOMINAMY O PRZEWIJANIU KASET',
  'JAK ŚNIEŻY, PROSZĘ WALNĄĆ W OBUDOWĘ',
  'KANAŁY 90-99 TO ROCZNIKI: WYBIERZ ROK SWOJEJ KOMUNII',
  'TELEGAZETA POD PRZYCISKIEM TXT',
];
