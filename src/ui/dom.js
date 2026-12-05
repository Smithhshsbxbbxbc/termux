// Мини-помощник для сборки интерфейса из JS (в проекте нет HTML-разметки).
// Весь текст идёт через textContent, поэтому строки из config.json не могут внедрить разметку.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c);
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(d, size) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  if (size) { s.style.width = s.style.height = size + 'px'; }
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d);
  s.appendChild(p);
  return s;
}

export const ICON = {
  play: 'M6 4l14 8-14 8z',
  telegram: 'M21.5 3.5 2.6 10.8c-.9.4-.9 1.2-.2 1.4l4.7 1.5 1.8 5.6c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.4-2.3 4.8 3.6c.9.5 1.5.2 1.8-.9l3.2-15.2c.3-1.3-.5-1.9-1.3-1.5ZM8.4 13.2l9.2-5.8c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.2Z',
  discord: 'M19.3 5.3A16 16 0 0 0 15.4 4l-.5 1a14 14 0 0 0-3.8 0l-.5-1c-1.4.2-2.7.7-3.9 1.3C4.3 9 3.7 12.6 4 16.1a16 16 0 0 0 4.8 2.4l1-1.6-1.5-.8.4-.3a11 11 0 0 0 9.5 0l.4.3-1.5.8 1 1.6a16 16 0 0 0 4.8-2.4c.4-4-.6-7.500-2.600-10.800ZM9.5 14c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm5 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z',
  gear: 'M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z',
};
