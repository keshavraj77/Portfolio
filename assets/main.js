const theme = document.querySelector('#theme');
const menu = document.querySelector('#menu');
const nav = document.querySelector('#navigation');
const root = document.documentElement;

function renderTheme() {
  const light = root.dataset.theme === 'light';
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
  theme.querySelector('use').setAttribute('href', light ? '#moon' : '#sun');
  theme.setAttribute('aria-label', 'Switch to ' + (light ? 'dark' : 'light') + ' theme');
}
renderTheme();
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  renderTheme();
  try {
    localStorage.setItem('kr-theme', root.dataset.theme);
  } catch {}
};
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.onclick = () => setMenu(!nav.classList.contains('open'));
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

// Case URLs can be shared directly. Keep one history entry while moving
// between case studies, so Back returns to the visitor's place in the grid.
const dialog = document.querySelector('dialog');
const closeCase = dialog.querySelector('button');
const cases = [...dialog.querySelectorAll('article')];
const aliases = { decide: 'experience', skillset: 'experience', hero: 'top', stats: 'experience' };
function showLocation() {
  const hash = location.hash.slice(1);
  const active = cases.find((article) => article.id === hash);
  if (active) {
    cases.forEach((article) => {
      article.hidden = article !== active;
      article.querySelector('h2').removeAttribute('id');
    });
    active.querySelector('h2').id = 'case-title';
    if (!dialog.open) dialog.showModal();
    closeCase.focus({ preventScroll: true });
    dialog.scrollTop = 0;
    return;
  }
  const leavingCase = dialog.open;
  if (leavingCase) dialog.close();
  const target = document.getElementById(aliases[hash] || hash);
  if (target?.matches('.notes details')) {
    const group = target.closest('.more-work');
    if (group) group.open = true;
    target.open = true;
    if (leavingCase) target.querySelector('summary').focus({ preventScroll: true });
  }
  if (target?.matches('.notes details') || aliases[hash]) target.scrollIntoView();
}

function returnToWork() {
  if (history.state?.fromWork) history.back();
  else {
    history.replaceState(null, '', '#work');
    dialog.close();
    document.querySelector('#work').scrollIntoView({ behavior: 'instant' });
    document.querySelector('[data-case]').focus({ preventScroll: true });
  }
}
closeCase.onclick = returnToWork;
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  returnToWork();
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    returnToWork();
});
document.querySelectorAll('[data-case]').forEach((link) =>
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (dialog.open) history.replaceState(history.state, '', link.hash);
    else history.pushState({ fromWork: true }, '', link.hash);
    showLocation();
  }),
);
document.querySelectorAll('.results a').forEach((link) =>
  link.addEventListener('click', () => {
    if (location.hash === link.hash) showLocation();
  }),
);
window.addEventListener('hashchange', showLocation);
showLocation();

const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map((link) => document.querySelector(link.hash));
function highlightSection() {
  const active = sections.findLastIndex((section) => section.getBoundingClientRect().top <= window.innerHeight * 0.35);
  navLinks.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', highlightSection, { passive: true });
highlightSection();

// These examples are small, local simulations using fictional data.
function choices(attribute, render) {
  const buttons = [...document.querySelectorAll('[data-' + attribute + ']')];
  buttons.forEach((button) => {
    button.onclick = () => {
      buttons.forEach((option) => option.setAttribute('aria-pressed', option === button));
      render(button.dataset[attribute]);
    };
  });
  render(buttons[0].dataset[attribute]);
}

function showRun(id, labels, current = labels.length - 1) {
  const steps = labels.map((text, index) => {
    const step = document.createElement('li');
    step.textContent = text;
    step.style.setProperty('--delay', index * 0.18 + 's');
    if (index === current) step.setAttribute('aria-current', 'step');
    if (index > current) step.className = 'pending';
    return step;
  });
  document.getElementById(id).replaceChildren(...steps);
}

const money = (amount) => '$' + amount.toLocaleString('en-US');
choices('delivery', (value) => {
  const delivery = value === 'true';
  const north = 12 * 100 + (delivery ? 40 : 0);
  const west = 11 * 100 + (delivery ? 180 : 0);
  showRun(
    'quote-run',
    delivery
      ? ['Resume task', 'Reuse quotes', 'Recalculate', 'Update CSV']
      : ['Plan task', 'Read quotes', 'Calculate', 'Save CSV'],
  );
  const winner = north < west ? 'North' : 'West';
  document.querySelector('#quote-result').textContent =
    winner + ' is cheaper by ' + money(Math.abs(north - west)) + '.';
  document.querySelector('#quote-trace').textContent =
    'North totals ' +
    money(north) +
    ' and West totals ' +
    money(west) +
    '. ' +
    (delivery
      ? 'The runtime reuses the two quotes and updates the calculation to include delivery.'
      : 'The runtime reads both quotes and compares the prices before delivery.');
  const csv = [
    'Supplier,Units,Unit price,Delivery included,Total',
    'North,100,12,' + (delivery ? 40 : 0) + ',' + north,
    'West,100,11,' + (delivery ? 180 : 0) + ',' + west,
  ].join('\r\n');
  document.querySelector('#download').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
});

const careActions = document.querySelector('#care-actions');
const careQuestion = document.querySelector('#care-question');
const careApproach = document.querySelector('#care-method strong');
const careMethod = document.querySelector('#care-method span');
const careResult = document.querySelector('#care-result');
const careTrace = document.querySelector('#care-trace');

function setCareActions(actions) {
  const buttons = actions.map(([label, run]) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => {
      run();
      careActions.firstElementChild.focus({ preventScroll: true });
    };
    return button;
  });
  careActions.replaceChildren(...buttons);
}

