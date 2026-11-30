const modules = {
  news: { name: '实时信息', items: [['reset', '重置监控', 'var(--yolk)'], ['updates', 'AI 资讯', 'var(--mist)'], ['rankings', 'LLM 排行榜', 'var(--lavender)']] },
  library: { name: '经验库', items: [['prompts', '提示词', 'var(--sage)'], ['skills', 'Skill', 'var(--peach)'], ['tools', '工具', 'var(--mist)'], ['opensource', '开源项目', 'var(--lavender)']] }
};
const panel = document.querySelector('#module-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const scrollPositions = new Map();
let currentModule = 'news';
let currentItem = null;

function readRoute() {
  const [module, item, ...rest] = location.hash.slice(1).split('/');
  const selected = Object.hasOwn(modules, module) ? module : 'news';
  const match = !rest.length && modules[selected].items.find(([id]) => id === item);
  return { module: selected, item: match || null };
}
function navigate(module, item = null, focus = null) {
  if (!currentItem) scrollPositions.set(currentModule, window.scrollY);
  history.pushState(null, '', `#${module}${item ? '/' + item : ''}`);
  render(focus);
  if (!item && !focus) window.scrollTo(0, 0);
}
function render(focus = null) {
  const route = readRoute();
  currentModule = route.module;
  currentItem = route.item;
  const module = modules[currentModule];
  document.querySelector('.hub').dataset.module = currentModule;
  tabs.forEach(tab => {
    const selected = tab.dataset.module === currentModule;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  panel.setAttribute('aria-labelledby', `tab-${currentModule}`);
  panel.replaceChildren();
  const heading = document.createElement('div');
  heading.className = 'section-heading';
  const title = document.createElement('h1');
  title.textContent = currentItem ? currentItem[1] : '';
  title.tabIndex = -1;
  heading.append(title);
  if (currentItem) {
    const back = document.createElement('button');
    back.className = 'back';
    back.textContent = '返回';
    back.addEventListener('click', () => navigate(currentModule, null, currentItem[0]));
    heading.append(back);
    panel.append(heading);
    const detail = document.createElement('section');
    detail.className = 'detail';
    detail.setAttribute('aria-label', `${currentItem[1]}详情`);
    detail.dataset.contentSlot = `${currentModule}/${currentItem[0]}`;
    const body = document.createElement('div');
    body.className = 'detail-body';
    detail.append(body);
    panel.append(detail);
  } else {
    const cards = document.createElement('div');
    cards.className = `cards ${currentModule}`;
    module.items.forEach(([id, name, accent]) => {
      const card = document.createElement('button');
      card.className = 'overview-card';
      card.dataset.item = id;
      card.style.setProperty('--accent', accent);
      card.setAttribute('aria-label', `查看${name}详情`);
      const cardTitle = document.createElement('span');
      cardTitle.className = 'card-title';
      cardTitle.textContent = name;
      const blank = document.createElement('span');
      blank.className = 'card-blank';
      blank.dataset.summarySlot = `${currentModule}/${id}`;
      blank.setAttribute('aria-hidden', 'true');
      card.append(cardTitle, blank);
      card.addEventListener('click', () => navigate(currentModule, id, 'detail'));
      cards.append(card);
    });
    panel.append(cards);
  }
  panel.classList.remove('enter');
  requestAnimationFrame(() => panel.classList.add('enter'));
  if (focus === 'detail') {
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
  } else if (focus) {
    window.scrollTo(0, scrollPositions.get(currentModule) || 0);
    [...panel.querySelectorAll('[data-item]')].find(el => el.dataset.item === focus)?.focus({ preventScroll: true });
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => navigate(tab.dataset.module));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    navigate(tabs[next].dataset.module);
  });
});
window.addEventListener('popstate', () => render());
window.addEventListener('hashchange', () => render());
render();

// Native disclosure stays keyboard accessible without a modal or page overlay.
const contactMenu = document.querySelector('.contact-menu');
document.addEventListener('pointerdown', event => {
  if (contactMenu.open && !contactMenu.contains(event.target)) contactMenu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && contactMenu.open) {
    contactMenu.open = false;
    contactMenu.querySelector('summary').focus();
  }
});
