import { columns, csvCell, inspect } from './model.mjs';

export function setupItemForm({ form, existing, status, csv, validate, list }) {
  let rows = null;
  const field = (name) => form.elements.namedItem(name);
  function fill(row) {
    form.reset();
    for (const name of columns) {
      const val = name === 'segmentos' ? row?.segmentos.join('|') : row?.[name];
      field(name).value = val ?? (name === 'tipo' ? 'alvo' : name === 'lista' ? list.value : '');
    }
  }
  existing.addEventListener('change', () => {
    const option = existing.value;
    fill(option ? rows[Number(option)] : null);
    existing.value = option;
    status.textContent = '';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!rows) return;
    const index = existing.value === '' ? rows.length : Number(existing.value);
    const revised = rows.map((row) => columns.map((k) => k === 'segmentos' ? row.segmentos.join('|') : row[k]));
    revised[index] = columns.map((k) => field(k).value.trim());
    const source = [columns.join(','), ...revised.map((r) => r.map((v) => csvCell(v, false)).join(','))].join('\n');
    const candidate = inspect(source);
    if (candidate.errors.length) { status.textContent = candidate.errors[0]; return; }
    csv.value = source;
    validate();
    status.textContent = 'Estímulo salvo na planilha.';
  });
  return {
    update(doc) {
      rows = doc?.rows ?? null;
      existing.replaceChildren(new Option('Novo estímulo', ''), ...(rows ?? []).map((item, i) =>
        new Option(item.lista + ' · ' + item.item + ' · ' + item.condicao, String(i))));
      fill(null);
      for (const node of form.elements) node.disabled = !rows;
      status.textContent = rows ? '' : 'Corrija e valide a planilha antes de editar por aqui.';
    },
  };
}
