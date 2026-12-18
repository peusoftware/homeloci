// Tiny DOM helpers for the panel and its forms.

export function el(tag, cls, ...children) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const c of children.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

export function button(text, cls, onClick, attrs = {}) {
  const b = el('button', cls, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  Object.assign(b, attrs);
  return b;
}

export function field(label, input, hint) {
  const l = el('label', 'field', el('span', 'field-label', label), input);
  if (hint) l.append(el('span', 'field-hint', hint));
  return l;
}

export function textInput(value = '', attrs = {}) {
  const i = el('input', 'input');
  i.type = 'text';
  i.value = value;
  Object.assign(i, attrs);
  return i;
}

export function textArea(value = '', attrs = {}) {
  const t = el('textarea', 'input');
  t.rows = 2;
  t.value = value;
  Object.assign(t, attrs);
  return t;
}

// meters, shown with up to 2 decimals
export function numberInput(value, { min = 0, max = 100, step = 0.05 } = {}) {
  const i = el('input', 'input');
  i.type = 'number';
  i.inputMode = 'decimal';
  Object.assign(i, { min, max, step, value: String(value) });
  return i;
}

export function select(options, value) {
  const s = el('select', 'input');
  for (const o of options) {
    const opt = typeof o === 'string' ? { value: o, label: o } : o;
    s.append(Object.assign(el('option', null, opt.label), { value: opt.value }));
  }
  s.value = value;
  return s;
}

export function colorInput(value) {
  const i = el('input', 'input input-color');
  i.type = 'color';
  i.value = value;
  return i;
}

export function checkbox(checked) {
  const i = el('input', 'check');
  i.type = 'checkbox';
  i.checked = !!checked;
  return i;
}

export const num = (input, fallback = 0) => {
  const v = parseFloat(String(input.value).replace(',', '.'));
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : fallback;
};

export function row(...children) {
  return el('div', 'row', ...children);
}

export function segmented(options, value, onChange) {
  const wrap = el('div', 'seg');
  const buttons = options.map(o => {
    const b = button(o.label, 'seg-btn', () => {
      for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
      wrap.value = o.value;
      onChange?.(o.value);
    });
    b.setAttribute('aria-pressed', String(o.value === value));
    return b;
  });
  wrap.append(...buttons);
  wrap.value = value;
  wrap.set = v => {
    buttons.forEach((x, i) => x.setAttribute('aria-pressed', String(options[i].value === v)));
    wrap.value = v;
  };
  return wrap;
}
