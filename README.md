# Bancada de Leitura

Editor visual em português para montar e testar um piloto local de leitura automonitorada. [Abrir a demo pública no GitHub Pages](https://leoportogtr86.github.io/bancada-de-leitura/). Para rodar localmente, sirva `docs/` com `python3 -m http.server 8000 -d docs`.

1. Use o formulário para adicionar ou editar um estímulo, ou importe um CSV UTF-8. São aceitos vírgula, ponto e vírgula e tabulação.
2. Valide e examine a distribuição por condição; selecione a lista e um código fictício.
3. Inicie a prévia. Use Espaço ou o botão, responda Sim/Não e baixe o CSV final.

O paradigma exibe um segmento por vez, no centro, sem máscara; não imita todas as variantes do Ibex. O relógio usa `performance.now()` e início aproximado por `requestAnimationFrame`. Não mede a saída física do monitor nem foi calibrado entre dispositivos. O CSV distingue entrada e marca interrupção por perda de foco. O treino vem primeiro e a ordem dos outros itens é reproduzível pela combinação lista/código. Isso não equivale a alocação automática ou randomização restrita.

Nenhum dado é enviado pelo app. Não há contas, armazenamento, consentimento, link de coleta, gravação audiovisual nem importação de JS do PCIbex. A sessão fica em memória. Use somente dados sintéticos ou de demonstração. O exemplo de relativas ensina a interface; não foi normatizado nem controla fatores de uma pesquisa real. Os arquivos originais do PCIbex não foram copiados.

## Código e testes

- `model.mjs`: CSV, validação das listas, ordem e exportação.
- `engine.mjs`: ciclo de um ensaio e registros, independente da interface.
- `app.mjs`: UI e eventos do navegador; `item-form.mjs`: formulário de estímulo; `demo.mjs`: estímulos sintéticos.
- `node --test tests/*.test.mjs`.

Veja [a análise arquitetural e o mapa de paridade](ANALISE.md).
