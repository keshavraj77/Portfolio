// Portfolio examples use local sample data. No requests go to the model or to data providers.
(() => {
  const root = document.querySelector('#ui-demo');
  const get = selector => root.querySelector(selector);
  const question = get('#ui-question');
  const data = get('.data-view');
  const showData = value => { get('pre').textContent = JSON.stringify(value, null, 2); };
  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // The renderer accepts data only. All markup and controls belong to the client.
  const replies = {
    chart: { type: 'chart', title: 'Orders this week', values: { Mon: 45, Tue: 72, Wed: 56, Thu: 89, Fri: 110 } },
    compare: {
      type: 'comparison',
      title: 'Shipping options',
      rows: [
        ['Standard', '4 days', '$4'],
        ['Express', '2 days', '$9'],
        ['Priority', 'Next day', '$14'],
      ],
    },
    list: {
      type: 'checklist',
      title: 'Return an order',
      items: ['Print the return label', 'Pack the item', 'Schedule pickup'],
    },
  };
  const checked = new Set();
  function renderSimple(key) {
    const reply = replies[key];
    const container = get('#simple-reply');
    showData(reply);
    const title = document.createElement('strong');
    title.textContent = reply.title;
    container.replaceChildren(title);
    if (reply.type === 'chart') {
      const peak = Math.max(...Object.values(reply.values));
      for (const [day, volume] of Object.entries(reply.values)) {
        const row = element('div');
        row.className = 'chart-row';
        const bar = element('i');
        bar.style.width = (volume / peak) * 100 + '%';
        row.append(element('span', day), bar, element('span', volume));
        container.append(row);
      }
    } else if (reply.type === 'comparison') {
      for (const [name, estimate, price] of reply.rows) {
        const row = element('div');
        row.className = 'quote';
        row.append(element('span', name), element('span', estimate), element('span', price));
        container.append(row);
      }
    } else if (reply.type === 'checklist') {
      const progress = () => {
        title.textContent = reply.title + ' · ' + checked.size + ' of ' + reply.items.length + ' done';
      };
      progress();
      for (const item of reply.items) {
        const label = element('label');
        const box = element('input');
        box.type = 'checkbox';
        box.checked = checked.has(item);
        box.onchange = () => {
          if (box.checked) checked.add(item);
          else checked.delete(item);
          progress();
        };
        label.append(box, element('span', item));
        container.append(label);
      }
    }
  }

  // Each view reads the same six prices per company. The first price is the previous close.
  const days = ['Start', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const prices = {
    Aster: [50, 50.7, 50.3, 51.55, 51.25, 52.5],
    Birch: [80, 79.2, 81.6, 81.2, 83.2, 82.4],
    Cobalt: [25, 25.8, 25.45, 24.85, 25.15, 25.35],
    Dune: [40, 39.2, 39.52, 38.6, 39.4, 39.12],
    Elm: [100, 100.3, 97.2, 98.6, 95.1, 96],
  };
  const stocks = Object.entries(prices).map(([name, closes]) => {
    const start = closes[0];
    const changes = closes.map(close => ((close - start) / start) * 100);
    return { name, start, end: closes.at(-1), changes, change: changes.at(-1) };
  });
  const percent = value => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(1) + '%';
  const usd = value => '$' + value.toFixed(2);
  const graph = get('#stock-lines');
  const daysRow = get('.plot-days');
  const legend = get('.plot-series');
  const last = days.length - 1;
  let selectedDay = last;
  let highlight = null;
  const yPosition = value => ((6 - value) / 12) * 100;

  function inspectDay(day) {
    selectedDay = day;
    graph.style.setProperty('--day', day / last);
    daysRow.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', day === i));
    stocks.forEach(({ name, changes }, i) => {
      const value = changes[day];
      const button = legend.children[i];
      button.lastChild.textContent = percent(value);
      button.setAttribute('aria-label', name + ' on ' + days[day] + ' ' + percent(value));
      graph.querySelectorAll('.reading')[i].style.top = yPosition(value) + '%';
    });
  }

  function highlightLine(index) {
    highlight = highlight === index ? null : index;
    legend.querySelectorAll('button').forEach((button, i) => {
      button.setAttribute('aria-pressed', highlight === i);
    });
    graph.querySelectorAll('[data-series]').forEach(node => {
      node.classList.toggle('dim', highlight !== null && Number(node.dataset.series) !== highlight);
    });
  }

  days.forEach((day, index) => {
    const button = element('button', day);
    button.onclick = () => inspectDay(index);
    daysRow.append(button);
  });
  stocks.forEach(({ name, changes }, i) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    line.setAttribute('points', changes.map((value, day) => (500 * day / last) + ',' + yPosition(value) * 1.5).join(' '));
    const marker = element('span');
    marker.className = 'reading';
    const button = element('button');
    button.append(element('span', name), element('strong'));
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => highlightLine(i);
    for (const node of [marker, line, button]) node.dataset.series = i;
    graph.querySelector('svg').append(line);
    graph.append(marker);
    legend.append(button);
  });
  inspectDay(last);
  function inspectPosition(event) {
    const { left, width } = graph.querySelector('svg').getBoundingClientRect();
    const day = Math.min(last, Math.max(0, Math.round(((event.clientX - left) / width) * last)));
    if (day !== selectedDay) inspectDay(day);
  }
  graph.onpointerdown = inspectPosition;
  graph.onpointermove = inspectPosition;

  // Use numeric values for sorting, then format for display.
  const headings = root.querySelectorAll('[data-sort]');
  let sortKey = 'change';
  let direction = -1;
  function sortRows() {
    headings.forEach(button => {
      const th = button.parentElement;
      if (button.dataset.sort === sortKey) th.setAttribute('aria-sort', direction > 0 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
    const sorted = [...stocks].sort((a, b) =>
      direction * (sortKey === 'name' ? a.name.localeCompare(b.name) : a[sortKey] - b[sortKey]));
    const rows = sorted.map(({ name, start, end, change }) => {
      const row = element('tr');
      const company = element('th', name);
      company.scope = 'row';
      row.append(company, element('td', usd(start)), element('td', usd(end)), element('td', percent(change)));
      return row;
    });
    get('tbody').replaceChildren(...rows);
  }
  headings.forEach(button => {
    button.onclick = () => {
      const next = button.dataset.sort;
      direction = sortKey === next ? -direction : next === 'name' ? 1 : -1;
      sortKey = next;
      sortRows();
    };
  });
  sortRows();
  const [leader, ...others] = [...stocks].sort((a, b) => b.change - a.change);
  const remaining = others.map(stock => stock.name + ' (' + percent(stock.change) + ')');
  get('#stock-ranking p').textContent = leader.name + ' led the week at ' + percent(leader.change) +
    '. In order, the others were ' + new Intl.ListFormat('en').format(remaining) + '.';
  get('#stock-source').onclick = () => {
    data.open = true;
    data.querySelector('summary').focus();
    data.scrollIntoView({block: 'nearest'});
  };
  const intents = {
    plot: ['Plot five car stocks over a week.', '#stock-plot'],
    compare: ['Compare the five stocks side by side.', '#stock-comparison'],
    rank: ['Which stock did best this week?', '#stock-ranking'],
  };
  const priceToggle = get('#price-toggle');
  priceToggle.onclick = () => {
    const mismatch = priceToggle.getAttribute('aria-pressed') !== 'true';
    priceToggle.setAttribute('aria-pressed', mismatch);
    priceToggle.textContent = mismatch ? 'Restore prices' : 'Try a price mismatch';
    showStocks();
  };
  function showStocks() {
    const intent = get('[data-intent][aria-pressed=true]').dataset.intent;
    const mismatch = priceToggle.getAttribute('aria-pressed') === 'true';
    question.textContent = '“' + intents[intent][0] + '”';
    for (const [key, [, id]] of Object.entries(intents)) get(id).hidden = mismatch || key !== intent;
    get('#stock-warning').hidden = !mismatch;
    if (mismatch) {
      const quotes = [prices.Aster.at(-1), 52.4];
      get('#stock-warning p').textContent = 'One source lists Aster’s Friday close as ' + usd(quotes[0]) +
        ' and the other as ' + usd(quotes[1]) + '. The platform holds back the result until the prices agree.';
      showData({ company: 'Aster', day: 'Friday', samplePricesUSD: quotes, status: 'Conflicting prices' });
      return;
    }
    showData({ view: intent, days, samplePricesUSD: prices });
  }
  choices('intent', showStocks);

  const trains = [
    { name: 'Direct', fare: 24, minutes: 60 },
    { name: 'Express', fare: 36, minutes: 45 },
    { name: 'Off-peak', fare: 18, minutes: 80 },
  ];
  const budget = get('#trip-budget');
  const hours = get('#trip-hours');
  function duration(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return [h && h + 'h', m && m + 'm'].filter(Boolean).join(' ') || '0h';
  }
  function updateTrip() {
    const train = trains.find((_, i) => get('.trip-trains').children[i].getAttribute('aria-pressed') === 'true');
    const remaining = budget.valueAsNumber - train.fare;
    const minutes = hours.valueAsNumber * 60 - train.minutes * 2;
    get('[for="trip-budget"] span').textContent = '£' + budget.value;
    get('[for="trip-hours"] span').textContent = duration(hours.valueAsNumber * 60);
    budget.setAttribute('aria-valuetext', budget.value + ' pounds');
    hours.setAttribute('aria-valuetext', hours.value + ' hours');
    const moneyText = '£' + Math.abs(remaining) + (remaining < 0 ? ' short' : ' left');
    const timeText = duration(Math.abs(minutes)) + (minutes < 0 ? ' short' : ' at the beach');
    get('#trip-money').textContent = moneyText;
    get('#trip-time').textContent = timeText;
    const summary = remaining < 0 || minutes <= 0
      ? [remaining < 0 && 'Increase the budget', minutes <= 0 && 'Allow more time'].filter(Boolean).join('. ') + '.'
      : 'The trip fits your budget and time.';
    get('#trip-summary').textContent = summary + ' Sample fares cover the return trip. Times are one way.';
  }
  trains.forEach(({ name, fare, minutes }, i) => {
    const button = element('button');
    button.append(element('strong', name), element('span', '£' + fare + ' · ' + minutes + ' min'));
    button.setAttribute('aria-pressed', i === 0);
    button.onclick = () => {
      for (const option of get('.trip-trains').children) option.setAttribute('aria-pressed', option === button);
      updateTrip();
    };
    get('.trip-trains').append(button);
  });
  budget.oninput = hours.oninput = updateTrip;
  updateTrip();

  // These positions belong to the schematic illustration, not a navigation map.
  const places = [
    { name: 'Big Ben', x: 14, y: 70, note: 'On the west bank, beside Westminster Bridge.' },
    { name: 'London Eye', x: 31.5, y: 52, note: 'Across the river on the South Bank.' },
    { name: 'Tower Bridge', x: 82, y: 44, note: 'Farther east, crossing the Thames.' },
  ];
  function selectPlace(index) {
    root.querySelectorAll('[data-place]').forEach(button => {
      button.setAttribute('aria-pressed', Number(button.dataset.place) === index);
    });
    get('#map-detail').textContent = places[index].name + ' · ' + places[index].note + ' Map not to scale.';
  }
  places.forEach(({ name, x, y }, i) => {
    const pin = element('button', i + 1);
    pin.className = 'map-pin';
    pin.style.left = x + '%';
    pin.style.top = y + '%';
    pin.setAttribute('aria-label', 'Pin ' + (i + 1) + ', ' + name);
    const label = element('button', name);
    for (const button of [pin, label]) {
      button.dataset.place = i;
      button.onclick = () => selectPlace(i);
    }
    get('.city-map').append(pin);
    get('.map-names').append(label);
  });
  selectPlace(0);

  const portrait = get('#expand-photo');
  portrait.onclick = () => {
    const expand = portrait.getAttribute('aria-expanded') !== 'true';
    portrait.setAttribute('aria-expanded', expand);
    portrait.setAttribute('aria-label', expand ? 'Shrink portrait' : 'Enlarge portrait');
  };

  const more = get('#more-answers');
  const extra = get('#extra-answers');
  more.onclick = () => {
    extra.hidden = !extra.hidden;
    more.setAttribute('aria-expanded', !extra.hidden);
  };
  const prompts = {
    trip: 'Can I visit Brighton from London with £70 and eight hours?',
    map: 'Put Big Ben, the London Eye and Tower Bridge on one map.',
    profile: 'Show me Keshav’s profile with a photo.',
    chart: 'How many orders came in each day?',
    compare: 'Compare the shipping options for me.',
    list: 'What do I need to do to return an order?',
  };
  choices('answer', key => {
    const simple = Object.hasOwn(replies, key);
    if (!simple && !extra.hidden) more.click();
    const active = key === 'stocks' ? 'stock' : simple ? 'simple' : key;
    for (const panel of get('#rendered').children) panel.hidden = panel.id !== active + '-reply';
    if (key === 'stocks') return showStocks();
    question.textContent = '“' + prompts[key] + '”';
    if (simple) renderSimple(key);
    else if (key === 'trip') showData({ view: 'planner', returnFaresGBP: trains, startingBudget: 70, startingHours: 8 });
    else if (key === 'map') showData({ view: 'map', places: places.map(place => place.name) });
    else if (key === 'profile') showData({ view: 'profile', name: 'Keshav Raj', role: 'Software Engineer', company: 'IBM' });
  });
})();
