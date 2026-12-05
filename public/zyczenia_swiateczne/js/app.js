/**
 * Logika interaktywnej kartki bożonarodzeniowej 2026:
 * - Warianty: firmowy (business) i rodzinny (family)
 * - Personalizacja URL (?dla=Imię) wyłącznie przez textContent
 * - Delikatny opad śniegu / złotych drobinek na <canvas>
 * - Paralaksa 3D pod myszką + poświata (desktop hover)
 * - Dwuskrzydłowe otwieranie i zamykanie 3D (GSAP Timeline)
 * - Silnik audio zgodny z iOS Safari (synchroniczny start w click + visibilitychange)
 */
(function () {
  "use strict";

  const config = window.CARD_CONFIG || {};
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supportsDesktopHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const els = {
    cardShell: document.getElementById("card-shell"),
    sceneFront: document.getElementById("scene-front"),
    sceneInside: document.getElementById("scene-inside"),
    insideBg: document.querySelector(".inside-bg"),
    insideContent: document.querySelector(".inside-content"),
    doorLeft: document.getElementById("gate-door-left"),
    doorRight: document.getElementById("gate-door-right"),
    shadeLeft: document.querySelector("#gate-door-left .door-shade"),
    shadeRight: document.querySelector("#gate-door-right .door-shade"),
    ctaWrapper: document.getElementById("cta-wrapper"),
    ctaLabel: document.getElementById("cta-label"),
    openBtn: document.getElementById("open-card-btn"),
    closeBtn: document.getElementById("close-card-btn"),
    muteBtn: document.getElementById("mute-btn"),
    sheen: document.getElementById("card-sheen"),
    snowCanvas: document.getElementById("snow-canvas"),
    greeting: document.getElementById("inside-greeting"),
    wishes: document.getElementById("inside-wishes"),
    sigIntro: document.getElementById("inside-signature-intro"),
    logoLink: document.getElementById("inside-logo-link"),
    logoImg: document.getElementById("inside-logo-img"),
    logoCaption: document.getElementById("inside-logo-caption"),
    personalName: document.getElementById("inside-personal-name")
  };

  let isOpen = false;
  let openTimeline = null;

  /* ========================================================================
     1. KONFIGURACJA WARIANTU I PERSONALIZACJA URL (?dla=)
     ======================================================================== */
  function resolveVariantKey() {
    const params = new URLSearchParams(window.location.search);
    const urlMode = (params.get("tryb") || params.get("v") || "").trim().toLowerCase();
    const familyKeys = config.familyUrlValues || ["rodzina", "family"];

    if (urlMode && familyKeys.includes(urlMode)) {
      return "family";
    }

    const bodyVariant = (document.body.dataset.variant || "").trim().toLowerCase();
    if (bodyVariant && config.variants && config.variants[bodyVariant]) {
      return bodyVariant;
    }

    return config.defaultVariant || "business";
  }

  function applyContentAndPersonalization() {
    const variantKey = resolveVariantKey();
    const variant = (config.variants && config.variants[variantKey]) || {};
    const params = new URLSearchParams(window.location.search);

    // Bezpieczny odczyt ?dla= (wyłącznie przez textContent, limit znaków)
    const rawRecipient = params.get("dla");
    const maxLen = config.maxRecipientLength || 40;
    const recipient = rawRecipient ? rawRecipient.trim().slice(0, maxLen) : "";

    if (els.greeting) {
      els.greeting.classList.toggle("is-personalized", Boolean(recipient));
      els.greeting.textContent = recipient
        ? recipient + (config.personalizedGreetingSuffix || ",\nWesołych Świąt")
        : (config.defaultGreeting || "Wesołych\nŚwiąt");
    }

    if (els.wishes && Array.isArray(variant.wishesParagraphs)) {
      els.wishes.textContent = "";
      variant.wishesParagraphs.forEach(function (text) {
        const p = document.createElement("p");
        p.textContent = text;
        els.wishes.appendChild(p);
      });
    }

    if (els.sigIntro && variant.signatureIntro) {
      els.sigIntro.textContent = variant.signatureIntro;
    }

    if (els.ctaLabel && config.ctaLabel) {
      els.ctaLabel.textContent = config.ctaLabel;
    }

    if (els.closeBtn && config.closeLabel) {
      els.closeBtn.textContent = config.closeLabel;
    }

    if (els.personalName) {
      const hasPersonalName = Boolean(variant.personalName);
      els.personalName.classList.toggle("is-hidden", !hasPersonalName);
      els.personalName.classList.toggle("is-with-logo", hasPersonalName && Boolean(variant.showLogo));
      els.personalName.textContent = variant.personalName || "";
    }

    if (variant.showLogo) {
      if (els.logoLink) {
        els.logoLink.classList.remove("is-hidden");
        if (variant.logoUrl) els.logoLink.href = variant.logoUrl;
      }
      if (els.logoImg && variant.logoSrc) {
        els.logoImg.src = variant.logoSrc;
        els.logoImg.alt = variant.logoAlt || "Logo";
      }
      if (els.logoCaption) {
        els.logoCaption.textContent = variant.logoCaption || "";
      }
    } else {
      if (els.logoLink) {
        els.logoLink.classList.add("is-hidden");
      }
    }
  }

  /* ========================================================================
     2. SILNIK AUDIO (zgodny z iOS Safari, odporny na brak plików MP3)
     ======================================================================== */
  const audioState = {
    music: null,
    sfx: null,
    hasMusic: false,
    hasSfx: false,
    isMuted: false,
    wasStarted: false,
    fadeFrame: null
  };

  function initAudio() {
    const audioCfg = config.audio || {};

    if (audioCfg.musicSrc) {
      const music = new Audio();
      music.src = audioCfg.musicSrc;
      music.loop = true;
      music.preload = "metadata";
      music.volume = 0;

      music.addEventListener("canplaythrough", function () {
        audioState.hasMusic = true;
      }, { once: true });

      music.addEventListener("error", function () {
        audioState.hasMusic = false;
      });

      audioState.music = music;
    }

    if (audioCfg.sfxPaperSrc) {
      const sfx = new Audio();
      sfx.src = audioCfg.sfxPaperSrc;
      sfx.preload = "metadata";
      sfx.volume = audioCfg.sfxVolume != null ? audioCfg.sfxVolume : 0.55;

      sfx.addEventListener("canplaythrough", function () {
        audioState.hasSfx = true;
      }, { once: true });

      sfx.addEventListener("error", function () {
        audioState.hasSfx = false;
      });

      audioState.sfx = sfx;
    }

    if (els.muteBtn) {
      els.muteBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        toggleMute();
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (!audioState.music || !audioState.wasStarted) return;

      if (document.hidden) {
        audioState.music.pause();
      } else if (!audioState.isMuted) {
        audioState.music.play().catch(function () {});
      }
    });
  }

  function fadeInMusic() {
    if (!audioState.music) return;
    if (audioState.fadeFrame) cancelAnimationFrame(audioState.fadeFrame);

    const targetVolume = (config.audio && config.audio.musicVolume != null)
      ? config.audio.musicVolume
      : 0.42;
    const duration = (config.audio && config.audio.fadeInDurationMs) || 1200;
    const startTime = performance.now();

    function step(now) {
      if (audioState.isMuted || !audioState.music) return;
      const progress = Math.min((now - startTime) / duration, 1);
      audioState.music.volume = targetVolume * progress;
      if (progress < 1) {
        audioState.fadeFrame = requestAnimationFrame(step);
      }
    }

    audioState.fadeFrame = requestAnimationFrame(step);
  }

  // Wywoływane SYNCHRONICZNIE wewnątrz kliknięcia (wymóg iOS Safari)
  function triggerAudioOnUserGesture() {
    if (audioState.sfx && audioState.hasSfx && !audioState.isMuted) {
      try {
        audioState.sfx.currentTime = 0;
        const sfxPromise = audioState.sfx.play();
        if (sfxPromise && typeof sfxPromise.catch === "function") {
          sfxPromise.catch(function () {});
        }
      } catch (_) {}
    }

    if (audioState.music && !audioState.wasStarted) {
      try {
        audioState.music.volume = 0;
        const playPromise = audioState.music.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise
            .then(function () {
              audioState.wasStarted = true;
              audioState.hasMusic = true;
              if (els.muteBtn) els.muteBtn.classList.add("is-visible");
              if (!audioState.isMuted) fadeInMusic();
            })
            .catch(function () {
              // Brak pliku MP3 lub blokada przeglądarki - cichy fallback
            });
        }
      } catch (_) {}
    }
  }

  function toggleMute() {
    audioState.isMuted = !audioState.isMuted;

    if (els.muteBtn) {
      els.muteBtn.classList.toggle("is-muted", audioState.isMuted);
      els.muteBtn.setAttribute("aria-pressed", String(audioState.isMuted));
    }

    if (!audioState.music) return;

    if (audioState.isMuted) {
      if (audioState.fadeFrame) cancelAnimationFrame(audioState.fadeFrame);
      audioState.music.pause();
    } else if (audioState.wasStarted) {
      audioState.music.volume = (config.audio && config.audio.musicVolume != null)
        ? config.audio.musicVolume
        : 0.42;
      audioState.music.play().catch(function () {});
    }
  }

  /* ========================================================================
     3. ŚNIEG / ZŁOTE DROBINKI NA <canvas>
     ======================================================================== */
  function initSnow() {
    const canvas = els.snowCanvas;
    if (!canvas || prefersReducedMotion) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const count = (config.animation && config.animation.snowCount) || 40;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = null;

    const particles = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 390;
      height = rect.height || 693;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createParticle(randomY) {
      const isGold = Math.random() < 0.34;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10,
        radius: 1.1 + Math.random() * 2.2,
        speedY: 0.25 + Math.random() * 0.55,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.008 + Math.random() * 0.012,
        driftAmp: 0.25 + Math.random() * 0.45,
        alpha: 0.22 + Math.random() * 0.45,
        color: isGold ? "212, 163, 89" : "244, 239, 230"
      };
    }

    resize();
    for (let i = 0; i < count; i++) {
      particles.push(createParticle(true));
    }

    window.addEventListener("resize", resize);

    function render() {
      if (document.hidden) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.driftPhase += p.driftSpeed;
        p.y += p.speedY;
        p.x += Math.sin(p.driftPhase) * p.driftAmp;

        if (p.y > height + 10) {
          particles[i] = createParticle(false);
          continue;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + p.color + ", " + p.alpha.toFixed(2) + ")";
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(render);
      }
    });

    rafId = requestAnimationFrame(render);
  }

  /* ========================================================================
     4. PARALAKSA 3D POD MYSZKĄ I POŚWIATA (TYLKO DESKTOP)
     ======================================================================== */
  function initDesktopParallax() {
    if (!supportsDesktopHover || prefersReducedMotion || typeof window.gsap === "undefined") {
      return;
    }

    const gsap = window.gsap;
    const shell = els.cardShell;
    if (!shell) return;

    const maxTilt = (config.animation && config.animation.parallaxTiltMaxDeg) || 4.5;
    const ctaShift = (config.animation && config.animation.parallaxCtaShiftPx) || 8;
    const insideShift = (config.animation && config.animation.parallaxInsideShiftPx) || 6;

    const rotXTo = gsap.quickTo(shell, "rotationX", { duration: 0.45, ease: "power3.out" });
    const rotYTo = gsap.quickTo(shell, "rotationY", { duration: 0.45, ease: "power3.out" });
    const ctaXTo = els.ctaWrapper
      ? gsap.quickTo(els.ctaWrapper, "x", { duration: 0.5, ease: "power3.out" })
      : null;
    const ctaYTo = els.ctaWrapper
      ? gsap.quickTo(els.ctaWrapper, "y", { duration: 0.5, ease: "power3.out" })
      : null;
    const insideXTo = els.insideContent
      ? gsap.quickTo(els.insideContent, "x", { duration: 0.55, ease: "power3.out" })
      : null;
    const insideYTo = els.insideContent
      ? gsap.quickTo(els.insideContent, "y", { duration: 0.55, ease: "power3.out" })
      : null;

    function handleMove(e) {
      const rect = shell.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const normX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const normY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      const clampedX = Math.max(-1, Math.min(1, normX));
      const clampedY = Math.max(-1, Math.min(1, normY));

      rotYTo(clampedX * maxTilt);
      rotXTo(-clampedY * maxTilt);

      if (!isOpen && ctaXTo && ctaYTo) {
        ctaXTo(clampedX * ctaShift);
        ctaYTo(clampedY * ctaShift);
      }

      if (isOpen && insideXTo && insideYTo) {
        insideXTo(clampedX * insideShift);
        insideYTo(clampedY * insideShift);
      }

      if (els.sheen) {
        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const py = ((e.clientY - rect.top) / rect.height) * 100;
        els.sheen.style.setProperty("--sheen-x", px.toFixed(1) + "%");
        els.sheen.style.setProperty("--sheen-y", py.toFixed(1) + "%");
        els.sheen.style.opacity = "1";
      }
    }

    function handleLeave() {
      rotXTo(0);
      rotYTo(0);
      if (ctaXTo && ctaYTo) {
        ctaXTo(0);
        ctaYTo(0);
      }
      if (insideXTo && insideYTo) {
        insideXTo(0);
        insideYTo(0);
      }
      if (els.sheen) {
        els.sheen.style.opacity = "0";
      }
    }

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);
  }

  /* ========================================================================
     5. SEKWENCJA OTWIERANIA I ZAMYKANIA 3D (GSAP GATEFOLD TIMELINE)
     ======================================================================== */
  function buildOpenTimeline() {
    if (typeof window.gsap === "undefined") return;
    const gsap = window.gsap;

    const revealItems = els.sceneInside
      ? els.sceneInside.querySelectorAll(".inside-ornament-line, .inside-greeting, .inside-wishes p, .inside-signature, .close-card-btn")
      : [];

    const dur = (config.animation && config.animation.openDurationSec) || 1.2;

    openTimeline = gsap.timeline({
      paused: true,
      onStart: function () {
        isOpen = true;
        if (els.sceneFront) els.sceneFront.classList.add("is-open");
        if (els.sceneInside) els.sceneInside.setAttribute("aria-hidden", "false");
      },
      onReverseComplete: function () {
        isOpen = false;
        if (els.sceneFront) els.sceneFront.classList.remove("is-open");
        if (els.sceneInside) els.sceneInside.setAttribute("aria-hidden", "true");
      }
    });

    if (prefersReducedMotion) {
      openTimeline
        .to([els.ctaWrapper, els.doorLeft, els.doorRight], {
          opacity: 0,
          duration: 0.45,
          ease: "power2.out"
        })
        .fromTo(revealItems, { opacity: 0 }, {
          opacity: 1,
          duration: 0.4,
          stagger: 0.06
        }, "-=0.15");
      return;
    }

    // Stan początkowy wnętrza
    gsap.set(els.insideBg, { scale: 1.04 });
    gsap.set(revealItems, { opacity: 0, y: 22 });

    openTimeline
      // 1. Przycisk CTA delikatnie znika
      .to(els.ctaWrapper, {
        scale: 0.88,
        opacity: 0,
        duration: 0.32,
        ease: "power2.in"
      }, 0)

      // 2. Lewe i prawe skrzydło otwierają się w 3D jak prawdziwy karnet gatefold
      .to(els.doorLeft, {
        rotationY: -102,
        xPercent: -10,
        duration: dur,
        ease: "power3.inOut"
      }, 0.14)
      .to(els.doorRight, {
        rotationY: 102,
        xPercent: 10,
        duration: dur,
        ease: "power3.inOut"
      }, 0.14)

      // Realistyczny cień na odchylanych skrzydłach
      .to([els.shadeLeft, els.shadeRight], {
        opacity: 0.9,
        duration: dur * 0.72,
        ease: "power2.inOut"
      }, 0.14)

      // Delikatne wygaszenie skrzydeł pod sam koniec obrotu
      .to([els.doorLeft, els.doorRight], {
        opacity: 0,
        duration: 0.35,
        ease: "power1.out"
      }, 0.14 + dur * 0.68)

      // 3. Wnętrze nabiera głębi, a treść wpływa płynnie z wyraźnym odstępem po otwarciu skrzydeł
      .to(els.insideBg, {
        scale: 1,
        duration: 1.15,
        ease: "power2.out"
      }, 0.45)
      .to(revealItems, {
        opacity: 1,
        y: 0,
        duration: 1.05,
        stagger: 0.22,
        ease: "power2.out"
      }, 1.28);
  }

  function enterMobileFullscreen() {
    if (supportsDesktopHover) return;
    if (config.animation && config.animation.fullscreenOnMobileOpen === false) return;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;

    const docEl = document.documentElement;
    try {
      if (typeof docEl.requestFullscreen === "function") {
        const res = docEl.requestFullscreen({ navigationUI: "hide" });
        if (res && typeof res.catch === "function") {
          res.catch(function () {});
        }
      } else if (typeof docEl.webkitRequestFullscreen === "function") {
        docEl.webkitRequestFullscreen();
      }
    } catch (_) {}
  }

  function exitMobileFullscreen() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) return;
    try {
      if (typeof document.exitFullscreen === "function") {
        const res = document.exitFullscreen();
        if (res && typeof res.catch === "function") {
          res.catch(function () {});
        }
      } else if (typeof document.webkitExitFullscreen === "function") {
        document.webkitExitFullscreen();
      }
    } catch (_) {}
  }

  function handleOpenCard() {
    if (isOpen) return;
    triggerAudioOnUserGesture();
    enterMobileFullscreen();

    if (openTimeline) {
      openTimeline.timeScale(1).play();
    } else if (els.sceneFront) {
      els.sceneFront.style.display = "none";
      isOpen = true;
    }
  }

  function handleCloseCard(e) {
    if (e) e.stopPropagation();
    if (!isOpen) return;
    exitMobileFullscreen();

    if (openTimeline) {
      openTimeline.timeScale(1.6).reverse();
    } else if (els.sceneFront) {
      els.sceneFront.style.display = "";
      isOpen = false;
    }
  }

  function bindEvents() {
    if (els.openBtn) {
      els.openBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        handleOpenCard();
      });
    }

    // Kliknięcie dowolnego miejsca na zamkniętym froncie również otwiera kartkę
    if (els.sceneFront) {
      els.sceneFront.addEventListener("click", function () {
        if (!isOpen) handleOpenCard();
      });
    }

    if (els.closeBtn) {
      els.closeBtn.addEventListener("click", handleCloseCard);
    }

    // Obsługa klawiatury (Escape zamyka otwartą kartkę)
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) {
        handleCloseCard();
      }
    });
  }

  /* ========================================================================
     START
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    applyContentAndPersonalization();
    initAudio();
    initSnow();
    buildOpenTimeline();
    initDesktopParallax();
    bindEvents();
  });
})();
