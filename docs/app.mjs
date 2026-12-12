import { inspect, plan, exportCsv } from './model.mjs';
import { exampleCsv } from './demo.mjs';
import { createRun } from './engine.mjs';
import { setupItemForm } from './item-form.mjs';

const $ = (id) => document.getElementById(id);
const panes = { editor: $('editor'), run: $('runner'), data: $('data') };
const tabs = Object.fromEntries(Object.keys(panes).map((id) => [id, $('tab-' + id)]));
let page = 'editor', run = null, last = [], viewRevision = 0;
const itemForm = setupItemForm({ form: $('item-form'), existing: $('item-existing'), status: $('item-status'), csv: $('csv'), list: $('list'), validate });

function show(next) {
  page = next;
  for (const key of Object.keys(panes)) {
    panes[key].hidden = key !== next;
    if (key === next) tabs[key].setAttribute('aria-current', 'step');
    else tabs[key].removeAttribute('aria-current');
  }
  tabs.data.disabled = next === 'run';
  if (next === 'run') $('run-title').focus();
  else if (next === 'data') $('data-title').focus();
  else if (document.activeElement === document.body || panes.run.contains(document.activeElement) || panes.data.contains(document.activeElement)) tabs.editor.focus();
}

function table(headers, rows) {
  const output = document.createElement('table');
  const head = output.createTHead().insertRow();
  headers.forEach((name) => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = name;
    head.append(cell);
  });
  const body = output.createTBody();
  rows.forEach((row) => {
    const tr = body.insertRow();
    row.forEach((value) => { tr.insertCell().textContent = value ?? ''; });
  });
  return output;
}

function validate() {
  const doc = inspect($('csv').value);
  const previous = $('list').value;
  const bad = doc.errors.length > 0;
  const issues = bad ? doc.errors : doc.warnings;
  $('report').textContent = bad ? 'Corrija a planilha para continuar.'
    : doc.rows.length + ' linhas válidas · ' + doc.listas.length + ' lista(s).';
  $('report').classList.toggle('fail', bad);
  $('issues').replaceChildren(...issues.slice(0, 25).map((text) => {
    const node = document.createElement('li');
    node.textContent = text;
    return node;
  }));
  $('issues').hidden = issues.length === 0;
  $('list').replaceChildren(...(doc.listas ?? []).map((id) => new Option('Lista ' + id, id)));
  if (doc.listas?.includes(previous)) $('list').value = previous;
  $('start').disabled = bad;
  $('matrix').replaceChildren();
  if (!bad) $('matrix').append(table(['Lista', ...doc.condicoes], doc.matrix.map(({ lista, count }) =>
    [lista, ...doc.condicoes.map((id) => count.get(id) ?? 0)])));
  itemForm.update(doc);
  return doc;
}

function download(name, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function start() {
  if (page === 'run') return;
  const doc = validate();
  if (doc.errors.length) return;
  const sessao = $('session').value.trim();
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(sessao)) {
    $('report').textContent = 'Use um código fictício com letras, números, hífen ou sublinhado.';
    $('report').classList.add('fail');
    $('session').focus();
    return;
  }
  if (last.length && !confirm('A próxima prévia concluída vai substituir os dados desta aba. Quer continuar?')) return;
  run = createRun(plan(doc.rows, { sessao, lista: $('list').value, misturar: $('shuffle').checked }));
  show('run');
  renderRun();
}

function renderRun() {
  const { stage, trial, index, total, segment } = run.state();
  const revision = ++viewRevision;
  if (stage === 'done') {
    last = run.records();
    run = null;
    renderData();
    return;
  }

  const stageReading = stage === 'reading';
  const stageQuestion = stage === 'question';
  $('position').textContent = 'Item ' + (index + 1) + ' de ' + total +
    (trial.tipo === 'treino' ? ' · treino' : '') +
    (stageReading ? ' · trecho ' + (segment + 1) + ' de ' + trial.segmentos.length : '');
  $('stimulus-text').textContent = stageReading ? trial.segmentos[segment] : stageQuestion ? trial.pergunta : '+';
  $('stimulus').classList.toggle('pending', stage === 'ready');
  $('advance').hidden = stageQuestion;
  $('advance').textContent = stageReading ? 'Avançar' : 'Mostrar trecho';
  $('yes').hidden = $('no').hidden = !stageQuestion;
  $('run-tip').textContent = stageQuestion
    ? 'Responda com S (sim), N (não) ou pelos botões.'
    : 'Use Espaço ou o botão para avançar. Só um trecho aparece por vez.';

  if (stageReading || stageQuestion) {
    requestAnimationFrame(() => requestAnimationFrame((now) => {
      if (revision !== viewRevision || page !== 'run' || !run) return;
      run.displayed(now);
      if (document.hidden || !document.hasFocus()) run.hidden();
    }));
  }
}

