function searchable(value) {
  return value.normalize('NFD').replace(/\p{Mark}/gu, '').toLocaleLowerCase('es-MX').trim();
}

function activateCatalog(catalog) {
  const controls = catalog.querySelector('[data-catalog-controls]');
  const search = catalog.querySelector('[data-catalog-search]');
  const count = catalog.querySelector('[data-catalog-count]');
  const empty = catalog.querySelector('[data-catalog-empty]');
  const reset = catalog.querySelector('[data-catalog-reset]');
  const filters = Array.from(catalog.querySelectorAll('[data-catalog-filter]'));
  const cards = Array.from(catalog.querySelectorAll('[data-equipment-card]'), (card) => ({
    card,
    category: card.dataset.category,
    text: searchable(card.dataset.search),
  }));
  let selected = '';

  function refresh() {
    const words = searchable(search.value).split(/\s+/).filter(Boolean);
    let visible = 0;

    for (const entry of cards) {
      const matches = (!selected || entry.category === selected) && words.every((word) => entry.text.includes(word));
      entry.card.hidden = !matches;
      if (matches) visible += 1;
    }

    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.catalogFilter === selected));
    count.textContent = visible === 1 ? '1 equipo' : `${visible} equipos`;
    empty.hidden = visible !== 0;
  }

  search.addEventListener('input', refresh);
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      selected = filter.dataset.catalogFilter;
      refresh();
    });
  }

  reset.addEventListener('click', () => {
    selected = '';
    search.value = '';
    refresh();
    search.focus();
  });

  controls.hidden = false;
  refresh();
}

const catalog = document.querySelector('[data-catalog]');
if (catalog) activateCatalog(catalog);

const contextualLink = document.querySelector('[data-contact-equipment]');
const requestedQuantity = document.querySelector('.equipment-add-featured input[name="quantity"]');
if (contextualLink && requestedQuantity) {
  const originalHref = contextualLink.getAttribute('href');

  function updateQuantityLink() {
    const value = requestedQuantity.valueAsNumber;
    const url = new URL(originalHref, document.baseURI);
    if (requestedQuantity.validity.valid && Number.isInteger(value) && value > 1 && value <= 99) {
      url.searchParams.set('cantidad', String(value));
    }
    contextualLink.href = url.href;
  }

  requestedQuantity.addEventListener('input', updateQuantityLink);
  window.addEventListener('pageshow', updateQuantityLink);
  updateQuantityLink();
}
