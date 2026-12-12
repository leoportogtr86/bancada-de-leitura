import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect, parseCsv, plan, exportCsv } from '../docs/model.mjs';
import { exampleCsv } from '../docs/demo.mjs';
import { createRun } from '../docs/engine.mjs';

test('exemplo tem listas equilibradas com variantes sem repetir itens', () => {
  const d = inspect(exampleCsv);
  assert.deepEqual(d.errors, []);
  assert.deepEqual(d.warnings, []);
  assert.deepEqual(d.listas, ['A','B']);
  assert.deepEqual([...d.matrix[0].count.values()], [1,1]);
  for (const lista of d.listas) {
    const p = plan(d.rows, { lista, sessao: 'S001', misturar: true });
    assert.equal(p.items[0].tipo, 'treino');
    assert.equal(p.items.length, 4);
    assert.equal(new Set(p.items.map((r) => r.item)).size, 4);
    assert.deepEqual(p, plan(d.rows, { lista, sessao: 'S001', misturar: true }));
  }
});

test('CSV tolera BOM, campos cotados, delimitador ; e nova linha', () => {
  assert.deepEqual(parseCsv('\uFEFFsep;texto\r\n1;"oi; ""sim""\nbeleza"')[1].values,
    ['1','oi; "sim"\nbeleza']);
  assert.throws(() => parseCsv('a,b\n1,"ops'));
});

test('campos obrigatórios, colisões, duplicatas e listas desequilibradas', () => {
  const valid = 'lista,item,tipo,condicao,segmentos,pergunta,correta\nA,i,alvo,x,oi,p?,sim';
  assert.equal(inspect(valid + '\n' + valid.split('\n')[1]).errors.length, 1);
  assert.equal(inspect(valid.replace('oi,p?', 'a||b,p?')).errors.length, 1);
  assert.equal(inspect(valid.replace('p?,sim', 'p?,')).errors.length, 1);
  assert.ok(inspect(valid + '\nB,j,alvo,y,oi,,').warnings.length);
});

test('motor só grava depois de exibir, marca interrupção e separa compreensão', () => {
  const rows = inspect('lista,item,tipo,condicao,segmentos,pergunta,correta\nA,i,alvo,x,a|b,Sim?,sim').rows;
  const run = createRun(plan(rows, { lista: 'A', sessao: 'X', misturar: false }));
  assert.equal(run.advance(50, 'botao'), true);
  assert.equal(run.advance(51, 'botao'), false);
  run.displayed(100);
  run.hidden();
  assert.equal(run.advance(220, 'espaco'), true);
  run.displayed(250);
  assert.equal(run.advance(350, 'espaco'), true);
  assert.equal(run.state().stage, 'question');
  run.displayed(370);
  assert.equal(run.answer('nao', 490, 'botao'), true);
  assert.equal(run.state().stage, 'done');
  const data = run.records();
  assert.deepEqual(data.map((r) => r.tempo_ms), [120,100,120]);
  assert.deepEqual(data.map((r) => r.interrompido), [true,false,false]);
  assert.equal(data[2].acerto, false);
  assert.match(exportCsv(data), /"compreensao"/);
  assert.match(exportCsv([{ segmento: '=2+2' }]), /"'=2\+2"/);
});
