(() => {
  const hero = document.querySelector('[data-home-motion]');
  if (!hero) return;
  const video = hero.querySelector('video');
  const button = hero.querySelector('button[data-motion-control]');
  if (!video || !button || !video.canPlayType('video/mp4')) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const r = hero.getBoundingClientRect();
  let inView = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) >= r.height * .20;
  let choice = null;
  let failed = false;
  let pending = false;
  video.defaultMuted = true;
  video.muted = true;
  const wantsMotion = () => choice ?? (!motion.matches && !connection?.saveData);
  const updateLabel = () => {
    button.textContent = video.paused ? 'Reproducir video de fondo' : 'Pausar video de fondo';
  };
  const sync = () => {
    if (failed) return;
    const shouldPlay = wantsMotion() && inView && !document.hidden;
    video.autoplay = shouldPlay;
    if (!shouldPlay) {
      if (!video.paused) video.pause();
      if (!wantsMotion()) button.hidden = false;
      updateLabel();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    if (!video.paused || pending) return;
    pending = true;
    video.play().catch(() => {
      if (!failed && inView && wantsMotion() && !document.hidden) {
        updateLabel();
        button.hidden = false;
      }
    }).finally(() => { pending = false; });
  };
  video.addEventListener('playing', () => {
    updateLabel();
    button.hidden = false;
  });
  video.addEventListener('pause', updateLabel);
  video.addEventListener('error', () => {
    failed = true;
    hero.setAttribute('data-video-failed', '');
    button.hidden = true;
  });
  button.addEventListener('click', () => { choice = video.paused; sync(); });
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
