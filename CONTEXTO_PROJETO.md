# Contexto do projeto Mente Afiada

Registro de continuidade em 24/11/2026. A seção abaixo registra o estado de passagem para outra sessão ou ferramenta. O código e o Git determinam o estado atual quando houver diferenças com este documento.

## Ponto de retomada

- **Produção confirmada nesta sessão.** A `main` recebeu o [PR #1](https://github.com/ricardorasprf-cyber/Menteafiada/pull/1) em `03317de`, com trabalho de quizzes, planos, proteção do motor da Arena e preparação de QA. O [PR #2](https://github.com/ricardorasprf-cyber/Menteafiada/pull/2) foi publicado no commit de merge `57886c2`. O usuário confirmou que a correção restaurou o contador de visitas em produção. O ESLint geral dos PRs falhou. Os merges foram autorizados e o GitHub os permitiu.
- **Workspace no momento do registro.** Branch `fix/visits-analytics`, com `HEAD` em `bd4e619` e mudanças ainda sem commit. Há trabalho local da Arena, internacionalização, inventários e migração do Supabase e testes. O ZIP feito em `28fbfdc` é um ponto de recuperação anterior e não contém todo o trabalho posterior.
- **Idioma concluído localmente.** Português, inglês, espanhol e francês no seletor. A preferência salva prevalece sobre o idioma do navegador, e o padrão é português quando nenhum idioma suportado é reconhecido. O atributo `lang` acompanha a escolha. Página inicial, cabeçalho, página e sala da Arena e as quatro abas do painel do proprietário foram verificadas no Edge com serviços simulados. Conteúdo cadastrado preserva o idioma original. Horários oficiais da Arena usam Brasília mesmo quando o navegador está em outro fuso.
- **Idioma em andamento.** O usuário autorizou localizar `/planos` e `/game/host`, mais `ArenaChat`, `LiveWordCloud` e `QuickPulseOverlay`. Os catálogos [plansCopy.js](src/locales/plansCopy.js) e [hostCopy.js](src/locales/hostCopy.js) já existem e os arquivos consumidores têm alterações parciais. A tarefa foi interrompida para este registro. Antes de considerá-la concluída, verifique as chaves `host_category_*` chamadas pelo anfitrião, traduza os rótulos `pulse_*` na renderização e no relatório e revise os textos residuais, estados dos modais e campos de acessibilidade. A última tentativa de ajustar chat, nuvem e catálogo de categorias falhou na aplicação do patch. Os testes de troca de idioma dessas duas páginas ainda não rodaram. Preserve o PIN, o ciclo mensal/anual, os preços em BRL e os dados cadastrados ao testar.
- **Arena em andamento local.** A criação automática por `/api/cron/arena-battle` foi preservada. No banco de produção, `game_room_players` não existe, e a coleta encontrou 2 salas da Arena e 0 sessões com o mesmo ID. `game_players.session_id` referencia `game_sessions.id`. O trabalho local adiciona `game_players.room_id`, entrada e reconexão de convidados por credencial, cálculo de pontuação no servidor e encerramento transacional que grava `final_rank`. O agendamento externo do motor ainda precisa ser confirmado. **A migração não foi aplicada ao Supabase e esse fluxo ainda não foi publicado.** [Controle do Supabase](supabase/README.md) · [Migração](supabase/migrations/20261124190000_arena_room_participation.sql)
- **Limites do QA.** O esquema parcial usado na migração veio dos inventários locais. As operações SQL passaram no PostgreSQL embarcado descartável. Os testes unitários da API da Arena passaram com simulação, assim como os da API de IA. O QA dedicado continua sem `.env.e2e.local`. As chaves do `.env.local` pertencem à produção e ficam fora dos testes com gravação.

## Ordem para continuar

1. Revisar o Git e o diff antes de editar. Se a outra ferramenta usar o mesmo workspace, ela verá os arquivos locais. Se usar outra cópia, transfira também o trabalho não commitado num pacote ou commit revisado e autorizado.
2. Concluir e verificar a tradução de Planos e Anfitrião antes de publicar. Usar serviços simulados para alternar os quatro idiomas sem recarregar, verificar o ciclo de cobrança, a sala aberta, os modais e o relatório. As demais páginas com textos fixos e os formulários do Clerk continuam como trabalho de internacionalização separado.
3. Preparar o Supabase e o Clerk dedicados de QA. Validar uma Arena criada pela automação, entrada sem login, reconexão, respostas, pódio e regressão das partidas ao vivo. Testar somente com dados sintéticos e usar uma autorização separada para cada aplicação de migração ou publicação.
4. Depois do QA, revisar permissões e cotas de quizzes e preparar a gravação transacional de quiz e perguntas. A importação e o salvamento dos quizzes de IA ainda fazem duas gravações.

Comandos locais de referência:

```powershell
git status --short --branch
git diff --check
node --experimental-vm-modules --test tests/unit/*.test.mjs
npm run lint
npm run test:e2e
```

Os testes SQL da Arena estão em [tests/sql/arena-room-participation.sql](tests/sql/arena-room-participation.sql). A suíte real da aplicação é `npm run test:e2e:app` e precisa do [ambiente dedicado descrito no README](README.md#ambientes-e-dados).

Para compartilhar o projeto, exclua `.env.local`, `.env.e2e.local`, credenciais, `supabase/.temp/`, relatórios de teste, `node_modules/`, `.next/` e o ZIP de recuperação. O arquivo local `supabase-esquema.sql` estava vazio. Os inventários JSON em `supabase/schema/` são os artefatos de esquema disponíveis.

## Retomada segura

### Passagem entre Antigravity e Codex

Use o [prompt de retomada](PROMPT_ANTIGRAVITY.txt) em qualquer ferramenta que tenha acesso ao workspace. `AGENTS.md` reúne as instruções de trabalho, este documento guarda o estado de continuidade, `README.md` descreve operação e QA, e [supabase/README.md](supabase/README.md) registra o trabalho de banco. Ao devolver o trabalho ao Codex, atualize o ponto de retomada com o estado do Git, as decisões, os testes executados, as pendências e o estado de cada publicação ou migração. Isso permite retomar apenas com os arquivos do projeto.

- Converse em português do Brasil. Antes de cada nova alteração, explique o que mudará, por quê, quais arquivos ou serviços serão afetados e como será validada. Aguarde autorização explícita. A autorização de uma sessão anterior deve ser reconfirmada quando o escopo mudar.
- Confira `git status --short --branch`, o commit atual e os diffs antes de editar. Preserve alterações locais e confira também os arquivos fora do Git relevantes à recuperação.
- Após autorização, prefira trabalhar em branch separada, com mudanças pequenas e reversíveis. Prepare reversão específica para eventuais alterações em esquema, políticas, agendamentos ou implantação. Reverter código no Git não reverte esses serviços.
- Siga as instruções de [AGENTS.md](AGENTS.md). Antes de escrever código Next.js, consulte o guia aplicável em `node_modules/next/dist/docs/` e observe os avisos de depreciação.
- Use os arquivos em `src` e `scripts` como fonte primária. As bases Markdown são cópias geradas e podem estar desatualizadas ou incompletas. Evite expor valores de configuração e credenciais ao revisar scripts ou ambientes.

## Arquitetura e tecnologias

Aplicação única com Next.js App Router e React, escrita em JavaScript. `src/app` contém páginas, layouts, componentes, manipuladores HTTP e ações de servidor. `src/lib` contém o cliente Supabase, regras de planos, avaliação de conquistas e efeitos sonoros. `src/contexts`, `src/locales` e `src/constants` concentram idioma, traduções e categorias. `public` contém ativos estáticos. `scripts` reúne ferramentas de manutenção e exportação de contexto.

| Tecnologia | Uso no projeto |
|---|---|
| Next.js 16.4.6, React 19.3.0, Tailwind CSS 4 e Geist | Interface, roteamento, APIs e estilos. [Manifesto](package.json) · [Lockfile](package-lock.json) · [Layout](src/app/layout.js) |
| Clerk 7.9.17 e Svix | Login, cadastro, sessões, metadados de perfil e verificação do webhook. Há um proxy do Clerk com domínio de produção fixado no código. [Middleware](src/middleware.js) · [Configuração Next.js](next.config.mjs) · [Webhook](src/app/api/webhooks/clerk/route.js) |
| Supabase JS 2.118.0 | Persistência, assinaturas em tempo real e funções SQL. Navegador e rotas do servidor acessam o banco por caminhos diferentes. [Cliente](src/lib/supabase.js) · [API de partidas](src/app/api/game/route.js) |
| Google GenAI 2.31.0 | Geração de quizzes e recursos do assistente Afiadinho. [API de geração](src/app/api/generate-quiz/route.js) · [Chat](src/app/api/chat/route.js) |
| Vercel, Google Drive e ESLint 9.39.5 | Implantação e abertura agendada da Arena, sincronização das bases de conhecimento e análise estática. [Vercel](vercel.json) · [Drive](scripts/upload-drive.js) · [ESLint](eslint.config.mjs) |

## Funcionalidades e estado atual

| Área | O que existe |
|---|---|
| Quizzes | Criação, edição, duplicação, quizzes oficiais, importação de JSON, CSV e texto e geração por IA com prévia editável e salvamento explícito. Formatos de múltipla escolha, verdadeiro ou falso, lacunas e ordenação. [Editor](src/app/dashboard/quizzes/page.js) · [Importador](src/app/components/ImportQuizModal.js) · [Modal de IA](src/app/components/AiQuizGeneratorModal.js) |
| Partidas ao vivo | Sessões por PIN, telas de anfitrião e participante, QR Code, cronômetro, ranking, pódio, sondagens, nuvem de palavras e recursos de relatório. A tela do anfitrião exibe a capacidade do plano. [Anfitrião](src/app/game/host/page.js) · [Participante](src/app/game/play/page.js) |
| Arena | Batalhas oficiais, temporadas, sala por PIN, ranking e histórico. A abertura tem agendamento local na Vercel. O agendamento efetivo do motor de transições ainda precisa ser confirmado. [Arena](src/app/arena/page.js) · [Sala](src/app/arena/%5Bpin%5D/page.js) · [Motor](src/app/api/cron/arena-engine/route.js) |
| Cursos e conquistas | Catálogo, matrículas, progresso, interface de certificados, conquistas e estúdio para gerenciar cursos, vídeos e materiais PDF. [Catálogo](src/app/dashboard/courses/page.js) · [Sala de aula](src/app/dashboard/courses/%5BcourseId%5D/page.js) · [Estúdio](src/app/dashboard/creator/page.js) · [Conquistas](src/lib/badgeEvaluator.js) |
| Conta e administração | Cadastro, conclusão de perfil, configurações, exclusão de conta, gestão de usuários, preços e acompanhamento de visitas. [Perfil](src/app/completar-perfil/page.js) · [Proprietário](src/app/dashboard/owner/page.js) · [Visitas](src/app/api/analytics/visits/route.js) |
| Planos e gestão | Matriz dos planos gratuito, Aluno Pro, Criador Pro, Institucional e proprietário. A página de planos lê preços do banco. O checkout aguarda integração com o meio de pagamento e o painel B2B contém apenas um título. [Matriz](src/lib/planLimits.js) · [Planos](src/app/planos/page.js) · [Gestor](src/app/dashboard/manager/page.js) |

## Decisões e direções propostas

- A Etapa 1 começou com uma salvaguarda local e a preparação de QA. Os PRs #1 e #2 foram publicados posteriormente, conforme o ponto de retomada acima.
- A direção proposta é manter a aplicação única e separar regras de partidas, contas, conteúdo e administração à medida que os fluxos sejam cobertos por testes. A matriz de planos existente é um ponto de reaproveitamento. Permissões e limites precisam ser aplicados nas operações de servidor e banco.
- Para interface, a proposta é preservar a identidade do Mente Afiada e o Afiadinho, priorizar o trajeto móvel do PIN até o resultado e organizar a navegação por tarefa de aluno, criador e administrador. Dar destaque à entrada por PIN, ao enunciado, às respostas e aos estados da Arena. Prévia jogável, revisão de erros e resumo por pergunta são propostas de evolução, ainda sem aprovação.

## Diagnóstico anterior e estado da validação

O ESLint registrou inicialmente **40 erros e 14 avisos** em 24/11/2026, com concentração em regras de hooks do React. Uma execução posterior, após os ajustes no editor, registrou **38 erros e 13 avisos**. Reexecute para medir a árvore atual. Os testes isolados do Edge passaram nos três perfis com dados sintéticos. A suíte da aplicação e as referências visuais dependem de Clerk e Supabase dedicados. A migração local da Arena já existe, mas o inventário disponível ainda não permite reconstruir todo o projeto de QA por si só.

### Verificações locais dos quizzes

- **Navegador.** Os três cenários isolados dos modais passaram em desktop, tablet e smartphone no Microsoft Edge (nove execuções). Cobrem limite e autoria na importação, edição e cancelamento da prévia de IA e nova tentativa que preserva a edição após uma falha simulada. Execute `npm run test:e2e -- tests/browser/quiz-modals.spec.js`. [Testes dos modais](tests/browser/quiz-modals.spec.js)
- **API de geração.** Sete testes locais passaram com Clerk e Gemini simulados e a matriz de planos real. Cobrem autenticação, bloqueio do plano gratuito, quantidades inválidas, compatibilidade de campos, teto por plano e saídas inesperadas do provedor. A rota atualmente responde com 500 a JSON malformado e com lista vazia e status 200 quando `questions` tem formato inesperado. Execute `node --experimental-vm-modules --test tests/unit/generate-quiz.test.mjs`. [Testes da API](tests/unit/generate-quiz.test.mjs)
- **QA dedicado.** O Playwright reconhece quatro cenários de quizzes nos três perfis (12 execuções). A execução com autenticação e persistência real depende do `.env.e2e.local`, de serviços dedicados e de uma conta sintética de Criador Pro. [Testes de integração](tests/e2e/quizzes.spec.js)

### Riscos e pendências

| Criticidade | Fato observado e limite da evidência |
|---|---|
| Alta | **Motor da Arena exige segredo no código local.** O handler responde com 401 antes de consultar o Supabase quando o bearer não corresponde a `CRON_SECRET`. Ainda falta confirmar em QA a configuração do agendador, o comportamento sem a chave e as permissões usadas na execução autorizada. [Middleware](src/middleware.js) · [Motor](src/app/api/cron/arena-engine/route.js) |
| Alta | **Integridade da pontuação.** As partidas ao vivo ainda têm cálculo no navegador. Em produção, foi confirmada a existência da RPC legada `submit_game_answer_secure`, que aceita valores de acerto e pontos recebidos. A migração local da Arena restringe essa RPC para os papéis do navegador e introduz uma operação de pontuação no servidor, ainda sem validação integrada em QA. [Participante](src/app/game/play/page.js) · [API](src/app/api/game/route.js) |
| Alta | **Permissões e planos.** O painel do proprietário lê perfis, planos e transações pelo cliente e grava alterações de perfil. Algumas telas comerciais consultam `unsafeMetadata` como alternativa. O alcance de leituras e escritas depende das políticas do Supabase. A atualização de papel em Supabase e Clerk pode divergir se uma gravação falhar. [Proprietário](src/app/dashboard/owner/page.js) · [Estúdio](src/app/dashboard/creator/page.js) · [API de papéis](src/app/api/admin/update-role/route.js) |
| Alta | **Persistência da importação.** O modal recebe o ID autenticado e verifica a quantidade de questões antes de gravar. O retorno de sucesso atualiza a lista e a contagem. Com Supabase simulado, a importação no limite preservou a autoria, e os casos acima do limite e sem usuário realizaram zero gravações. Quiz e perguntas ainda são gravados em etapas separadas. [Editor](src/app/dashboard/quizzes/page.js) · [Importador](src/app/components/ImportQuizModal.js) |
| Alta | **Persistência da geração por IA.** O modal envia `amount`, e a API valida uma quantidade inteira positiva e aplica o teto por solicitação. A geração abre uma prévia editável. O editor grava mediante confirmação e atualiza a lista e a contagem após o sucesso. Se a gravação das perguntas falhar, o editor tenta remover o quiz criado. Com Gemini e Supabase simulados, foram verificados o envio da quantidade, o teto, a prévia sem gravações e os resultados de sucesso e falha. A validação no navegador dos dois fluxos, a gravação transacional e a cota acumulada de IA seguem pendentes. [Modal](src/app/components/AiQuizGeneratorModal.js) · [API de IA](src/app/api/generate-quiz/route.js) · [Editor](src/app/dashboard/quizzes/page.js) |
| Alta | **Capacidade aplicada após a entrada.** O anfitrião consulta os jogadores após eventos e tenta excluir o excedente. O resultado da exclusão não é verificado nesse trecho. O controle efetivo depende de garantias no banco ainda não examinadas. [Anfitrião](src/app/game/host/page.js) · [Entrada](src/app/game/play/page.js) |
| Alta | **Ciclo e histórico da Arena.** A configuração versionada da Vercel agenda a abertura. O chamador do motor ainda precisa ser identificado. A referência a `game_room_players` foi confirmada como incompatível com produção. A migração e o código locais propõem o vínculo por `room_id` e encerramento transacional. [Vercel](vercel.json) · [Inventário da Arena](supabase/schema/arena-2026-11-24.json) |
| Alta | **Exclusão de conta pode terminar parcialmente.** A rota prossegue para o Clerk após erros em gravações no Supabase e o webhook também descarta alguns resultados de remoção. Chaves estrangeiras, cascatas e efeitos sobre cada tabela precisam de verificação. [Exclusão](src/app/api/user/delete-account/route.js) · [Webhook](src/app/api/webhooks/clerk/route.js) |
| Média | **Documentação de foco truncada.** O script publica no máximo duas partes de 22 mil caracteres. A tela do anfitrião tinha cerca de 96 mil caracteres na revisão e a parte 2 termina no meio de um botão. Os scripts de Drive também escolhem o primeiro resultado de uma busca por nome. Com nomes repetidos, há risco de atualizar outro documento. [Parte 1](base_foco_atual.md) · [Parte 2](base_foco_parte2.md) · [Foco](scripts/push-focus.js) · [Consolidador](scripts/upload-drive.js) |
| Média | **Desempenho e consistência.** Eventos em tempo real disparam novas consultas completas em alguns fluxos. O painel consulta perfis com `select("*")` sem paginação explícita, o limitador do chat usa memória local ao processo e matrículas combinam banco e armazenamento local sem conferir o erro de algumas gravações. O impacto sob carga ainda não foi medido. [Anfitrião](src/app/game/host/page.js) · [Proprietário](src/app/dashboard/owner/page.js) · [Chat](src/app/api/chat/route.js) · [Matrículas](src/app/dashboard/courses/page.js) |
| Média | **Segredos, ambiente e interface.** O script de diagnóstico pode imprimir parte de uma chave privada em caso de erro. A política de conteúdo permite scripts inline e `eval`. O layout mantém `lang="pt-BR"` quando o seletor muda o idioma. Contraste, teclado, foco, movimento reduzido e anúncios do cronômetro e do ranking precisam de teste manual. [Diagnóstico de chave](scripts/test-key.js) · [Política de conteúdo](vercel.json) · [Layout](src/app/layout.js) · [Idioma](src/contexts/LanguageContext.js) |

## Inventário anterior de alterações locais

Registro histórico anterior à salvaguarda. Consulte o commit `4f629d0` e o estado atual do Git para obter o inventário vigente.

**Arquivos rastreados com alterações locais**

- `package.json` e `scripts/upload-drive.js`
- `src/app/api/game/route.js` e `src/app/api/generate-quiz/route.js`
- `src/app/dashboard/creator/page.js`, `src/app/dashboard/quizzes/page.js` e `src/app/game/host/page.js`

**Arquivos ainda não rastreados**

- `scripts/push-focus.js` e `src/lib/planLimits.js`
- `base_05_apis_core.md`, `base_06_libs_contexts.md`, `base_07_ui_components.md`, `base_08_courses_creator.md` e `base_09_quizzes_game_planos.md`
- `base_foco_atual.md` e `base_foco_parte2.md`

A base consolidada, as bases auxiliares geradas e o ZIP de recuperação estão nas regras de exclusão do [Git](.gitignore). O [README](README.md) registra o fluxo de PR, a matriz de ambientes e os comandos de QA. As bases auxiliares podem documentar configurações e scripts, mas o provisionamento depende de migrações ou de uma definição revisável do esquema e das políticas.

## Prioridades e próximos passos após autorização

| Ordem | Trabalho | Verificação de conclusão |
|---|---|---|
| P0 | Recuperação de código registrada no commit `4f629d0`. Reunir o esquema para QA e verificar papéis, políticas do Supabase e operações administrativas. | A base sintética pode ser recriada. Operações privilegiadas exigem a identidade prevista e o acesso entre contas é verificado. |
| P1 | Validar importação e geração por IA no navegador com QA dedicado. Aplicar cotas na camada de gravação e salvar quiz e perguntas em uma única transação. | O QA confirma autoria, limites, os quatro formatos, edição e cancelamento da prévia e persistência após recarregar. Uma falha ao gravar as perguntas preserva a consistência do banco. |
| P1 | Aplicar capacidade antes de admitir jogadores e corrigir respostas no servidor. Gravar pontuação atomicamente, alinhar histórico e agendamento da Arena e tornar exclusão de conta e sincronização de papéis retomáveis. | Reenvios e concorrência preservam resultado e capacidade. Falhas parciais têm estado identificável e tentativa segura. |
| P2 | Corrigir a exportação de foco para preservar todo o conteúdo e identificar documentos de forma inequívoca. Documentar instalação, banco e implantação. Versionar esquema e políticas e adicionar cobertura dos fluxos críticos. Corrigir lint por área. | Exportação completa, ambiente de teste reproduzível e verificações automatizadas de build, lint e operações críticas. |
| P3 | Medir a carga das partidas e o custo das consultas. Validar a experiência móvel e acessível. Tratar pagamentos e gestão B2B como entregas de produto com critérios próprios. | Dados de latência e volume orientam as mudanças. O fluxo do PIN ao resultado é validado com teclado e leitor de tela. |

Para continuar o P0 de QA, obter uma fonte autorizada das definições SQL, funções, políticas de acesso por linha, permissões e modelo de salas. Provisionar Clerk e Supabase de QA com dados fictícios. Nenhuma política de RLS foi verificada em execução nesta etapa.
