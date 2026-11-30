const modules = {
  news: { name: '实时信息', items: [['reset', '重置监控', 'var(--yolk)'], ['updates', 'AI 资讯', 'var(--mist)'], ['rankings', 'LLM 排行榜', 'var(--lavender)']] },
  library: { name: '经验库', items: [['prompts', '提示词', 'var(--sage)'], ['skills', 'Skill', 'var(--peach)'], ['tools', '工具', 'var(--mist)'], ['opensource', '开源项目', 'var(--lavender)']] }
};
const panel = document.querySelector('#module-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const initialView = readInitialView();
let currentModule = initialView.module;
const expandedColumns = new Map(Object.keys(modules).map(id => [id, new Set()]));
if (initialView.item) expandedColumns.get(currentModule).add(initialView.item[0]);
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);

function readInitialView() {
  const [module, item, ...rest] = location.hash.slice(1).split('/');
  const selected = Object.hasOwn(modules, module) ? module : 'news';
  const match = !rest.length && modules[selected].items.find(([id]) => id === item);
  return { module: selected, item: match || null };
}
function navigate(module) {
  currentModule = Object.hasOwn(modules, module) ? module : 'news';
  render();
  window.scrollTo(0, 0);
}
function render() {
  document.querySelector('.hub').dataset.module = currentModule;
  tabs.forEach(tab => {
    const selected = tab.dataset.module === currentModule;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  panel.setAttribute('aria-labelledby', `tab-${currentModule}`);
  const columns = document.createElement('div');
  columns.className = `cards ${currentModule}`;
  modules[currentModule].items.forEach(([id, name, accent]) => {
    const column = document.createElement('section');
    column.className = 'module-column';
    column.style.setProperty('--accent', accent);
    const heading = document.createElement('h2');
    const toggle = document.createElement('button');
    toggle.className = 'column-toggle';
    toggle.id = `column-${currentModule}-${id}`;
    toggle.setAttribute('aria-controls', `detail-${currentModule}-${id}`);
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = name;
    const line = document.createElement('span');
    line.className = 'column-rule';
    line.setAttribute('aria-hidden', 'true');
    const mark = document.createElement('span');
    mark.className = 'toggle-mark';
    mark.setAttribute('aria-hidden', 'true');
    toggle.append(title, line, mark);
    heading.append(toggle);
    const preview = document.createElement('div');
    preview.className = 'overview-card';
    preview.setAttribute('role', 'region');
    preview.setAttribute('aria-label', `${name}简况`);
    const summary = document.createElement('div');
    summary.className = 'column-summary';
    summary.dataset.summarySlot = `${currentModule}/${id}`;
    const detail = document.createElement('div');
    detail.className = 'column-detail';
    detail.id = `detail-${currentModule}-${id}`;
    detail.setAttribute('role', 'region');
    detail.setAttribute('aria-label', `${name}详情`);
    detail.dataset.contentSlot = `${currentModule}/${id}`;
    const module = currentModule;
    function setExpanded(open) {
      toggle.setAttribute('aria-expanded', String(open));
      detail.hidden = !open;
      column.classList.toggle('expanded', open);
      if (open) expandedColumns.get(module).add(id);
      else expandedColumns.get(module).delete(id);
    }
    setExpanded(expandedColumns.get(module).has(id));
    toggle.addEventListener('click', () => setExpanded(detail.hidden));
    preview.append(summary, detail);
    column.append(heading, preview);
    columns.append(column);
  });
  panel.replaceChildren(columns);
  panel.classList.remove('enter');
  requestAnimationFrame(() => panel.classList.add('enter'));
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
