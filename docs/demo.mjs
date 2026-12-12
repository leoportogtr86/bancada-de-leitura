import { columns, csvCell } from './model.mjs';

const demo = [
  ['*','treino','treino','treino','Na manhã de sábado|a rua|ficou silenciosa.','A rua estava silenciosa?','sim'],
  ['*','d1','distrator','distrator','No fim da tarde|a estudante|guardou o caderno.','A estudante guardou um livro?','nao'],
  ['A','r1','alvo','rel_sujeito','O fotógrafo|que entrevistou|a artista|chegou cedo.','O fotógrafo chegou cedo?','sim'],
  ['A','r2','alvo','rel_objeto','A jornalista|que o diretor|entrevistou|escreveu a matéria.','A jornalista escreveu a matéria?','sim'],
  ['B','r1','alvo','rel_objeto','O fotógrafo|que a artista|entrevistou|chegou cedo.','A artista chegou cedo?','nao'],
  ['B','r2','alvo','rel_sujeito','A jornalista|que entrevistou|o diretor|escreveu a matéria.','O diretor escreveu a matéria?','nao'],
];
export const exampleCsv = [columns.join(','), ...demo.map((row) => row.map((v) => csvCell(v, false)).join(','))].join('\n');
