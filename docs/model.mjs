export const columns = ['lista', 'item', 'tipo', 'condicao', 'segmentos', 'pergunta', 'correta'];
export const version = '1.0.0';

function delimiterOf(text) {
  const header = text.split(/\r?\n/).find((line) => line.trim()) ?? '';
  return header.includes(';') ? ';' : header.includes('\t') ? '\t' : ',';
}

export function parseCsv(input) {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const sep = delimiterOf(text);
  const rows = [];
  let row = [], value = '', mode = 'plain', line = 1, start = 1;
  function cell() { row.push(value.trim()); value = ''; mode = 'plain'; }
  function record() {
    cell();
    if (row.some(Boolean)) rows.push({ line: start, values: row });
    row = [];
    start = line + 1;
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (mode === 'quoted') {
      if (c === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') mode = 'closed';
      else value += c;
    } else if (c === sep) cell();
    else if (c === '\n') record();
    else if (mode === 'closed') {
      if (c !== ' ') throw Error('Linha ' + line + ': confira as aspas e o separador.');
    } else if (c === '"') {
      if (value.trim()) throw Error('Linha ' + line + ': coloque o campo inteiro entre aspas.');
      value = ''; mode = 'quoted';
    } else value += c;
    if (c === '\n') line++;
  }
  if (mode === 'quoted') throw Error('Linha ' + start + ': falta fechar um campo entre aspas.');
  record();
  return rows;
}

export function inspect(input) {
  const errors = [], warnings = [];
  if (input.length > 300000) return { errors: ['O arquivo é grande demais para este piloto (limite de 300 mil caracteres).'], warnings };
  let parsed;
  try { parsed = parseCsv(input); } catch (err) { return { errors: [err.message], warnings }; }
  const header = parsed.shift()?.values.map((value) => value.toLowerCase());
  if (!header || header.length !== columns.length || !columns.every((c, i) => header[i] === c)) {
    return { errors: ['O cabeçalho precisa ser: ' + columns.join(', ') + '.'], warnings };
  }
  if (!parsed.length || parsed.length > 600) {
    return { errors: ['Inclua entre 1 e 600 linhas de estímulos.'], warnings };
  }
  const byItem = new Map();
  const rows = [];
  for (const { line, values } of parsed) {
    const [lista, item, tipo, condicao, frase, pergunta, resposta] = values;
    const id = /^[\p{L}\p{N}_-]{1,32}$/u;
    const fail = (msg) => errors.push('Linha ' + line + ': ' + msg);
    if (values.length !== 7) { fail('a linha precisa ter 7 colunas.'); continue; }
    if (!(lista === '*' || id.test(lista)) || !id.test(item)) { fail('use identificadores curtos em lista e item.'); continue; }
    if (!['treino','alvo','distrator'].includes(tipo) || !id.test(condicao)) {
      fail('tipo deve ser treino, alvo ou distrator; condição deve ser um identificador sem espaços.'); continue;
    }
    if (lista === '*' && tipo === 'alvo') { fail('alvos devem indicar uma lista, não *.'); continue; }
    const segmentos = frase.split('|').map((s) => s.trim());
    if (segmentos.some((s) => !s || s.length > 120) || segmentos.length > 32) {
      fail('use de 1 a 32 segmentos não vazios, separados por |, com até 120 caracteres cada.'); continue;
    }
    const correta = resposta.toLocaleLowerCase('pt-BR').replace('ã','a');
    if (pergunta.length > 240 || (pergunta && !['sim','nao'].includes(correta)) || (!pergunta && correta)) {
      fail('preencha pergunta e correta (sim/não) juntas, ou deixe as duas vazias.'); continue;
    }
    const previous = byItem.get(item) ?? [];
    if (previous.some((p) => p.lista === lista || p.lista === '*' || lista === '*')) {
      fail('o mesmo item aparece duas vezes na mesma lista.'); continue;
    }
    if (previous.some((p) => p.tipo !== tipo)) { fail('o tipo de um item deve ser o mesmo entre listas.'); continue; }
    const row = { lista, item, tipo, condicao, segmentos, pergunta, correta };
    rows.push(row); previous.push(row); byItem.set(item, previous);
  }
  if (errors.length) return { errors, warnings };
  const listas = [...new Set(rows.map((r) => r.lista).filter((l) => l !== '*'))].sort(new Intl.Collator('pt-BR', { numeric: true }).compare);
  if (!listas.length) return { errors: ['Inclua pelo menos uma lista identificada (ex.: A).'], warnings };
  const matrix = listas.map((lista) => {
    const count = new Map();
    for (const row of rows.filter((r) => r.lista === lista && r.tipo === 'alvo')) count.set(row.condicao, (count.get(row.condicao) ?? 0) + 1);
    return { lista, count };
  });
  const condicoes = [...new Set(matrix.flatMap((m) => [...m.count.keys()]))].sort();
  if (!condicoes.length) warnings.push('Não há itens do tipo alvo.');
  for (const { lista, count } of matrix) {
    const values = condicoes.map((c) => count.get(c) ?? 0);
    if (values.some((n) => n !== values[0] || !n)) warnings.push('Lista ' + lista + ': distribuição desigual de alvos entre condições.');
  }
  const rotated = [...byItem.values()].filter((rs) => rs[0].tipo === 'alvo');
  if (rotated.some((rs) => rs.length !== listas.length)) warnings.push('Há itens-alvo ausentes em alguma lista. Confira o contrabalanceamento.');
  if (condicoes.length === listas.length && rotated.some((rs) => new Set(rs.map((r) => r.condicao)).size !== condicoes.length)) {
    warnings.push('A rotação não cobre todas as condições para cada item.');
  }
  return { errors, warnings, rows, listas, condicoes, matrix };
}

function randomFrom(seed) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.codePointAt(0), 16777619) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function plan(rows, { lista, sessao, misturar }) {
  const selected = rows.filter((r) => r.lista === lista || r.lista === '*');
  const trials = selected.filter((r) => r.tipo !== 'treino');
  const treino = selected.filter((r) => r.tipo === 'treino');
  const seed = lista + ':' + sessao;
  if (misturar) {
    const next = randomFrom(seed);
    for (let i = trials.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [trials[i], trials[j]] = [trials[j], trials[i]];
    }
  }
  return { items: [...treino, ...trials], seed: misturar ? seed : '', lista, sessao, misturar };
}

const protect = (s) => /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s) ? "'" + s : s;
export function csvCell(raw, safe = true) {
  const s = typeof raw === 'string' && safe ? protect(raw) : String(raw ?? '');
  return '"' + s.replaceAll('"', '""') + '"';
}

export function exportCsv(records) {
  const fields = ['sessao','lista','ordem','item','tipo','condicao','evento','indice_segmento','segmento','tempo_ms','resposta','correta','acerto','interrompido','entrada','semente','versao'];
  const lines = records.map((row) => fields.map((key) => csvCell(row[key])).join(','));
  return '\uFEFF' + [fields.join(','), ...lines].join('\r\n') + '\r\n';
}
