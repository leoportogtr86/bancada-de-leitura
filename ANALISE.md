# PCIbex: mapa de arquitetura e escopo

Esta foi uma revisão de arquitetura e dos módulos centrais do código público, não uma auditoria linha a linha nem de infraestrutura. Fontes primárias: [Ibex](https://github.com/addrummond/ibex), [PennController](https://github.com/PennController/penncontroller/tree/master/src), [documentação da Farm](https://doc.pcibex.net/core-concepts/4_pcibex-farm.html).

## Camadas

1. **Ibex**: base de execução; o repositório legado tem controladores de navegador, manual e implementação de servidor. O manual descreve a composição da sequência de trials e a randomização.
2. **PennController**: extensão JavaScript. Os pontos de entrada `index_core.js` e `index_full.js` compõem o motor, o controlador e os elementos. `controller.js` integra ensaios, sequência e contador; `engine.js` coordena estruturas de execução; `tables.js` transforma CSV em ensaios com `Template` e seleciona grupos pelo contador; `elements.js` organiza comandos dos elementos; `items.js` leva ensaios ao formato do Ibex. O catálogo público inclui temporizador, teclado, áudio/vídeo, escala, seleção, gravação, mouse, arrastar/soltar e eye tracking com webcam.
3. **PCIbex Farm**: editor, arquivos e recursos, preview, depurador, download, sincronização Git, link de demonstração distinto do de coleta e resultados. Essa parte foi mapeada pelo comportamento documentado. Não foi identificado um repositório público completo do serviço hospedado atual; o Ibex original não é evidência do código da Farm atual.

Manuais úteis: [estrutura](https://doc.pcibex.net/core-concepts/1_experiment.html), [elementos](https://doc.pcibex.net/elements/), [logging](https://doc.pcibex.net/basic-tutorial/6_logging-data.html), [resultados](https://doc.pcibex.net/advanced-tutorial/12_examining-data.html). A [licença do PennController](https://github.com/PennController/penncontroller/blob/master/LICENSE) deve ser observada se houver reutilização futura.

## Onde a Bancada é diferente

| Parte | Neste piloto | Para evoluir |
| --- | --- | --- |
| Autoria | Formulário de estímulo, CSV com validação, contagem e exemplo pronto | Editor por células, editor de blocos e versão imutável do projeto |
| Leitura | Trecho central + perguntas Sim/Não; CSV com um evento por linha | Máscara móvel, palavra ou região, perguntas configuráveis, comparação com protocolos existentes |
| Desenho | Listas manuais, diagnóstico de equilíbrio, treino antes e ordem reproduzível | Alocação concorrente e auditável, randomização restrita por blocos |
| Exportação | CSV tabular, tempos monotônicos aproximados e interrupções | Formato versionado, dicionário de dados, reconciliação de tentativas e dados ausentes |
| Coleta | Não implementada | Publicação privada de versões, consentimento aprovado, pseudonimização e armazenamento apropriado, recuperação de falhas, permissões |
| Compatibilidade | Não executa scripts antigos, não suporta mídia ou webcam | Validar dois paradigmas antes de expandir; considerar gerar código para a Farm antes de trocar o motor |

Antes de usar em pesquisa: testar equivalência do fluxo e dos registros com tarefas de referência, medir erro de temporização por navegador e dispositivo, testar quedas/reconexões, estabelecer protocolo de consentimento e retenção. Comparar teclado e toque separadamente. Nenhum resultado desta demo é evidência de validade científica.
