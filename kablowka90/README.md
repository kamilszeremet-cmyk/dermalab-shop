# Kablówka 90

Polska telewizja z lat 90 w przeglądarce. Kanały lecą „na żywo” według zegara, więc wszyscy widzą to samo o tej samej porze. Do tego telegazeta, kanał informacyjny osiedlowej kablówki, magnetowid i pilot w folii.

Pomysł podpatrzony na [cable99.live](https://cable99.live/). Kod i grafika są własne.

## Uruchomienie

Zwykłe pliki, bez budowania i bez serwera aplikacji. Wystarczy je wystawić przez http, na przykład GitHub Pages. Lokalnie:

```sh
cd kablowka90 && python3 -m http.server 8000
```

Otwarcie `index.html` prosto z dysku nie zadziała: YouTube odrzuca takie strony (błąd 153).

## Sterowanie

| | dotyk | klawiatura |
|---|---|---|
| kanał | przesuń w górę lub w dół | ↑ ↓, cyfry |
| głośność | przesuń na boki | ← →, M |
| co to leci | dotknij ekranu | I |
| telegazeta | TXT | T |
| losowy kanał | LOS | R |
| pełny ekran | dwa szybkie dotknięcia | F |
| pauza | guzik magnetowidu | spacja |
| wyłącznik | czerwony guzik | P |

Adres z numerem otwiera od razu dany kanał, na przykład `index.html#13`.

## Dodawanie nagrań

Wszystko siedzi w `kanaly.js`:

1. dopisz film do `NAGRANIA` (jego id to znaki po `watch?v=`),
2. dopisz to samo id do wybranego kanału w `KANALY`.

Części jednej całości łączy plus, na przykład `id1+id2`. Lecą wtedy jedna po drugiej.

Filmów usuniętych albo z zablokowanym osadzaniem telewizor nie pokaże. Pomija je sam i przez trzy dni nie próbuje znowu.

## Zanim puścisz to szerzej

- Nagrania są odtwarzane z YouTube, nic nie jest kopiowane. Prawa mają nadawcy i twórcy, a materiał może w każdej chwili zniknąć.
- Warunki YouTube nie pozwalają zasłaniać odtwarzacza. Telewizor nakłada na film szybę, paski i napisy, więc przy większym ruchu lub zarabianiu trzeba by z tego zrezygnować.
- Licencje fontów i kalendarza imienin: `LICENCJE.txt`.
