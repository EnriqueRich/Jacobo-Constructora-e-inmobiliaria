(() => {
  const nodes = [...document.querySelectorAll('[data-profundidad]')];
  if (!nodes.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const live = new Set();
  let queued = 0;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const set = (el, key, val) => el.style.setProperty(key, val);
  const previous = new WeakMap();
  function paint() {
    queued = 0;
    if (reduce.matches || document.hidden) return;
    const h = window.innerHeight || document.documentElement.clientHeight;
    const ranges = [...live].map((el) => [el, el.getBoundingClientRect()]);
    for (const [el, rect] of ranges) {
      const progress = rect.height > 0 ? clamp((h - rect.top) / (h + rect.height * .35)) : 0;
      if (Math.abs((previous.get(el) ?? -1) - progress) < .005) continue;
      previous.set(el, progress);
      const off = (progress - .5) * 2;
      set(el, '--depth-lift', (off * -27).toFixed(2) + 'px');
      set(el, '--depth-tilt', (off * -12).toFixed(2) + 'deg');
      set(el, '--depth-counter', (off * 5).toFixed(2) + 'deg');
      el.dispatchEvent(new CustomEvent('jacobo-depth', { detail: { progress } }));
    }
  }
  function enqueue() {
    if (!queued && !reduce.matches && live.size) queued = requestAnimationFrame(paint);
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          live.add(entry.target);
        } else live.delete(entry.target);
      }
      enqueue();
    }, { rootMargin: '45px' });
    nodes.forEach((el) => io.observe(el));
  } else {
    nodes.forEach((el) => live.add(el));
  }
  function preferenceChanged() {
    for (const el of nodes) {
      previous.delete(el);
      if (reduce.matches) {
        ['--depth-lift','--depth-tilt','--depth-counter'].forEach((p) => el.style.removeProperty(p));
        el.dispatchEvent(new CustomEvent('jacobo-depth-reset'));
      }
    }
    enqueue();
  }
  if (reduce.addEventListener) reduce.addEventListener('change', preferenceChanged);
  else if (reduce.addListener) reduce.addListener(preferenceChanged);
  window.addEventListener('scroll', enqueue, { passive: true });
  window.addEventListener('resize', enqueue, { passive: true });
  document.addEventListener('visibilitychange', enqueue);
  enqueue();
})();
