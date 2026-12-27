// The add menu: categories on the left, their nodes on the right, and a search over everything.
import { CATEGORIES, NODES } from './library.js';
import { element } from './widgets.js';

const PLACE_ROOM = 12;   // pixels kept free at the edge of the window

export class AddMenu {
  #entries = [];
  #resolve = null;
  #category = CATEGORIES[0];

  constructor() {
    this.search = element('input', { type: 'search', placeholder: 'Search nodes', autocomplete: 'off', spellcheck: false });
    this.search.setAttribute('aria-label', 'Search nodes');
    this.categories = element('div', { className: 'menu-categories' });
    this.items = element('div', { className: 'menu-items' });
    this.about = element('p', { className: 'menu-about' });
    this.root = element('dialog', { id: 'add-menu' }, this.search, element('div', { className: 'menu-panes' }, this.categories, this.items), this.about);
    this.root.setAttribute('aria-label', 'Add a node');
    document.body.append(this.root);
    this.search.addEventListener('input', () => this.#show());
    this.root.addEventListener('keydown', event => this.#onKey(event));
    this.root.addEventListener('pointerdown', event => { if (event.target === this.root && !this.#inside(event)) this.root.close(); });
    this.root.addEventListener('close', () => { this.#resolve?.(null); this.#resolve = null; });
  }

  #inside({ clientX, clientY }) {
    const box = this.root.getBoundingClientRect();
    return clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
  }

  /** Asks for a node at a place in the window. entries: [{ type, title, category, group?, about, options? }]. Gives one, or null. */
  ask(entries, [x, y]) {
    this.#entries = entries;
    if (!entries.some(({ category }) => category === this.#category)) this.#category = entries[0]?.category;
    this.search.value = '';
    this.root.showModal();
    this.#show();
    const box = this.root.getBoundingClientRect();
    this.root.style.left = `${Math.max(PLACE_ROOM, Math.min(x, innerWidth - box.width - PLACE_ROOM))}px`;
    this.root.style.top = `${Math.max(PLACE_ROOM, Math.min(y, innerHeight - box.height - PLACE_ROOM))}px`;
    this.search.focus();
    return new Promise(resolve => { this.#resolve = resolve; });
  }

  #choose(entry) {
    const resolve = this.#resolve;
    this.#resolve = null;
    this.root.close();
    resolve?.(entry);
  }

  #found() {
    const words = this.search.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return this.#entries.filter(({ category }) => category === this.#category);
    const score = ({ title, category, group = '', about }) => {
      const name = title.toLowerCase(), text = `${name} ${category} ${group} ${about}`.toLowerCase();
      return words.every(word => text.includes(word)) ? (name.startsWith(words[0]) ? 0 : name.includes(words[0]) ? 1 : 2) : -1;
    };
    return this.#entries.map(entry => [score(entry), entry]).filter(([rank]) => rank >= 0).toSorted(([a], [b]) => a - b).map(([, entry]) => entry);
  }

  #show() {
    const searching = this.search.value.trim() !== '';
    this.root.classList.toggle('searching', searching);
    this.categories.replaceChildren(...CATEGORIES.filter(name => this.#entries.some(({ category }) => category === name)).map(name => {
      const button = element('button', { type: 'button', textContent: name, tabIndex: -1 });
      button.dataset.category = name;
      button.setAttribute('aria-pressed', name === this.#category);
      button.addEventListener('click', () => { this.#category = name; this.#show(); this.search.focus(); });
      return button;
    }));
    let heading = null;
    const found = this.#found();
    this.items.replaceChildren(...found.flatMap(entry => {
      const button = element('button', { type: 'button', textContent: entry.title, tabIndex: -1 });
      button.dataset.category = entry.category;
      button.addEventListener('click', () => this.#choose(entry));
      button.addEventListener('pointerenter', () => this.#mark(button, entry));
      button.entry = entry;
      if (searching) button.append(element('small', { textContent: entry.group ? `${entry.category}, ${entry.group}` : entry.category }));
      const isNew = !searching && entry.group && entry.group !== heading;
      heading = entry.group;
      return isNew ? [element('h3', { textContent: entry.group }), button] : [button];
    }));
    if (!found.length) this.items.append(element('p', { textContent: 'No node has that name.' }));
    this.#mark(this.items.querySelector('button'));
    this.items.scrollTop = 0;
  }

  #mark(button) {
    this.items.querySelector('.marked')?.classList.remove('marked');
    button?.classList.add('marked');
    this.about.textContent = button?.entry.about || (button ? NODES[button.entry.type].title : '');
  }

  #onKey(event) {
    event.stopPropagation();
    const buttons = [...this.items.querySelectorAll('button')], at = buttons.findIndex(button => button.classList.contains('marked'));
    const jump = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[event.key];
    const empty = this.search.value === '';
    if (jump && buttons.length) {
      const next = buttons[Math.min(buttons.length - 1, Math.max(0, at + jump))];
      this.#mark(next);
      next.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && buttons[at]) this.#choose(buttons[at].entry);
    else if (empty && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      const names = [...this.categories.children].map(button => button.dataset.category), step = event.key === 'ArrowRight' ? 1 : -1;
      this.#category = names[(names.indexOf(this.#category) + step + names.length) % names.length];
      this.#show();
    } else return;
    event.preventDefault();
  }
}
