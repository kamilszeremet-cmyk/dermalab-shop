// Jeden odtwarzacz YouTube na całą stronę (IFrame API). Zmiana kanału = wczytanie innego nagrania.

let ladowanie = null;

function wczytajApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ladowanie ??= new Promise((ok, zle) => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => zle(new Error('YouTube nie odpowiada'));
    document.head.append(s);
    setTimeout(() => zle(new Error('YouTube nie odpowiada')), 15000);
  }).catch((e) => {
    ladowanie = null; // następna próba zacznie od zera
    throw e;
  });
  return ladowanie;
}

export class Odtwarzacz {
  /**
   * @param {HTMLElement} rama  tu YouTube wstawi swoją ramkę
   * @param {(typ:'gra'|'buforuje'|'pauza'|'koniec'|'blad'|'zablokowany'|'brak', dane?:any)=>void} sluchacz
   */
  constructor(rama, sluchacz) {
    this.rama = rama;
    this.sluchacz = sluchacz;
    this.yt = null;
    this.gotowy = false;
    this.zlecenie = null;
    this.poziom = 60;
    this.cisza = false;
  }

  graj(id, od = 0) {
    this.zlecenie = { id, od: Math.max(0, Math.floor(od)) };
    if (this.gotowy) this.#wczytaj();
    else if (!this.yt) this.#utworz();
  }

  async #utworz() {
    this.yt = true; // blokada, żeby nie powstały dwie ramki
    let YT;
    try {
      YT = await wczytajApi();
    } catch {
      this.#brak();
      return;
    }
    if (!this.zlecenie) { // ktoś zdążył zgasić telewizor
      this.yt = null;
      return;
    }
    const { id, od } = this.zlecenie;
    const miejsce = document.createElement('div');
    this.rama.replaceChildren(miejsce);
    setTimeout(() => !this.gotowy && this.#brak(), 15000);
    this.yt = new YT.Player(miejsce, {
      width: '100%',
      height: '100%',
      videoId: id,
      playerVars: {
        autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3,
        playsinline: 1, rel: 0, start: od, origin: location.origin,
      },
      events: {
        onReady: () => {
          this.gotowy = true;
          this.#dzwiek();
          if (!this.zlecenie) this.yt.stopVideo();
          else if (this.zlecenie.id !== id || this.zlecenie.od !== od) this.#wczytaj();
          else this.yt.playVideo();
        },
        onStateChange: (e) => this.#zmianaStanu(e.data),
        onError: (e) => this.zlecenie && this.sluchacz('blad', e.data),
        onAutoplayBlocked: () => this.zlecenie && this.sluchacz('zablokowany'),
      },
    });
  }

  #brak() {
    this.yt = null; // następne graj() spróbuje od zera
    this.rama.replaceChildren();
    this.sluchacz('brak');
  }

  #wczytaj() {
    const { id, od } = this.zlecenie;
    this.#dzwiek();
    this.yt.loadVideoById({ videoId: id, startSeconds: od });
  }

  #zmianaStanu(stan) {
    if (!this.zlecenie) return;
    // Przy szybkim skakaniu po kanałach dochodzą jeszcze zdarzenia poprzedniego nagrania.
    const teraz = this.yt.getVideoData?.()?.video_id;
    if (teraz && teraz !== this.zlecenie.id) return;
    if (stan === 1) this.sluchacz('gra');
    else if (stan === 3) this.sluchacz('buforuje');
    else if (stan === 2) this.sluchacz('pauza');
    else if (stan === 0) this.sluchacz('koniec');
  }

  #dzwiek() {
    if (!this.gotowy) return;
    this.yt.setVolume(this.poziom);
    if (this.cisza) this.yt.mute();
    else this.yt.unMute();
  }

  glosnosc(poziom, cisza) {
    this.poziom = poziom;
    this.cisza = cisza;
    this.#dzwiek();
  }

  stop() {
    this.zlecenie = null;
    if (this.gotowy) this.yt.stopVideo();
  }

  pauza() { if (this.gotowy) this.yt.pauseVideo(); }
  wznow() { if (this.gotowy) this.yt.playVideo(); }
  czas() { return (this.gotowy && this.yt.getCurrentTime?.()) || 0; }
  dlugosc() { return (this.gotowy && this.yt.getDuration?.()) || 0; }
  autor() { return (this.gotowy && this.yt.getVideoData?.()?.author) || ''; }
  /** Ile nagrania już się ściągnęło (0–1). */
  sciagniete() { return (this.gotowy && this.yt.getVideoLoadedFraction?.()) || 0; }
}
