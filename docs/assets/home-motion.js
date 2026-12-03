(() => {
  const hero = document.querySelector('[data-home-motion]');
  const video = hero?.querySelector('video');
  const button = hero?.querySelector('button[data-motion-control]');
  if (!video || !button || !video.canPlayType('video/mp4')) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const r = hero.getBoundingClientRect();
  let inView = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) >= r.height * .20;
  let optedIn = false, pausedByVisitor = false, blocked = false, error = false;
  let pending = false, requestId = 0, watchdog;
  const preferencesAllow = () => !motion.matches && !connection?.saveData;
  const visible = () => inView && !document.hidden;
  video.defaultMuted = video.muted = true;
  video.playsInline = true;

  const show = action => {
    button.dataset.motionAction = action;
    const name = action === 'pause' ? 'Pausar video de fondo' : 'Reproducir video de fondo';
    button.setAttribute('aria-label', name);
    button.title = name;
    button.hidden = false;
  };
  const offerPlay = () => {
    if (error || !visible() || !video.paused) return;
    blocked = true;
    video.autoplay = false;
    show('play');
  };
  const play = manual => {
    if (error || !visible() || (!manual && pending)) return;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    const id = ++requestId;
    pending = true;
    Promise.resolve(video.play()).catch(e => {
      if (id === requestId && e?.name !== 'AbortError' && !pausedByVisitor) offerPlay();
    }).finally(() => { if (id === requestId) pending = false; });
  };
  const sync = () => {
    if (error) return;
    const allowed = optedIn || preferencesAllow();
    const playNow = visible() && allowed && !pausedByVisitor && !blocked;
    video.autoplay = playNow;
    if (playNow) {
      if (video.paused) play(false);
    } else {
      if (!video.paused) video.pause();
      if (visible() && (!allowed || blocked || pausedByVisitor)) show('play');
    }
  };
  video.addEventListener('canplay', () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (video.paused && video.currentTime === 0 && !pausedByVisitor) offerPlay();
    }, 1800);
  });
  video.addEventListener('playing', () => {
    clearTimeout(watchdog);
    blocked = false;
    show('pause');
  });
  video.addEventListener('error', () => {
    clearTimeout(watchdog);
    error = true;
    hero.setAttribute('data-video-failed', '');
    button.hidden = true;
  });
  button.addEventListener('click', () => {
    if (button.dataset.motionAction === 'pause') {
      // Cancela cualquier intento anterior y respeta la pausa al volver arriba.
      requestId++;
      pending = false;
      pausedByVisitor = true;
      video.autoplay = false;
      video.pause();
      show('play');
    } else {
      optedIn = true;
      pausedByVisitor = blocked = false;
      // El navegador debe recibir play() dentro del clic, no tras un temporizador.
      play(true);
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .20;
      sync();
    }, {threshold: [.20]}).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener?.('change', sync);
  connection?.addEventListener?.('change', sync);
  sync();
})();
