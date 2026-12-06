# Governança do desenvolvimento assistido

Codex e Claude Code usam os mesmos arquivos do Mente Afiada. Comece pelas [regras da raiz](../AGENTS.md) e pelo [ponto de retomada](../CONTEXTO_PROJETO.md#ponto-de-retomada). Abra as demais referências conforme o trabalho.

| Fonte | Responsabilidade |
|---|---|
| [AGENTS.md](../AGENTS.md) | Regras permanentes e aprovações. |
| [CONTEXTO_PROJETO.md](../CONTEXTO_PROJETO.md) | Passagem vigente, prioridades, arquitetura e produto enquanto estiverem descritos ali. |
| [README.md](../README.md) | Comandos, ambientes, testes, entrega e recuperação. |
| [Supabase](../supabase/README.md) | Inventário, migrações e validação por ambiente. |
| Código, lockfile e Git | Comportamento implementado, versões, alterações e histórico. |

## Fluxo de trabalho

1. **Inicie em leitura.** Confira a worktree, `git status --short --branch`, `git rev-parse --short HEAD`, `git diff` e `git diff --cached`. Se a passagem divergir do workspace, identifique a divergência e as alterações de outras sessões antes de editar. Use o [prompt de retomada](../PROMPT_CLAUDE.txt) se precisar iniciar pelo chat.
2. **Proponha a mudança.** Siga as aprovações do [AGENTS.md](../AGENTS.md). Para mudanças que afetem autorização, pontuação, pagamentos ou banco, descreva o comportamento esperado, as regras que devem sobreviver, os cenários de falha, os critérios de aceite e a recuperação antes da implementação. Registre decisões duráveis num ADR quando houver uma escolha relevante, com contexto, alternativas, decisão e consequências.
3. **Implemente no escopo aprovado.** Em trabalho paralelo, use branches e worktrees distintas e registre a base de cada uma. Se dois agentes precisarem do mesmo arquivo, compare os diffs e combine quem integra. Preserve as alterações locais até que o responsável possa verificá-las. Migrações, agendamentos e deploys precisam de recuperação própria.
4. **Valide e revise.** Use dados sintéticos e selecione os testes pela [matriz de ambientes](../README.md#ambientes-e-dados). Para revisão independente, entregue ao segundo agente o escopo, o diff, os critérios de aceite e as evidências. Ele registra regressões, lacunas e dúvidas para o responsável pela implementação.
5. **Encerre e transfira.** Considere a etapa concluída quando o diff respeitar o escopo, os testes relevantes tiverem resultados ou bloqueios registrados, a documentação afetada estiver atualizada e o estado por ambiente estiver explícito. Aplique as autorizações da raiz antes de cada ação externa.

## Transferência de contexto

Ao alternar entre Codex e Claude Code, o agente que encerra atualiza a passagem com a autorização aplicável. O agente seguinte lê o registro, confere o Git e resume de onde continuará. Registre dúvidas e decisões pendentes junto da próxima ação. Atualize a passagem vigente em [CONTEXTO_PROJETO.md](../CONTEXTO_PROJETO.md#ponto-de-retomada). Use os campos aplicáveis ao trabalho.

| Campo | O que registrar |
|---|---|
| Sessão | Identificador, data, agente e objetivo. |
| Estado do Git | Branch, HEAD, worktree e arquivos alterados, incluindo mudanças sem commit de outras sessões. |
| Entregas e decisões | Trabalho concluído, decisões e referências para commits, PRs ou ADRs. |
| Validação | Testes executados, ambiente, resultado e verificações bloqueadas. |
| Publicação | Evidência datada do que foi publicado ou aplicado por ambiente, quando houver. |
| Continuação | Pendências, riscos, próxima ação e aprovação necessária. |

Antes de alternar entre workspaces, confirme como o próximo agente terá acesso ao trabalho local. Registre referências recuperáveis e mantenha credenciais e relatórios fora do Git conforme as regras da raiz.

### Prompt de encerramento

> Encerre a sessão do Mente Afiada. Confira a worktree, branch, HEAD, índice e alterações locais. Resuma entregas, validações por ambiente, bloqueios e a próxima ação que exige aprovação. Com autorização para gravar, atualize o ponto de retomada em CONTEXTO_PROJETO.md. Preserve as alterações locais e omita credenciais.

## Manutenção e controles

Atualize a fonte correspondente junto com a mudança. Na revisão, confira os links internos, as referências ao código e os fatos que possam ter envelhecido. Ao substituir uma passagem, preserve decisões e evidências duráveis no Git, no PR ou no documento técnico pertinente. Revise este procedimento quando o fluxo ou a ferramenta mudar.

As instruções descrevem o procedimento e as aprovações. A proteção efetiva depende das permissões de escrita e deploy, das credenciais por ambiente, das políticas do banco e dos checks obrigatórios configurados. O [workflow versionado](../.github/workflows/validate.yml) executa lint em PRs para `main`. A exigência de aprovação ou de checks para merge é conferida na configuração do repositório.