function action(value, input, now = performance.now()) {
  if (page !== 'run' || !run) return;
  if (value === 'advance' ? run.advance(now, input) : run.answer(value, now, input)) renderRun();
}

function leave() {
  if (page === 'run' && !confirm('Encerrar esta prévia sem salvar os dados parciais?')) return;
  if (page === 'run') { run = null; viewRevision++; }
  show('editor');
}

function renderData() {
  const comprehension = last.filter((r) => r.evento === 'compreensao' && r.tipo !== 'treino' && !r.interrompido);
  const right = comprehension.filter((r) => r.acerto).length;
  const segments = last.filter((r) => r.evento === 'segmento').length;
  const interrupted = last.filter((r) => r.interrompido).length;
  $('data-summary').textContent = last.length
    ? segments + ' trechos · ' + right + '/' + comprehension.length + ' acertos sem contar treino e respostas interrompidas · ' + interrupted + ' eventos interrompidos.'
    : 'Conclua uma prévia para ver e baixar os registros.';
  $('download').disabled = !last.length;
  $('result').replaceChildren();
  if (last.length) $('result').append(table(
    ['Item', 'Tipo', 'Condição', 'Trecho/resposta', 'ms', 'Foco perdido?'],
    last.slice(0, 80).map((r) => [r.item, r.tipo, r.condicao, r.segmento ?? r.resposta, r.tempo_ms,
      r.interrompido ? 'sim' : 'não']),
  ));
  if (last.length > 80) {
    const note = document.createElement('p');
    note.className = 'small';
    note.textContent = 'Mostrando 80 de ' + last.length + ' eventos. O CSV contém todos.';
    $('result').append(note);
  }
  show('data');
}

$('csv').value = exampleCsv;
validate();
$('csv').addEventListener('input', () => {
  $('report').textContent = 'Planilha alterada. Valide os estímulos para atualizar as listas.';
  $('report').classList.remove('fail');
  $('issues').hidden = true;
  $('list').replaceChildren();
  $('matrix').replaceChildren();
  $('start').disabled = true;
  itemForm.update(null);
});
$('example').addEventListener('click', () => {
  if ($('csv').value.trim() && $('csv').value !== exampleCsv && !confirm('Substituir sua planilha pelo exemplo?')) return;
  $('csv').value = exampleCsv;
  validate();
});
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 750000) throw Error('Arquivo maior que 750 KB.');
    if ($('csv').value !== exampleCsv && $('csv').value.trim() && !confirm('Substituir a planilha pelo arquivo importado?')) return;
    $('csv').value = await file.text();
    validate();
  } catch (err) {
    $('report').classList.add('fail');
    $('report').textContent = err.message;
  }
});
$('validate').addEventListener('click', validate);
$('start').addEventListener('click', start);
tabs.run.addEventListener('click', start);
tabs.editor.addEventListener('click', leave);
tabs.data.addEventListener('click', renderData);
$('stop').addEventListener('click', leave);
$('again').addEventListener('click', leave);
$('advance').addEventListener('click', (e) => action('advance', e.detail === 0 ? 'teclado' : 'botao'));
$('yes').addEventListener('click', (e) => action('sim', e.detail === 0 ? 'teclado' : 'botao'));
$('no').addEventListener('click', (e) => action('nao', e.detail === 0 ? 'teclado' : 'botao'));
$('download').addEventListener('click', () => download('bancada-resultados.csv', exportCsv(last)));
$('template').addEventListener('click', () => download('bancada-estimulos.csv', '\uFEFF' + exampleCsv));
window.addEventListener('blur', () => run?.hidden());
document.addEventListener('visibilitychange', () => { if (document.hidden) run?.hidden(); });
document.addEventListener('keydown', (e) => {
  if (page !== 'run' || e.altKey || e.ctrlKey || e.metaKey || !run) return;
  const stage = run.state().stage;
  if (e.key === ' ' && stage !== 'question' && !e.target.closest('a, input, textarea, select, button:not(#advance)')) {
    e.preventDefault();
    if (!e.repeat) action('advance', 'espaco');
  } else if (stage === 'question' && ['s', 'n'].includes(e.key.toLowerCase())) {
    e.preventDefault();
    if (!e.repeat) action(e.key.toLowerCase() === 's' ? 'sim' : 'nao', 'teclado');
  }
});