function showProposal(day, state) {
  const friday = day === 'Friday';
  careApproach.textContent = 'Fixed workflow.';
  careQuestion.textContent = friday ? '“Can I move my delivery to Friday?”' : '“Actually, make it Saturday.”';
  careMethod.textContent = friday
    ? 'The same checks run every time. The order changes only after you confirm.'
    : 'The interpreter keeps the order and changes just the date. The same checks run again.';
  const stages = {
    review: ['Find order', 'Check dates', 'Ask user', 'Update'],
    confirmed: ['Approved', 'Update', 'Save receipt', 'Reply'],
    recovered: ['Reconnect', 'Load task', 'Read receipt', 'Reply'],
    cancelled: ['Find order', 'Check dates', 'Declined', 'Stop'],
  };
  showRun('care-run', stages[state], state === 'review' ? 2 : 3);
  if (state === 'review') {
    careResult.textContent = 'Order #1042 · Tuesday → ' + day;
    careTrace.textContent = day + ' is available. Confirm the new date to move your delivery.';
    setCareActions([
      ['Confirm ' + day, () => showProposal(day, 'confirmed')],
      [friday ? 'Try Saturday' : 'Try Friday', () => showProposal(friday ? 'Saturday' : 'Friday', 'review')],
      ['Cancel', () => showProposal(day, 'cancelled')],
    ]);
    return;
  }
  if (state === 'cancelled') {
    careResult.textContent = 'Delivery stays on Tuesday.';
    careTrace.textContent = 'You declined the change. The order stays as it was.';
  } else {
    careResult.textContent = 'Order #1042 · Delivery moved to ' + day;
    careTrace.textContent =
      state === 'confirmed'
        ? 'The order system confirmed the change. Try reconnecting to see what happens after a dropped connection.'
        : 'The platform found the saved receipt. It can confirm the new date without changing the order twice.';
  }
  const actions = [['Start over', () => showProposal('Friday', 'review')]];
  if (state === 'confirmed') actions.unshift(['Simulate reconnect', () => showProposal(day, 'recovered')]);
  setCareActions(actions);
}

function compareRates(scenario = 'friday') {
  const early = scenario === 'thursday';
  careQuestion.textContent = early ? '“What if I need it by Thursday?”' : '“What’s the cheapest way to get it by Friday?”';
  if (scenario === 'incomplete') {
    careApproach.textContent = 'Adjust the plan.';
    careMethod.textContent = 'The $4 quote has no arrival date. The platform switches to deciding one step at a time.';
    showRun('care-run', ['Get rates', 'No date', 'Check date', 'Compare']);
    careResult.textContent = 'Express · Thursday · $9';
    careTrace.textContent = 'A separate check with the carrier shows Standard arrives Saturday. Only Express makes the deadline.';
    setCareActions([['Back to original quotes', () => compareRates()]]);
    return;
  }
  careApproach.textContent = early ? 'Reuse results.' : 'Plan ahead.';
  careMethod.textContent = early
    ? 'The interpreter updates the deadline. The platform can reuse the prices it already has.'
    : 'The model proposes a short plan. The platform checks it, then looks up both rates at the same time.';
  showRun('care-run', [early ? 'New date' : 'Check plan', early ? 'Reuse rates' : 'Get rates', 'Filter dates', 'Compare']);
  careResult.textContent = early ? 'Express · Thursday · $9' : 'Standard · Friday · $4';
  careTrace.textContent = early
    ? 'Standard arrives too late. Express is the only option that meets the new deadline.'
    : 'Express arrives Thursday for $9. Standard meets the deadline and saves $5.';
  setCareActions(early
    ? [['Back to Friday', () => compareRates()]]
    : [
        ['Try Thursday', () => compareRates('thursday')],
        ['Try an incomplete quote', () => compareRates('incomplete')],
      ]);
}

function trackParcel(delivered) {
  careApproach.textContent = 'Step by step.';
  careQuestion.textContent = '“Where’s my package?”';
  careMethod.textContent = 'The platform reads the latest tracking update before deciding which tool to use next.';
  showRun('care-run', ['Track parcel', delivered ? 'Delivered' : 'At depot', delivered ? 'Read receipt' : 'Check hours', 'Reply']);
  careResult.textContent = delivered ? 'Delivered to the front desk at 2:15 pm' : 'Ready for pickup until 6 pm';
  careTrace.textContent = delivered
    ? 'The carrier marked the parcel as delivered, so the agent checked who received it.'
    : 'The carrier is holding the parcel, so the agent checked when the pickup desk closes.';
  setCareActions([[delivered ? 'Try a depot scan' : 'Try a delivery scan', () => trackParcel(!delivered)]]);
}

choices('request', (request) => {
  if (request === 'compare') compareRates();
  else if (request === 'track') trackParcel(false);
  else showProposal('Friday', 'review');
});
