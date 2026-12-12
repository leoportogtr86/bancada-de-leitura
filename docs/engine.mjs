import { version } from './model.mjs';

export function createRun(plan) {
  let index = 0, segment = -1, onset = null, interrupted = false;
  let stage = 'ready';
  const records = [];
  const current = () => plan.items[index];
  function push(data) {
    const trial = current();
    records.push({
      sessao: plan.sessao, lista: plan.lista, ordem: index + 1, item: trial.item,
      tipo: trial.tipo, condicao: trial.condicao, tempo_ms: null, interrompido: false,
      semente: plan.seed, versao: version, ...data,
    });
  }
  function log(data, now, input) {
    push({ ...data, tempo_ms: Math.round((now - onset) * 10) / 10,
      interrompido: interrupted, entrada: input });
  }
  function nextTrial() {
    stage = ++index === plan.items.length ? 'done' : 'ready';
    segment = -1;
  }
  function setStage(next) { stage = next; onset = null; interrupted = false; }
  return {
    state: () => ({ stage, trial: current(), index, total: plan.items.length, segment }),
    records: () => records.map((r) => ({ ...r })),
    displayed(now) { if (stage === 'reading' || stage === 'question') onset ??= now; },
    hidden() { if (stage === 'reading' || stage === 'question') interrupted = true; },
    advance(now, input) {
      if (stage === 'ready') { segment = 0; setStage('reading'); return true; }
      if (stage !== 'reading' || onset === null || now < onset) return false;
      log({ evento: 'segmento', indice_segmento: segment + 1, segmento: current().segmentos[segment] }, now, input);
      segment++;
      if (segment < current().segmentos.length) setStage('reading');
      else if (current().pergunta) setStage('question');
      else nextTrial();
      return true;
    },
    answer(value, now, input) {
      if (stage !== 'question' || onset === null || now < onset || !['sim','nao'].includes(value)) return false;
      log({ evento: 'compreensao', resposta: value, correta: current().correta, acerto: value === current().correta }, now, input);
      nextTrial();
      return true;
    },
  };
}
