(() => {
  const hero = document.querySelector('[data-home-motion]');
  if (!hero) return;
  const video = hero.querySelector('video');
  const button = hero.querySelector('button[data-motion-control]');
  if (!video || !button || !video.canPlayType('video/mp4')) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let inView = !('IntersectionObserver' in window);
  let choice = null;
  let failed = false;
  video.muted = true;
  const wantsMotion = () => choice ?? (!motion.matches && !connection?.saveData);
  const updateLabel = () => {
    button.textContent = video.paused ? 'Reproducir video de fondo' : 'Pausar video de fondo';
  };
  const sync = () => {
    if (failed) return;
    if (!wantsMotion() || !inView || document.hidden) {
      if (!video.paused) video.pause();
      updateLabel();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(updateLabel);
  };
  video.addEventListener('playing', () => {
    hero.setAttribute('data-video-ready', '');
    updateLabel();
  });
  video.addEventListener('pause', updateLabel);
  video.addEventListener('error', () => {
    failed = true;
    hero.removeAttribute('data-video-ready');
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
  button.hidden = false;
  sync();
})();
