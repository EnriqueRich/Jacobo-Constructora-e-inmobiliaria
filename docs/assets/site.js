const header = document.querySelector('[data-header]');
const toggle = header?.querySelector('[data-menu-toggle]');
const navigation = header?.querySelector('#menu-principal');
const headerActions = toggle?.parentElement;

if (header && toggle && navigation && headerActions) {
  const desktop = window.matchMedia('(min-width: 861px)');
  const setMenu = (open, restoreFocus = false) => {
    header.toggleAttribute('data-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (restoreFocus && !desktop.matches) toggle.focus();
  };
  const syncNavigationOrder = () => {
    if (desktop.matches) headerActions.before(navigation);
    else headerActions.after(navigation);
    setMenu(false);
  };
  header.setAttribute('data-enhanced', '');
  toggle.hidden = false;
  toggle.addEventListener('click', () => setMenu(!header.hasAttribute('data-menu-open')));
  headerActions.querySelector('.header-cta')?.addEventListener('click', () => setMenu(false));
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.hasAttribute('data-menu-open')) setMenu(false, true);
  });
  document.addEventListener('pointerdown', event => {
    if (!header.contains(event.target) && header.hasAttribute('data-menu-open')) setMenu(false);
  });
  desktop.addEventListener('change', syncNavigationOrder);
  syncNavigationOrder();
}

if ('IntersectionObserver' in window && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const revealTargets = [
    '.section-head', '.service-entry', '.editorial-photo', '.editorial-copy',
    '.home-equipment-grid > li', '.steps > li', '.faq-list', '.home-quote-intro',
    '.interior-visual', '.interior-closing > .wrap',
  ];
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('motion-arrival');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll(revealTargets.join(', ')).forEach(element => observer.observe(element));
}
// Deja libres los controles de cotización que ya están a la vista.
const whatsappButton = document.querySelector('.jacobo-wa');
if (whatsappButton && 'IntersectionObserver' in window) {
  const inlineActions = document.querySelectorAll(
    '[data-primary-action], .lead-form [data-lead-submit], .contact-module .form-field :is(input, select, textarea)'
  );
  const visibleActions = new Set();
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= .35) visibleActions.add(entry.target);
      else visibleActions.delete(entry.target);
    }
    whatsappButton.toggleAttribute('data-cta-inline', visibleActions.size > 0);
  }, { rootMargin: '-76px 0px 0px', threshold: [.35] });
  inlineActions.forEach(action => visibility.observe(action));
}
