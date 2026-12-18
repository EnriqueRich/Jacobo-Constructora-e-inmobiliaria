(() => {
  const hero = document.querySelector('[data-home-motion]');
  const video = hero?.querySelector('video');
  const poster = hero?.querySelector('.home-motion__poster');
  const control = hero?.querySelector('[data-motion-control]');
  if (!video?.canPlayType('video/mp4') || !poster || !control) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 800px) and (any-pointer: fine)');
  const connection = navigator.connection;
  const canStartAutomatically = () => desktop.matches && !motion.matches &&
    !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType);

  let inView = false;
  let manuallyPaused = false;
  let posterPainted = false;
  let automaticStartAttempted = false;

  function updateControl(playing) {
    const label = playing ? 'Pausar video de fondo' : 'Reproducir video de fondo';
    control.dataset.motionAction = playing ? 'pause' : 'play';
    control.setAttribute('aria-label', label);
    control.title = label;
  }

  function start() {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => updateControl(false));
  }

  function sync() {
    if (!inView || document.hidden || motion.matches) {
      if (!video.paused) video.pause();
      return;
    }
    if (posterPainted && !manuallyPaused && !automaticStartAttempted && canStartAutomatically()) {
      automaticStartAttempted = true;
      start();
    }
  }

  control.hidden = false;
  control.addEventListener('click', () => {
    automaticStartAttempted = true;
    if (video.paused || video.ended) {
      manuallyPaused = false;
      start();
    } else {
      manuallyPaused = true;
      video.pause();
    }
  });
  video.addEventListener('playing', () => {
    hero.setAttribute('data-video-ready', '');
    updateControl(true);
  });
  for (const event of ['pause', 'ended']) video.addEventListener(event, () => updateControl(false));
  video.addEventListener('error', () => {
    hero.removeAttribute('data-video-ready');
    control.hidden = true;
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .2;
      sync();
    }, { threshold: [.2] }).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener?.('change', () => {
    if (motion.matches) hero.removeAttribute('data-video-ready');
    sync();
  });
  desktop.addEventListener?.('change', sync);
  connection?.addEventListener?.('change', sync);

  const waitForPoster = poster.decode ? poster.decode().catch(() => {}) : Promise.resolve();
  waitForPoster.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    posterPainted = true;
    sync();
  })));
})();
