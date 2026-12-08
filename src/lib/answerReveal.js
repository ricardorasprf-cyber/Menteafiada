/**
 * Gabarito na tela do aluno (partida ao vivo).
 *
 * A alternativa correta e a resposta errada só aparecem quando o tempo da questão
 * acaba: o professor deixa a sessão pausada com tempo zerado. Antes disso, quem já
 * respondeu poderia contar a resposta aos colegas que ainda estão respondendo.
 */
export function answerRevealed(session) {
  return (
    session?.status === "EM_ANDAMENTO" &&
    session?.time_state === "PAUSADO" &&
    session?.time_left !== null &&
    session?.time_left !== undefined &&
    Number(session.time_left) <= 0
  );
}

/**
 * Tom de cada alternativa depois da revelação:
 * - "correct": a alternativa certa (verde);
 * - "wrong": a escolhida pelo aluno, quando errada (vermelho);
 * - "muted": as demais (apagadas);
 * - "default": antes da revelação (cores normais).
 */
export function optionTone({ revealed, index, correct, selected }) {
  if (!revealed) return "default";
  if (index === correct) return "correct";
  if (selected !== null && selected !== undefined && index === selected) return "wrong";
  return "muted";
}
