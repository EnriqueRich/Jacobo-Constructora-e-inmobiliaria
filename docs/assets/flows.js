(() => {
  const siteRoot = new URL('../', document.currentScript.src);
  const STORAGE_KEY = 'jacobo-equipment-selection';
  const RENTAL_DRAFT_KEY = 'jacobo-rental-draft';
  const VERSION = 1;
  const MAX_QUANTITY = 99;
  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const cart = document.querySelector('[data-cart]');
  const countLabels = [...document.querySelectorAll('[data-selection-count]')];
  const addForms = [...document.querySelectorAll('form[data-add-form]')];
  const announced = document.getElementById('selection-announcement');
  const parse = (value, fallback) => {
    try { return JSON.parse(value) ?? fallback; } catch { return fallback; }
  };
  const catalog = new Map(parse(cart?.dataset.catalog, null)?.map(item => [item.slug, item]));
  if (cart && !cart.dataset.catalog) {
    for (const card of document.querySelectorAll('[data-equipment-card]')) {
      const slug = card.querySelector('[data-add-equipment]')?.dataset.addEquipment;
      const name = card.querySelector('h3')?.textContent.trim();
      const image = card.querySelector('.equipment-image')?.src;
      if (slug && name) catalog.set(slug, { slug, name, image });
    }
  }
  const listedSlugs = parse(document.querySelector('[data-equipment-slugs]')?.dataset.equipmentSlugs, null);
  const allowed = new Set(listedSlugs || [...catalog.keys(), ...addForms.map(form => form.querySelector('[data-add-equipment]')?.dataset.addEquipment)]);
  const checkSlug = slug => typeof slug === 'string' && validSlug.test(slug) && (!listedSlugs || allowed.has(slug));
  const quantity = value => /^\d+$/.test(String(value)) && Number(value) > 0 && Number(value) <= MAX_QUANTITY ? Number(value) : null;
  const itemsArea = cart?.querySelector('[data-cart-items]');
  const empty = cart?.querySelector('[data-cart-empty]');
  const cartStatus = cart?.querySelector('[data-cart-status]');
  const cartFoot = cart?.querySelector('[data-cart-foot]');
  const captureArea = [...(cart?.querySelectorAll('[data-cart-capture]') || [])];
  const whatsapp = cart?.querySelector('[data-cart-whatsapp]');
  const cartLead = cart?.querySelector('[data-lead-form="cart"]');
  const draftFields = ['name', 'area', 'startDate', 'endDate', 'message'];

  function restoreRentalDraft() {
    if (!cartLead) return;
    try {
      const draft = parse(sessionStorage.getItem(RENTAL_DRAFT_KEY), {});
      for (const key of draftFields) {
        const field = cartLead.elements.namedItem(key);
        if (field && typeof draft[key] === 'string') field.value = draft[key];
      }
    } catch { /* The form remains available if tab storage is blocked. */ }
  }

  function saveRentalDraft(event) {
    if (!draftFields.includes(event.target.name)) return;
    const fields = draftFields.map(key => [key, cartLead.elements.namedItem(key)?.value || '']);
    try { sessionStorage.setItem(RENTAL_DRAFT_KEY, JSON.stringify(Object.fromEntries(fields))); } catch { /* Keep the current form values. */ }
  }

  function readSelection(raw) {
    const data = parse(raw, {});
    const saved = new Map();
    if (data.version !== VERSION || !Array.isArray(data.items)) return saved;
    for (const item of data.items.slice(0, 40)) {
      const count = quantity(item?.quantity);
      if (checkSlug(item?.slug) && count) saved.set(item.slug, count);
    }
    return saved;
  }

  let selected = new Map();
  try { selected = readSelection(localStorage.getItem(STORAGE_KEY)); } catch { /* The selection still works in this tab. */ }

  function persistSelection() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, items: selectedItems() })); } catch { /* Keep in-tab selection. */ }
  }

  function selectedItems() {
    return [...selected].map(([slug, count]) => ({ slug, quantity: count }));
  }

  function say(text) {
    if (announced) announced.textContent = text;
  }

  function updateCount() {
    const count = [...selected.values()].reduce((total, amount) => total + amount, 0);
    for (const label of countLabels) {
      label.textContent = String(count);
      label.hidden = count === 0;
      label.closest('a')?.setAttribute('aria-label', count ? `Mi solicitud de equipos, ${count} ${count === 1 ? 'unidad' : 'unidades'}` : 'Mi solicitud de equipos');
    }
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function cartItem(item, amount) {
    const row = element('li', 'cart-item');
    if (item.image) {
      const image = element('img', 'cart-image');
      image.src = item.image;
      image.alt = '';
      image.width = 80;
      image.height = 80;
      row.append(image);
    }
    const title = element('a', 'cart-item-title', item.name);
    title.href = new URL("maquinaria/" + encodeURIComponent(item.slug) + "/index.html", siteRoot);
    const choose = element('label', 'cart-quantity');
    choose.append(element('span', '', 'Cantidad'));
    const input = element('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = 1;
    input.max = MAX_QUANTITY;
    input.value = amount;
    input.dataset.cartQuantity = item.slug;
    input.setAttribute('aria-label', `Cantidad de ${item.name}`);
    choose.append(input);
    const remove = element('button', 'cart-remove', 'Quitar');
    remove.type = 'button';
    remove.dataset.cartRemove = item.slug;
    remove.setAttribute('aria-label', `Quitar ${item.name}`);
    row.append(title, choose, remove);
    return row;
  }

  function updateWhatsapp() {
    if (!whatsapp) return;
    const messages = ['Hola, Jacobo. Quiero consultar disponibilidad para estos equipos:'];
    for (const [slug, amount] of selected) {
      const item = catalog.get(slug);
      if (item) messages.push(`${amount} × ${item.name}`);
    }
    // El enlace transporta solo el contexto de renta. Los datos personales permanecen en el formulario.
    const first = cartLead?.elements.namedItem('startDate')?.value;
    const last = cartLead?.elements.namedItem('endDate')?.value;
    if (first && last && first <= last) messages.push(`Fechas: ${first} a ${last}.`);
    whatsapp.href = `https://wa.me/${whatsapp.dataset.cartWhatsapp}?text=${encodeURIComponent(messages.join('\n'))}`;
  }

  function renderCart() {
    if (!itemsArea) return;
    const rows = [...selected].flatMap(([slug, amount]) => {
      const item = catalog.get(slug);
      return item ? [cartItem(item, amount)] : [];
    });
    itemsArea.replaceChildren(...rows);
    itemsArea.hidden = !rows.length;
    empty.hidden = !!rows.length;
    cartFoot.hidden = !rows.length;
    captureArea.forEach(panel => { panel.hidden = !rows.length; });
    updateWhatsapp();
  }

  restoreRentalDraft();
  cartLead?.addEventListener('input', saveRentalDraft);
  cartLead?.addEventListener('change', saveRentalDraft);
  updateCount();
  renderCart();
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try { selected = readSelection(localStorage.getItem(STORAGE_KEY)); } catch { /* Keep in-tab selection. */ }
    restoreRentalDraft();
    updateCount();
    renderCart();
  });
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    selected = readSelection(event.newValue);
    updateCount();
    renderCart();
  });

  for (const form of addForms) {
    const button = form.querySelector('[data-add-equipment]');
    const fixedSlug = button?.dataset.addEquipment;
    const picker = form.elements.namedItem('equipment');
    if (picker) {
      for (const item of catalog.values()) picker.add(new Option(item.name, item.slug));
      if (!catalog.size) continue;
    } else if (!checkSlug(fixedSlug)) continue;
    const feedback = element('p', 'selection-error');
    feedback.hidden = true;
    form.append(feedback);
    const addingError = message => {
      feedback.textContent = message;
      feedback.hidden = false;
      say(message);
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      const slug = picker?.value || fixedSlug;
      if (!checkSlug(slug) || (picker && !catalog.has(slug))) {
        addingError('Elige un equipo para agregarlo al carrito.');
        picker?.focus();
        return;
      }
      const field = form.elements.namedItem('quantity');
      const count = quantity(field?.value ?? 1);
      if (!count) {
        addingError(`Elige una cantidad entre 1 y ${MAX_QUANTITY}.`);
        return;
      }
      const old = selected.get(slug) || 0;
      if (old + count > MAX_QUANTITY) {
        addingError(`El límite por equipo es ${MAX_QUANTITY} unidades por solicitud. Revisa tu selección.`);
        return;
      }
      feedback.hidden = true;
      selected.set(slug, old + count);
      persistSelection();
      updateCount();
      renderCart();
      const item = catalog.get(slug);
      const message = item ? `${count} × ${item.name} agregado a tu solicitud.` : 'Equipo agregado. Revisa tu selección en Mi solicitud de equipos.';
      say(message);
      button.dataset.added = 'true';
      const prior = button.textContent;
      if (!button.dataset.label) button.dataset.label = prior;
      button.textContent = 'Agregado';
      clearTimeout(button.addedTimer);
      button.addedTimer = setTimeout(() => {
        button.textContent = button.dataset.label;
        delete button.dataset.added;
      }, 1700);
    });
    form.hidden = false;
  }

  itemsArea?.addEventListener('change', event => {
    const field = event.target;
    const slug = field.dataset.cartQuantity;
    if (!slug || !selected.has(slug)) return;
    const count = quantity(field.value);
    if (!count) {
      field.value = selected.get(slug);
      const message = `Conservamos la cantidad anterior. Ingresa un número entero entre 1 y ${MAX_QUANTITY}.`;
      if (cartStatus) { cartStatus.hidden = false; cartStatus.textContent = message; }
      say(message);
      return;
    }
    if (cartStatus) cartStatus.hidden = true;
    selected.set(slug, count);
    persistSelection();
    updateCount();
    updateWhatsapp();
    say('Cantidad actualizada.');
  });

  itemsArea?.addEventListener('click', event => {
    const remove = event.target.closest('[data-cart-remove]');
    if (!remove) return;
    const index = [...itemsArea.querySelectorAll('[data-cart-remove]')].indexOf(remove);
    selected.delete(remove.dataset.cartRemove);
    if (cartStatus) cartStatus.hidden = true;
    persistSelection();
    updateCount();
    renderCart();
    const remaining = itemsArea.querySelectorAll('[data-cart-remove]');
    (remaining[Math.min(index, remaining.length - 1)] ?? empty.querySelector('a'))?.focus();
    say('Equipo retirado de tu solicitud.');
  });

  function cleanErrors(form) {
    form.querySelectorAll('[data-field-error]').forEach(node => { node.hidden = true; node.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
  }

  function initForm(form) {
    const isCart = form.dataset.leadForm === 'cart';
    const field = key => form.elements.namedItem(key);
    const serviceField = field('service');
    const workField = field('work');
    const equipField = field('equipment');
    const submit = form.querySelector('[data-lead-submit]');
    const status = form.querySelector('[data-form-status]');
    const chooseAmount = form.querySelector('[data-contact-quantity]');
    const contexts = [...form.querySelectorAll('[data-service-fields]')];

    let lastNavigation = -Infinity;

    function serviceCategory() {
      if (isCart) return 'maquinaria';
      return serviceField?.selectedOptions?.[0]?.dataset.serviceCategory || serviceField?.value;
    }

    function updateContext() {
      const current = serviceCategory();
      for (const context of contexts) {
        const active = context.dataset.serviceFields === current;
        context.hidden = !active;
        context.querySelectorAll('input, select, textarea').forEach(element => { element.disabled = !active; });
      }
      if (chooseAmount) {
        const show = current === 'maquinaria' && !!equipField?.value;
        chooseAmount.hidden = !show;
        field('quantity').disabled = !show;
      }
      submit.textContent = 'Continuar en WhatsApp';
      updateWhatsapp();
    }

    function showStatus(message, kind, focus = false) {
      status.hidden = false;
      status.dataset.kind = kind;
      status.textContent = message;
      if (focus) status.focus();
    }

    function setErrors(errors) {
      let first;
      for (const node of form.querySelectorAll('[data-field-error]')) {
        const key = node.dataset.fieldError;
        if (typeof errors[key] !== 'string') continue;
        node.textContent = errors[key];
        node.hidden = false;
        const input = field(key);
        if (input) { input.setAttribute('aria-invalid', 'true'); first ??= input; }
      }
      return first;
    }

    if (!isCart) {
      const params = new URLSearchParams(location.search);
      const requested = params.get('servicio');
      if (serviceField?.options && [...serviceField.options].some(option => option.value === requested)) serviceField.value = requested;
      if (serviceCategory() === 'maquinaria' && equipField && [...equipField.options].some(option => option.value && option.value === params.get('equipo'))) {
        equipField.value = params.get('equipo');
        field('quantity').value = quantity(params.get('cantidad')) ?? 1;
      }
      if (serviceCategory() === 'construccion' && params.get('tipo') === 'diseno' && workField) workField.value = 'Diseño de proyectos';
    }
    if (workField) {
      for (const link of document.querySelectorAll('[data-quote-work]')) {
        link.addEventListener('click', event => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          workField.value = link.dataset.quoteWork;
        });
      }
    }
    updateContext();
    submit.disabled = false;
    form.addEventListener('change', event => {
      if (event.target === serviceField || event.target === equipField) { cleanErrors(form); updateContext(); }
      if (isCart && ['startDate', 'endDate'].includes(event.target.name)) updateWhatsapp();
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (performance.now() - lastNavigation < 1400) return;
      cleanErrors(form);
      const data = Object.fromEntries(new FormData(form));
      if (String(data.website ?? '').trim()) {
        showStatus('No pudimos preparar tu mensaje. Usa el enlace directo de WhatsApp.', 'error', true);
        return;
      }
      const service = serviceCategory();
      const serviceNames = {
        construccion: 'Construcción y diseño',
        maquinaria: 'Renta de maquinaria',
        inmobiliaria: 'Servicios inmobiliarios',
      };
      if (!Object.hasOwn(serviceNames, service)) {
        setErrors({ service: 'Elige un servicio para continuar.' })?.focus();
        return;
      }
      if (data.startDate && data.endDate && data.endDate < data.startDate) {
        const error = setErrors({ endDate: 'La fecha de fin debe coincidir con la de inicio o ser posterior.' });
        showStatus('Revisa las fechas de tu solicitud.', 'error');
        error?.focus();
        return;
      }
      const chosenService = serviceField?.selectedOptions?.[0];
      const serviceName = chosenService?.dataset.serviceCategory ? chosenService.textContent.trim() : serviceNames[service];
      if (field('message')?.required && !String(data.message ?? '').trim()) {
        const error = setErrors({ message: 'Cuéntanos qué necesitas para continuar.' });
        error?.focus();
        return;
      }
      const lines = [service === 'inmobiliaria' ? 'Hola, Jacobo. Quiero hacer una consulta inmobiliaria.' : 'Hola, Jacobo. Quiero solicitar una cotización.', 'Servicio: ' + serviceName];
      const add = (label, value) => {
        const clean = String(value ?? '').trim();
        if (clean) lines.push(label + ': ' + clean);
      };
      add('Nombre', data.name);
      add('Colonia o municipio', data.area);
      if (service === 'construccion') {
        add('Tipo de trabajo', data.work);
        add('Etapa del proyecto', data.stage);
        add('Dimensiones aproximadas', data.dimensions);
        add('Inicio deseado', data.preferredDate);
      } else if (service === 'inmobiliaria') {
        add('Operación', data.operation);
        add('Tipo de inmueble', data.propertyType);
        add('Referencia', data.reference);
        add('Presupuesto aproximado', data.budget);
      } else {
        if (isCart) {
          const equipment = selectedItems().flatMap(item => {
            const title = catalog.get(item.slug)?.name;
            return title ? [item.quantity + ' × ' + title] : [];
          });
          if (!equipment.length) {
            showStatus('Agrega al menos un equipo antes de continuar.', 'error', true);
            return;
          }
          lines.push('Equipos:', ...equipment);
        } else if (data.equipment) {
          const title = equipField?.selectedOptions[0]?.textContent.trim();
          const count = quantity(data.quantity);
          if (!title || !count) {
            setErrors({ quantity: 'Indica una cantidad válida para el equipo.' })?.focus();
            return;
          }
          add('Equipo', count + ' × ' + title);
        }
        add('Fecha de inicio', data.startDate);
        add('Fecha de fin', data.endDate);
      }
      add(service === 'inmobiliaria' ? 'Consulta' : 'Detalles', data.message);
      const url = 'https://wa.me/529934752149?text=' + encodeURIComponent(lines.join('\n'));
      if (url.length > 6000) {
        showStatus('El mensaje es demasiado largo para abrirlo en WhatsApp. Acorta los detalles e inténtalo otra vez.', 'error', true);
        return;
      }
      lastNavigation = performance.now();
      showStatus('Abriendo WhatsApp. Revisa el mensaje y pulsa Enviar en el chat.', 'hint');
      window.location.assign(url);
    });
  }

  document.querySelectorAll('[data-lead-form]').forEach(initForm);
})();
