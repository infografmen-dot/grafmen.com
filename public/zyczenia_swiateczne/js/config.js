/**
 * Konfiguracja interaktywnej kartki bożonarodzeniowej 2026.
 * Wspólna dla obu wersji: firmowej (index.html) i rodzinnej (rodzina.html).
 */
window.CARD_CONFIG = {
  // Domyślny wariant, jeśli plik HTML nie określi data-variant na <body>
  defaultVariant: "business",

  // Parametry URL opcjonalnie wymuszające wariant rodzinny (np. ?tryb=rodzina)
  familyUrlValues: ["rodzina", "family", "prywatna", "krzysiek"],

  // Powitanie, gdy w adresie URL brak parametru ?dla= (dwa wiersze)
  defaultGreeting: "Wesołych\nŚwiąt",

  // Format powitania z parametrem ?dla= (np. ?dla=Aniu -> "Aniu,\nWesołych Świąt")
  personalizedGreetingSuffix: ",\nWesołych Świąt",

  // Maksymalna długość imienia/zwrotu z parametru ?dla=
  maxRecipientLength: 40,

  // Teksty przycisków
  ctaLabel: "Otwórz kartkę",
  closeLabel: "Zamknij kartkę",

  variants: {
    business: {
      wishesParagraphs: [
        "Ciepłych, rodzinnych Świąt,\nw\u00A0których czas na\u00A0chwilę zwalnia.",
        "Dużo prawdziwego odpoczynku w\u00A0gronie bliskich oraz pomyślności i\u00A0świeżych pomysłów w\u00A0Nowym\u00A0Roku."
      ],
      signatureIntro: "życzy",
      showLogo: true,
      logoSrc: "/zyczenia_swiateczne/assets/logo-grafmen-dark.svg",
      logoAlt: "Grafmen",
      logoUrl: "https://www.grafmen.com",
      logoCaption: "www.grafmen.com",
      personalName: "Krzysztof Krawczyk"
    },
    family: {
      wishesParagraphs: [
        "Wesołych Świąt w\u00A0najlepszym towarzystwie, bez pośpiechu i\u00A0niepotrzebnego stresu.",
        "Życzymy Wam dużo spokoju, ciepła na\u00A0co\u00A0dzień i\u00A0samych dobrych chwil w\u00A0nadchodzącym roku."
      ],
      signatureIntro: "życzy",
      showLogo: false,
      logoSrc: "",
      logoAlt: "",
      logoUrl: "",
      logoCaption: "",
      personalName: "Krzysiek z\u00A0rodziną"
    }
  },

  // Parametry animacji i fizyki 3D
  animation: {
    parallaxTiltMaxDeg: 4.5,
    parallaxCtaShiftPx: 8,
    parallaxInsideShiftPx: 6,
    snowCount: 40,
    openDurationSec: 1.2
  },

  // Ścieżki i ustawienia audio (działa bez błędów, dopóki nie wrzucisz plików MP3)
  audio: {
    musicSrc: "/zyczenia_swiateczne/assets/audio/music.mp3",
    sfxPaperSrc: "/zyczenia_swiateczne/assets/audio/sfx-paper.mp3",
    musicVolume: 0.42,
    sfxVolume: 0.55,
    fadeInDurationMs: 1200
  }
};
