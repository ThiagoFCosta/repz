// Comentário do coach num treino (V7): o Claude comenta depois, com internet; chega pela sincronização e aparece no
// fim do treino e no detalhe do Histórico (versão mais recente).

import { comentarios, execucoes } from '../../app/estado';

export function ComentarioCoach({ treinoId }: { treinoId: string }) {
  const c = comentarios.value.find((x) => x.alvo === 'treino' && x.alvoId === treinoId);
  if (c)
    return (
      <section className="cartao comentario-coach" aria-labelledby={`coach-${treinoId}`}>
        <h2 id={`coach-${treinoId}`} className="cartao-titulo">
          Comentário do coach
        </h2>
        <p className="coach-texto">{c.texto}</p>
      </section>
    );
  // Só para quem usa o coach (já recebeu algo do Claude): sem conector, nada a dizer
  if (!comentarios.value.length && !execucoes.value.length) return null;
  return (
    <p className="muted pequeno">
      O comentário do coach chega depois, com internet, quando o Claude analisar o treino.
    </p>
  );
}
