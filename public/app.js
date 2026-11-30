const modules = {
  news: { name: '实时信息', items: [['reset', '重置监控', 'var(--yolk)'], ['updates', 'AI 资讯', 'var(--mist)'], ['rankings', 'LLM 排行榜', 'var(--lavender)']] },
  library: { name: '经验库', items: [['prompts', '提示词', 'var(--sage)'], ['skills', 'Skill', 'var(--peach)'], ['tools', '工具', 'var(--mist)'], ['opensource', '开源项目', 'var(--lavender)']] }
};
const panel = document.querySelector('#module-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const scrollPositions = new Map();
const initialView = readInitialView();
let currentModule = initialView.module;
let currentItem = initialView.item;
// Migrate old shared links once, then keep all navigation in page memory.
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);

function readInitialView() {
  const [module, item, ...rest] = location.hash.slice(1).split('/');
  const selected = Object.hasOwn(modules, module) ? module : 'news';
  const match = !rest.length && modules[selected].items.find(([id]) => id === item);
  return { module: selected, item: match || null };
}
function navigate(module, item = null, focus = null) {
  if (!currentItem) scrollPositions.set(currentModule, window.scrollY);
  currentModule = Object.hasOwn(modules, module) ? module : 'news';
  currentItem = modules[currentModule].items.find(([id]) => id === item) || null;
  render(focus);
  if (!item && !focus) window.scrollTo(0, 0);
}
function render(focus = null) {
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
render();

// Hover is optional: keyboard focus and touch/click expose the same information.
const contactItems = [...document.querySelectorAll('.contact-item')];
function showContact(item, visible) {
  item.querySelector('.contact-trigger').setAttribute('aria-expanded', String(visible));
  item.querySelector('.contact-card').hidden = !visible;
}
function openContact(item) {
  contactItems.forEach(other => showContact(other, other === item));
}
contactItems.forEach(item => {
  const trigger = item.querySelector('.contact-trigger');
  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') openContact(item);
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !item.querySelector(':focus-visible')) showContact(item, false);
  });
  item.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) openContact(item);
  });
  item.addEventListener('focusout', event => {
    if (!item.contains(event.relatedTarget)) showContact(item, false);
  });
  trigger.addEventListener('click', event => {
    const open = trigger.getAttribute('aria-expanded') === 'true';
    if (event.detail > 0 && matchMedia('(hover: hover)').matches) openContact(item);
    else if (open) showContact(item, false);
    else openContact(item);
  });
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.contact-rail')) contactItems.forEach(item => showContact(item, false));
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const active = contactItems.find(item => item.querySelector('.contact-trigger').getAttribute('aria-expanded') === 'true');
  if (active) {
    active.querySelector('.contact-trigger').focus();
    showContact(active, false);
  }
});
