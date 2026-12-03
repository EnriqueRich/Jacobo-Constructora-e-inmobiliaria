(() => {
  const hero = document.querySelector('[data-home-motion]');
  const video = hero?.querySelector('video');
  const pause = hero?.querySelector('button[data-motion-control]');
  if (!video || !pause || !video.canPlayType('video/mp4')) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const rect = hero.getBoundingClientRect();
  let inView = Math.max(0, Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top)) >= rect.height * .20;
  let pausedByVisitor = false;
  let failed = false;
  let pending = false;
  const mayAnimate = () => !motion.matches && !connection?.saveData;
  video.defaultMuted = true;
  video.muted = true;
  const sync = () => {
    if (failed) return;
    const shouldPlay = mayAnimate() && !pausedByVisitor && inView && !document.hidden;
    video.autoplay = shouldPlay;
    if (!shouldPlay) {
      if (!video.paused) video.pause();
      if (!mayAnimate()) pause.hidden = true;
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    if (!video.paused || pending) return;
    pending = true;
    Promise.resolve(video.play()).catch(() => {
      // No se solicita un toque: si el navegador impide el arranque,
      // queda la imagen de respaldo y la navegación sigue disponible.
      if (!hero.hasAttribute('data-video-ready')) pause.hidden = true;
    }).finally(() => { pending = false; });
  };
  video.addEventListener('playing', () => {
    hero.setAttribute('data-video-ready', '');
    pause.hidden = !mayAnimate();
  });
  video.addEventListener('error', () => {
    failed = true;
    hero.setAttribute('data-video-failed', '');
    pause.hidden = true;
  });
  pause.addEventListener('click', () => {
    pausedByVisitor = !pausedByVisitor;
    pause.setAttribute('aria-pressed', String(pausedByVisitor));
    sync();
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
