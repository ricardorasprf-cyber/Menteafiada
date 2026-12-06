---
name: session-handoff
description: Prepare, verify, or resume a Mente Afiada session handoff between Codex and Claude Code when work is paused, completed, or transferred.
---

# Passagem de sessão

Use as regras do [AGENTS.md](../../../AGENTS.md) e o [modelo de transferência](../../../docs/governanca.md#transferência-de-contexto). A passagem vigente fica em [CONTEXTO_PROJETO.md](../../../CONTEXTO_PROJETO.md#ponto-de-retomada).

1. Reúna o objetivo, as autorizações concedidas, as evidências de testes e a passagem anterior. Confira a worktree, branch, HEAD, índice, alterações locais e arquivos não rastreados. Se houver divergência, registre o que o Git mostra e identifique a origem do registro anterior.
2. Registre o trabalho concluído, as mudanças de outras sessões, os resultados por ambiente, os bloqueios e a próxima ação. Associe cada evidência à versão ou ao ambiente verificado. Preserve as referências históricas de produção e indique quando uma informação ainda depende de confirmação.
3. Para um ensaio ou uma retomada em leitura, apresente o registro na resposta. Com autorização explícita para gravar, atualize o ponto de retomada no contexto. Mantenha segredos e relatórios fora da passagem.
4. Confira se a próxima sessão consegue localizar a base no Git, identificar o trabalho pendente e dizer qual ação exige autorização usando apenas o workspace. Informe as limitações do ensaio, inclusive qual cliente foi usado.
