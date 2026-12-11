# Contexto do projeto Mente Afiada

Ponto de retomada atualizado em 11/12/2026. Comece pelo ponto de retomada e confirme os dados locais no Git. O [guia de governança](docs/governanca.md) descreve o protocolo de passagem.

## Ponto de retomada

### Passagem — ampliação de licenças institucionais (Claude Code e Codex)

- **Base e branches.** `origin/main` em `640e7c3` na retomada. Consulta do proprietário em `feat/painel-instituicoes` (`ec2bf1c`, worktree `menteafiada-painel-instituicoes`). Menu por plano em `feat/menu-por-plano` (`b310914`, worktree `menteafiada-menu-por-plano`).
- **Entrega do Claude Code.** `feat/limite-vagas-instituicao` em `074be53`, na worktree principal. A migração `20261218120000_institutional_seat_limit.sql` adiciona cota por escola (5 a 100, padrão 5), histórico, proteção da numeração e alocação concorrente sob trava da instituição. A cota só aumenta e persiste na renovação. Convites pendentes reservam vaga e o gestor fica fora da contagem. A vigência do plano continua controlando o acesso dos educadores. [Abrir o PR da migração, rota e painel do gestor](https://github.com/ricardorasprf-cyber/Menteafiada/pull/new/feat/limite-vagas-instituicao).
- **Contrato.** `POST /api/admin/institutional/seats` recebe `{ organizationId: "123", newLimit: 6 }`. O ID da escola é texto e o limite é inteiro. O proprietário é verificado pelo Clerk e por `profiles.role` na RPC. Sucesso retorna `status`, `limit` e `previous`. Erros: 400 `invalid`, 403 `forbidden`, 404 `not_found`, 409 `decrease_not_allowed` com o limite atual e 503 `unavailable`. A consulta usa `organizations.educator_seat_limit`.
- **Validação do Claude Code, conforme relato da sessão.** PGlite 14/14, incluindo reaplicação, com a reversão bloqueada se houver vaga acima de cinco. Unitários 216/217, com a falha conhecida de traduções. Os sete testes da rota passaram. No QA sem a migração, passaram nove verificações locais do painel com o limite padrão, convite, revogação e acesso negado. Ficou a escola sintética `Escola Limite QA` (ID 7), com a liberação encerrada, conforme o relato.
- **Interface do proprietário, Codex.** `feat/ampliar-licencas-proprietario` em `4d4293c`, worktree `menteafiada-ampliar-licencas`, base `feat/painel-instituicoes` em `ec2bf1c`. O detalhe mostra o limite real e permite confirmar um novo total. O banco anterior à migração continua exibindo cinco vagas e desabilita a ampliação. Os três unitários da consulta passaram, a suíte tem 212 aprovações e a falha conhecida de traduções. Edge sintético em desktop e celular passou com sucesso, conflito, 403, 503 e leitura sem migração. Build com configuração sintética passou e o lint da interface e da passagem manteve os mesmos 40 diagnósticos da base. [Comparar a interface com a página de consulta](https://github.com/ricardorasprf-cyber/Menteafiada/compare/feat/painel-instituicoes...feat/ampliar-licencas-proprietario).
- **QA e produção.** A migração aguarda autorização separada em cada ambiente. Antes do QA, conferir que a conta sintética proprietária está com `owner` também em `profiles`. Depois de aplicar em QA, testar a sexta vaga, o aceite, duas chamadas concorrentes pela última vaga e a interface com a rota real. Em produção, aplicar a migração com autorização antes de integrar e publicar a rota e o painel do gestor. A interface do proprietário entra após a página de consulta e a rota. Merge e deploy seguem com aprovação própria.

### Passagem do Codex — 11/12/2026, créditos, testes, divulgação e webhook do Clerk

- **Git.** Tarefa B em `fix/testes-antigos`, worktree irmã `menteafiada-testes-antigos`, a partir de `origin/main` em `640e7c3`. Esta passagem fica em `docs/passagem-codex-testes-contatos`, worktree irmã `menteafiada-passagem-testes-contatos`. A passagem da Tarefa A está no commit local `8028437` de `docs/passagem-codex-2026-12-10`.
- **Tarefa A — créditos.** `fix/creditos-txt` em `4fdeb4e`, worktree irmã `menteafiada-creditos`, base `52dc513`. O redirecionamento 307 leva `/creditos.txt` a `/quiz/creditos.txt`, com exceções exatas no matcher. Passaram 11 testes unitários e os três testes de navegação no Edge. Os três cenários de modal também falharam na base em desktop. Lint idêntico à base, com 27 erros e 13 avisos. [PR #84 aberto](https://github.com/ricardorasprf-cyber/Menteafiada/pull/84).
- **Testes unitários.** As 12 falhas de carregamento da base anterior se reproduzem quando a opção `--experimental-vm-modules` é omitida. Na base atual, o mesmo erro afeta também o teste de revelação de respostas da Arena. Com a opção, a única falha restante vinha da dependência simulada ausente de `@/lib/trials` no teste de traduções. A branch adiciona `npm run test:unit`, documenta o comando e completa a simulação. A suíte local passou com 210 testes.
- **Tarefa F.** O arquivo `influenciadores-lote-1-contatos.csv` está ao lado do original em `Documents/MenteAfiada`, fora do Git. Foram validadas 30 linhas, com 11 e-mails e 11 WhatsApps (4 perfis com ambos), 8 perfis só com mensagem direta e 4 sem canal direto confirmado. As fontes estão na coluna `observacao`. A importação aguarda o OK do usuário e fica com o Claude Code.
- **Validação e publicação da Tarefa B.** O lint retornou os mesmos 27 erros e 13 avisos da base, conferidos mensagem por mensagem. O commit `5a9ef90` foi enviado ao GitHub e está disponível para [abrir o PR](https://github.com/ricardorasprf-cyber/Menteafiada/pull/new/fix/testes-antigos).
- **Tarefa C — guia do catálogo.** `docs/catalogo-lotes-2-5` em `b2270e5`, worktree irmã `menteafiada-catalogo-lotes-2-5`, base `640e7c3`. O diff aprovado registra 120 domínios, cobertura por região e UF e o método. As fontes documentam 170 dos 171 registros informados em produção, com 16 sem UF. Domínios, UFs, total e ausência de dados de contato conferidos contra os CSVs. Lint idêntico à base, com 27 erros e 13 avisos. [Abrir o PR](https://github.com/ricardorasprf-cyber/Menteafiada/pull/new/docs/catalogo-lotes-2-5).
- **Tarefa D — webhook do Clerk.** Capturas do usuário de 11/12 mostram um endpoint em Production, em `https://menteafiada.net/api/webhooks/clerk`, com 12 entregas bem-sucedidas em sete dias e nenhuma tentativa em Failed na consulta. O erro das 15:03:22 exibido na Vercel foi um POST para `menteafiada.vercel.app`, em Production, rejeitado com 400 e `No matching signature found`. O host indica o destino da requisição. A origem permanece desconhecida e não houve falha observada no endpoint oficial. O painel confirmou as inscrições `user.created`, `user.updated` e `user.deleted`. Não houve alteração em código, credenciais ou configuração.
- **Tarefa E — lote 6.** O usuário aprovou a importação pelo Claude Code. O arquivo `menteafiada-divulgacao-lote-6.csv` fica em `Documents/MenteAfiada`, fora do Git. O parser do painel aceitou as 10 linhas (AC 3, AP 3, RR 2, TO 2), sem repetição de domínios ou telefones contra os 170 registros dos lotes 1 a 5. Falta confirmar a execução e o resultado da importação em produção.
- **Continuação.** O Claude Code pode retomar a importação aprovada do lote 6 e registrar o resultado. O PR #84 está aberto e as branches das tarefas B e C foram enviadas. A passagem segue em branch própria para revisão antes de integrar à `main`.

### Passagem mais recente — 10/12/2026 (noite), 100 questões da PRF, sorteio da Arena só com quizzes elegíveis e Arena de Questões no menu do perfil (Claude Code)

**Estado do Git.**
- `main` em `98cfc39`: PR #81 mesclado às 21h03, fora das janelas das batalhas, e PR #82 às 21h25. O deploy da Vercel foi conferido: o status ficou `success`, a home e `/planos` respondem 200, `/api/cron/arena-battle` sem token responde 401, e as rotas com login respondem 404 sem sessão, como `/dashboard`.
- Esta passagem está na branch `docs/passagem-prf-2026-12-10`.
- As branches `feat/arena-so-elegiveis` e `feat/menu-perfil-arena-questoes` já foram mescladas e aguardam a limpeza, com o OK do usuário.
- Continuam valendo as observações da passagem anterior (logo abaixo):
  - a passagem do Codex está em `docs/passagem-codex-2026-12-10`, sem merge, e vai conflitar no topo deste arquivo; mantenha as duas seções;
  - as worktrees `menteafiada-img` e `menteafiada-creditos` têm trabalho não mesclado;
  - `.vscode/launch.json` e `supabase/.temp/` seguem sem rastrear.

**Entregas em produção**

| Item | O que mudou |
|---|---|
| #81 | Sorteio da batalha: o cron `arena-battle` ignorava `is_arena_eligible` e sorteava qualquer quiz oficial. Agora usa `arenaQuizPool` (`src/lib/arenaEngine.js`): só quizzes oficiais elegíveis e, sem nenhum, até 5 elegíveis quaisquer. Há 2 testes novos em `tests/unit/arena-engine.test.mjs`. Sem migração. |
| #82 | Menu do perfil ("Olá, nome"): novo item "🎯 Arena de Questões" para todas as contas logadas, logo antes de "Criar Sala Ao Vivo", que continua no menu (`data-testid="user-menu-practice"`, texto `nav_practice`). Deploy conferido: o item está no bundle de produção. |
| Dados | **100 questões preparatórias da PRF**, geradas no Gemini e revisadas pelo Claude. São 15 quizzes oficiais com `is_arena_eligible = false`, 60 s por questão e `explanation` preenchido (comentário mais "Base legal:"). Os títulos levam o prefixo "PRF ·": Legislação de Trânsito I, II e III (9, 8 e 8 questões, no tema "PRF · Legislação de Trânsito"), Língua Portuguesa (10), Direito Constitucional, Direito Administrativo e Raciocínio Lógico-Matemático (8 cada), Informática e Direito Processual Penal (7 cada), Direito Penal e Legislação Especial (6 cada), Direitos Humanos e Física (5 cada), Ética e Cidadania (3) e Geopolítica (2). No total, 62 questões de múltipla escolha e 38 de verdadeiro/falso (21 verdadeiras e 17 falsas), com as respostas certas distribuídas assim: A 15, B 15, C 16 e D 16. |
| Dados | O quiz "Legislação de Trânsito - CTB Simulado Oficial" (`6b21bf35-b948-4e32-afbf-9f48af5cea67`, 10 questões) passou para o tema "PRF · Legislação de Trânsito" e saiu das batalhas. |

A produção ficou com 13 temas PRF na Arena de Questões (16 quizzes e 110 questões). O sorteio das batalhas usa os 8 quizzes oficiais de conhecimentos gerais. O usuário rodou o SQL no SQL Editor de produção, com o resultado `16 | 110 | true`. Depois, conferi com a chave pública: 16 quizzes PRF, nenhum elegível.

**Decisões do usuário (10/12/2026)**
- Questões da PRF agrupadas por disciplina, com o prefixo "PRF ·", e fora das batalhas da Arena.
- Na revisão, as alternativas podem ser reordenadas para equilibrar as letras, e afirmações verdadeiras podem ser convertidas em falsas com uma troca sutil, no estilo Cebraspe. Nos dois casos, o comentário é reescrito. Neste lote, 7 afirmações viraram falsas: 052, 066, 079, 082, 083, 087 e 098.
- As questões 051 (produtos perigosos, sem base no CTB) e 077 (efeito suspensivo, com a alternativa certa contraditória) foram trocadas por questões novas sobre o art. 165 (embriaguez) e o art. 218, III (excesso de velocidade acima de 50%).
- As questões 033 e 053 citavam pontos que não confirmei (a natureza da infração do art. 233 e as medidas do art. 244 depois da Lei 14.071/2020). Elas foram reescritas para cobrar só o que é certo.
- Outras correções: gabarito da 004 e da 039 (passaram a falsas); alternativas da 011 e da 037, para evitar duas respostas certas; enunciados da 028, 043, 071 (pistola .380 no lugar da 9 mm, que voltou a ser de uso restrito pelo Decreto 11.615/2023), 074 e 095; comentários e bases legais da 008, 009, 017, 029 e 059.
- As questões de verdadeiro/falso usam os botões padrão "Verdadeiro" e "Falso". Trocar para "Certo" e "Errado" ficou como sugestão, não aprovada.

**Como importar os próximos lotes**
1. O usuário pede ao Gemini, com o prompt-padrão, um MD com o formato `### Questão NNN` e os campos Disciplina, Assunto, Dificuldade, Tipo (`multipla_escolha` ou `certo_errado`), Enunciado, A) a D), Resposta, Comentário, Base legal, Imagem e Crédito.
2. O Claude revisa gabarito, base legal, alternativas, equilíbrio de letras e de verdadeiro/falso e o quadro final. O quadro do Gemini costuma vir errado: neste lote, ele declarou 70 e 30 nos tipos, mas eram 62 e 38. O Claude apresenta as correções e só grava com aprovação.
3. QA: um script Node com `service_role` grava `quizzes` e `questions` direto no Supabase de QA. Antes, confere se a URL é a do QA. O formato de verdadeiro/falso é `options = {"type":"true_false","choices":["Verdadeiro","Falso"],"correctIndex":0|1}`, com `correct_option` igual. Na múltipla escolha, `options` é a lista das 4 alternativas. Depois, roda o roteiro no Edge com conta sintética: temas, todas as questões respondidas pela API, comentário presente e sem gabarito no GET.
4. Produção: o Claude gera um SQL único, um bloco `do $` que aborta se os quizzes do lote já existirem, e o valida no PGlite. O usuário roda no SQL Editor de produção. Os scripts deste lote ficaram no scratchpad da sessão (`prf/build.mjs`, `prf/import.mjs`, `prf/sql.mjs`, `pg/prfsql.mjs`, `prf_qa.mjs`), que é temporário. Recrie os scripts a partir desta descrição, se for preciso.
5. `created_by` dos quizzes oficiais: `user_3MWmNdpT6T35uxv7CtCdkqaWW0h`, o mesmo id em QA e produção. `author_name`: "MenteAfiada".

**Validação**
- Unitários na `main`: 209 de 210. A única falha continua sendo a antiga de `course-translations`, que também falha sem esta mudança.
- `npx eslint` nos arquivos alterados: sem problemas. `next build --webpack`: ok.
- `arenaQuizPool` contra o Supabase de QA: devolve os 9 quizzes oficiais de antes e nenhum dos quizzes PRF.
- QA da Arena de Questões (Edge, Clerk de desenvolvimento, Supabase de QA, conta sintética `student_pro` removida no fim): 7 de 7 verificações passaram. Os 13 temas PRF somam 100 questões, as 100 foram respondidas (62 de múltipla escolha e 38 de verdadeiro/falso), todas mostram o comentário e nenhuma traz o gabarito no GET.
- SQL de produção validado no PGlite: cria 15 quizzes e 100 questões, e uma segunda execução aborta.
- QA do #82 (Edge, Clerk de desenvolvimento, contas sintéticas removidas): 7 de 7 verificações passaram. No Aluno Pro (computador e celular de 390 px) e no Explorador, o item fica logo antes de "Criar Sala Ao Vivo" e abre a Arena de Questões. O lint e o build passaram.

**Continuação**
- Importar os próximos lotes do Gemini com o mesmo fluxo.
- Acompanhar a batalha das 14h de 11/12: a sala deve sortear um dos 8 quizzes de conhecimentos gerais.
- Os demais itens da continuação abaixo seguem valendo: o primeiro Pix real com verificação automática, o plano dos influenciadores, o relatório da extensão, o cartão de crédito na semana de 14/12 e a limpeza de branches e worktrees.

### Passagem anterior — 10/12/2026, gabarito etapa 2, Aluno Pro, Arena de Questões, revelação na Arena e Pix automático (Claude Code)

**Estado do Git.**
- `main` em `40f100f` (PR #79 mesclado). Tudo o que está na tabela abaixo está em produção, com o deploy da Vercel conferido (17:10 de 10/12, horário de Brasília).
- Esta passagem está na branch `docs/passagem-2026-12-10`, rebaseada sobre `40f100f`. Ela inclui o commit anterior com o pedido dos influenciadores e a tarefa F.
- O Codex tem a própria passagem em `docs/passagem-codex-2026-12-10` (worktree `menteafiada-passagem-codex`, base `52dc513`, sem merge), que também insere uma seção no topo deste arquivo. Quem mesclar a segunda resolve o conflito mantendo as duas seções.
- Worktrees com trabalho não mesclado: `menteafiada-img` (`feat/extensao-diagnostico`, extensão 0.4.11 em uso; não remover antes do merge) e `menteafiada-creditos` (`fix/creditos-txt`, do Codex). As worktrees em `AppData\Local\Temp` (`qa/mercado-pago-webhook`, `qa/diagnostico-pix-20261203`, `release/salas-ao-vivo-preview`) continuam aguardando decisão do usuário.
- Na pasta principal seguem sem rastrear `.vscode/launch.json` e `supabase/.temp/`, fora dos commits.
- O merge `52dc513` (`docs/divisao-codex`) foi feito localmente com a mensagem "#71", mas não teve PR próprio. O PR #71 real é o da etapa 2 do gabarito (`3f91b0e`).

**Entregas em produção (10/12/2026)**

| PR | O que mudou |
|---|---|
| #71 | Gabarito, etapa 2: migração `20261216120000_questions_hide_answer_key.sql`. `anon` e `authenticated` só leem `id`, `quiz_id` e `image_url` de `questions`. Aplicada em QA e produção, conferida com a chave pública do site. |
| #72 | Aluno Pro: o modal "Novo Questionário" mostra quantos quizzes a pessoa já criou e o limite do plano (`qz_quota_used`). O limite final ficou em 5 quizzes. |
| #73 | Aluno Pro: até 3 salas ao vivo criadas no total, como o Explorador (`maxLiveRooms: 3`). |
| #74 | Tela de criar sala: quizzes em ordem alfabética e filtro "Meus quizzes", lembrado no navegador. |
| #75 | `/planos`: linha "Salas Ao Vivo Criadas (no total)" na tabela comparativa, com teste de consistência. |
| #76 | Gerador com IA só a partir do Educador Pro (`canUseAiGenerator: false` no Aluno Pro); mensagens e testes ajustados. |
| #77 | **Arena de Questões** (`/dashboard/arena-de-questoes`): treino por tema com as questões oficiais (múltipla escolha e verdadeiro/falso). Modos Novas, Revisar erros e Todas. A correção é feita no servidor (`/api/practice`), que devolve a alternativa certa e o comentário depois da resposta. Explorador: 10 respostas por dia (Brasília); Aluno Pro e acima sem limite (`practiceDailyLimit`). Campo "Comentário (opcional)" no editor (`questions.explanation`). Item no menu, cartão na Minha Central, cartão do Aluno Pro e linha nova em `/planos`. Migração `20261217120000_practice_arena.sql` (coluna `explanation` e tabela `practice_answers`, RLS, só `service_role`), aplicada em QA e produção, roteiro `tests/sql/practice-arena.sql` com 10/10. |
| #78 | **Batalha da Arena**: cada questão aceita respostas por 60 s (prazo de `record_arena_answer`, sem migração) e fica mais 10 s mostrando a certa em verde e a do jogador em vermelho. Cronômetro visível e revisão final. `/api/game/questions?roomId=&reveal=N` só libera depois do prazo; `reveal=all`, com a batalha encerrada. `/api/quizzes` recusa (423) o gabarito do quiz oficial em batalha aberta ou em andamento, exceto para o autor e o proprietário. A batalha de 10 questões passou a durar cerca de 11,5 min. |
| #79 | **Pix automático**: com o QR Code na tela, a página confere o banco a cada 3 s (`GET /api/payments/pix?orderId=`) e o Mercado Pago a cada 15 s. Para depois de 30 min. Pago: o botão vira "✓ Pagamento confirmado" e abre `/planos/bem-vindo`, que confere a cobrança no servidor e mostra os benefícios do plano. Sem migração. |

**Decisões do usuário (10/12/2026)**
- Aluno Pro: 5 quizzes e 3 salas ao vivo no total, sem gerador com IA, com foco em resolver questões.
- Arena de Questões: nome aprovado, só questões oficiais, Explorador com 10 por dia. As questões novas serão geradas pelo usuário no Gemini, em MD, e revisadas e importadas pelo Claude Code, com aprovação por lote.
- Gabarito durante a batalha: em vez de limitar a rota a educadores, o que quebraria salas do Explorador e do Aluno Pro com quizzes oficiais, ele fica fechado só enquanto o quiz está em batalha. Colar na Arena de Questões não foi bloqueado, porque não dá prêmio.
- Cartão de crédito: adiado para a semana de 14/12.

**Validação**
- Unitários na `main` combinada: 207 de 208. A única falha é a antiga de `course-translations` ("somente o autor edita traduções..."). As 6 falhas de `pix-cancel` foram corrigidas em #79: faltava o módulo `@/lib/trials` no teste. Rode a suíte com `node --experimental-vm-modules --test tests/unit/`; sem a flag, os testes com `vm` falham em bloco.
- `npx eslint src tests`: 40 problemas, os mesmos da base. `npm run lint` também varre `.playwright-app/` (artefatos antigos do e2e) e acusa mais de mil problemas que não são do código.
- `next build --webpack` ok em cada branch e na `main` combinada.
- QA no Edge (Clerk de desenvolvimento, Supabase de QA, contas sintéticas removidas):
  - #77: 24/24;
  - #78: 12/12, com quiz oficial de 2 questões e sala sintéticos, removidos;
  - #79: 11/11, com a criação do Pix simulada no navegador. A consulta de status, a mudança de plano e as boas-vindas rodaram de verdade.
- Produção, depois do deploy: home, `/planos` (com "Arena de Questões"), `/arena` e `/api/quizzes/official` respondem 200. As rotas novas recusam quem não tem login. `/planos/bem-vindo` sem login leva à entrada.
- A cobrança sintética do QA de #79 ficou encerrada e vencida em `pix_charges` do QA, porque o `service_role` não tem permissão de apagar cobranças.

**Continuação**
- Acompanhar a primeira batalha com o relógio novo (18h de 10/12) e o primeiro Pix real com a verificação automática.
- Importar os lotes de questões do Gemini com comentários, depois da revisão e da aprovação de cada lote. O primeiro lote, de 100 questões da PRF, entrou em produção (ver a passagem acima).
- Merges que mexem no relógio da Arena devem sair fora das janelas das batalhas (14h, 16h, 18h e 20h, de 5 min antes até uns 15 min depois).
- Plano dos influenciadores no painel de Divulgação: ainda não apresentado (ver pedido abaixo).
- Extensão: aguarda o relatório do "Teste completo" do ChatGPT.
- Semana de 14/12: plano do cartão de crédito. O item "Gabarito, etapa 2" da agenda abaixo já está concluído (#71).
- Limpar as branches já mescladas e decidir sobre as worktrees antigas, com o OK do usuário.

### Passagem anterior — 08 e 09/12/2026, teste de 15 dias, quizzes, cupons, troca do Mercado Pago e extensão (Claude Code)

**Estado do Git.**
- `main` em `aa0867f` (PR #68 mesclado). Tudo o que está na tabela de entregas está em produção, com deploy da Vercel conferido.
- A worktree `menteafiada-img` está na branch `feat/extensao-diagnostico` (`f8f77f5`, 6 commits, enviada ao GitHub e **não mesclada**). O usuário carrega a extensão a partir de `menteafiada-img/extension` (0.4.11): não remova essa worktree antes de mesclar a branch.
- Esta passagem está na branch `docs/passagem-2026-12-09`, que inclui o commit da passagem de 08/12 (`docs/passagem-perfis-gabarito`, que nunca foi mesclada).

**Entregas em produção**

| Item | O que mudou |
|---|---|
| #63 | Teste de 15 dias do Educador Pro, liberado só com aprovação no painel do dono (tabela `trial_grants`, regras em `src/lib/trials.js`). O dono vê um pop-up e escolhe "Aprovar teste", "Recusar" ou "Aprovar todos". A extensão manda mensagens de WhatsApp com clique do usuário na aprovação, 5 dias depois e 3 dias antes do fim. Migração aplicada em QA e produção. |
| #64 | Saiu do painel do dono o quadro "Feedback dos testes". |
| #65 | Aba "Todos" e moderação de quizzes pelo proprietário; a sala abre com o mesmo quiz de exemplo para todos. |
| #66 | Imagens nas batalhas da Arena; certificado em 1 página, com a marca. |
| #67 | 8 quizzes oficiais do fundador, um por categoria, 10 questões cada, com imagens. As questões foram inseridas no banco de produção. |
| #68 | Cupons de parceiros (influenciadores). Migração `20261215120000_partner_coupons.sql` (tabelas `partners` e `partner_redemptions`, RLS ligado, só `service_role`), com rollback em `supabase/rollback/`, aplicada em QA e produção. Regras em `src/lib/partnerCoupons.js`. Página `/planos/cupom/[codigo]`, campo "Usar cupom" em `/planos` e aba "🤝 Parceiros" no painel do dono, com relatório de comissões e "marcar como pago". Teste `partner-coupons`. |

**Decisões do usuário sobre os cupons**
- O cupom dá 15 dias de Educador Pro, com as mesmas regras do teste.
- Só pode usar quem tem conta gratuita e nunca pagou nem testou.
- O parceiro recebe 30% da **primeira** assinatura paga depois do resgate, sobre o valor efetivamente pago (no anual, 30% do valor anual). Estorno zera a comissão.

**Divulgação**
- Lotes 2 a 5 do catálogo (pesquisados pelo Codex): 120 escolas validadas e importadas em produção. O catálogo tem 171 escolas. Falta registrar esses lotes em [docs/divulgacao-catalogo.md](docs/divulgacao-catalogo.md).
- Lista de 30 influenciadores de educação, com alcance aproximado de 20 a 50 mil seguidores, no YouTube, Instagram e TikTok, mais o texto do convite (licença Educador Pro para testar e percentual por assinatura via cupom). O CSV ficou **fora do Git** e já foi movido para `C:\Users\santos.ricardo_prf\Documents\MenteAfiada\influenciadores-lote-1.csv`. O contato com os influenciadores é feito pelo usuário.

**Troca da conta do Mercado Pago (09/12/2026, concluída)**
- Os Pix passaram a cair numa conta nova do Mercado Pago. A aplicação nova, "Mente Afiada", usa Checkout Transparente com a API de Orders e credenciais de produção.
- Webhook da conta nova: `https://menteafiada.net/api/webhooks/mercado-pago`, evento Order.
- O usuário trocou `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` na Vercel (Production) e fez redeploy. `MERCADO_PAGO_PIX_ENABLED` ficou como estava. Não houve mudança de código.
- Com o OK do usuário, as 3 cobranças pendentes da conta antiga foram encerradas no banco de produção. Só mudou `pending = false`; nada foi apagado. Referências: `1a6060a4…`, `b449ca7b…` e `f6df376e…`. Elas não seriam consultáveis com o token novo.
- Evidências:
  - o webhook responde 400 a uma chamada vazia (as chaves estão presentes; sem elas seria 503) e 401 a uma assinatura falsa;
  - os registros da aplicação nova mostram 2 ordens criadas (201) e canceladas (200) em 09/12, às 16:52 e 16:53, nos testes do usuário com a conta fundador;
  - o código Pix gerado traz a chave de recebimento da conta nova.
- **Pagamento real validado (09/12/2026, 17:19):**
  - o usuário pagou um Pix de R$ 1,00 (Educador Pro anual) na conta fundador;
  - o webhook confirmou o pagamento e liberou o acesso até 09/12/2027 (`payment_transactions` aprovada);
  - o usuário decidiu não estornar.
- **Preço de teste:** para esse teste, o usuário pôs "Total anual" = R$ 1,00 no painel do dono por cerca de 4 minutos (17:18 a 17:22, horário de Brasília). Depois, deixou o campo vazio de novo, e o anual voltou a R$ 14,90 × 12 = R$ 178,80; o banco foi conferido. Ninguém mais comprou nesse intervalo. Lição: testar preço no QA, nunca no painel de produção.
- As cobranças de teste de 09/12 estão todas encerradas.
- Pendências:
  - Apagar o webhook da aplicação antiga é opcional; serve só para evitar avisos recusados (401) nos registros.
  - A conta antiga deve continuar ativa para estornos de pagamentos antigos.
  - Um Pix antigo pago agora cai na conta antiga e exige liberação manual do acesso.

**Extensão — diagnóstico da IA (branch `feat/extensao-diagnostico`, 0.4.11, não mesclada)**
- Ajustes ganhou "🩺 Testar IA" e "Teste completo", com relatório para copiar. Ele traz os seletores encontrados, o teste de colagem, os tempos de resposta e os candidatos a seletor. O Registro mostra o tempo de cada resposta da IA.
- **Gemini, corrigido e homologado no Chrome do usuário:**
  - o seletor de envio pegava o item desativado "Enviar arquivos…", e a pergunta às vezes nem era enviada;
  - agora usa "Enviar mensagem" e só clica em botão visível e ativo;
  - antes, a resposta levava cerca de 96 s; agora envia em 0,6 s, a resposta começa em 3 s e termina em 5 s.
- **ChatGPT, em andamento:**
  - O ChatGPT mudou a página. O campo agora é um ProseMirror sem `#prompt-textarea`, o que já foi corrigido, e o botão "Enviar" já funciona: a conversa é criada.
  - **A resposta não é lida**: não existe mais `data-message-author-role` nem `data-turn`, e nenhum candidato foi encontrado.
  - A 0.4.11 localiza no teste completo o texto `##meta` na página e registra a cadeia de elementos, iframes e shadow DOM.
- Validação: 28 testes da extensão (`extension-core`, `extension-diagnosis`) e lint limpo. O ChatGPT não pode ser testado por automação (Cloudflare), só no navegador do usuário.
- Pausada a pedido do usuário. **Próximo passo:** o usuário roda o "Teste completo" com o ChatGPT na 0.4.11 e envia o relatório. Com `textHits`, ajusta-se o seletor da resposta. Depois, PR e merge com o OK do usuário.

**Agenda da semana de 14/12/2026 (pedido do usuário)**
1. **Gabarito, etapa 2:** plano na passagem de 08/12, logo abaixo. Primeiro no QA; produção só com aprovação específica.
2. **Cartão de crédito pelo Mercado Pago:** começar pelo plano detalhado para aprovação, sem mexer em nada antes.
   - Proposta recomendada ao usuário, ainda sem aprovação formal:
     - pagamento **avulso**, igual ao Pix (acesso até a data final, sem renovação automática);
     - só **Aluno Pro e Educador Pro**;
     - **parcelamento só no anual, com juros pagos pelo comprador**;
     - mensal à vista;
     - Institucional fica de fora por enquanto.
   - Técnica:
     - Card Payment Brick no lugar do "Cartão de Crédito — Em breve" do modal de `/planos`, para que os dados do cartão não passem pelo servidor;
     - rota que cria a ordem `/v1/orders` com o token;
     - reaproveitar a confirmação e o estorno do Pix (`src/lib/pixCheckout.js` e o webhook atual);
     - tratar cartão recusado e 3DS;
     - provável migração pequena para registrar o meio de pagamento (a tabela atual é `pix_charges`);
     - variável nova com a Public Key, pública, na Vercel;
     - QA com as credenciais de Teste e cartões de teste do Mercado Pago;
     - mensagens nos 4 idiomas.
   - Estimativa: 3 a 5 dias úteis até produção, com aprovações para a migração no QA, a migração na produção, o merge e deploy e um pagamento real pequeno com estorno.
   - **Estrangeiros:** o Mercado Pago no Brasil exige CPF ou CNPJ do comprador para pagar com cartão, segundo o assistente do painel; nada na integração contorna isso. Para o público de fora, a opção é um meio internacional (Stripe ou PayPal), numa etapa separada. A verificação da conta leva de alguns dias a 2 semanas, então o usuário pode abrir a conta com antecedência.
3. Retomar a extensão (ChatGPT), se o usuário enviar o relatório.

**Outras pendências**
- O webhook do Clerk segue registrando "Assinatura inválida" mesmo depois da troca do segredo. Provavelmente há um segundo endpoint com outro segredo. Não foi investigado.
- `creditos.txt` dá 404 em produção, porque o matcher do middleware protege arquivos `.txt`.
- Aba de histórico de versões e melhorias no painel do dono: só uma ideia do usuário. Recomendado um arquivo versionado no repositório. Não implementar sem pedido.
- As 12 falhas antigas dos testes unitários.
- Limpar worktrees antigas em `AppData\Local\Temp` (várias marcadas como `prunable`) e versionar os scripts de QA, que estão no scratchpad e podem se perder.

**Divisão entre Claude Code e Codex (a partir de 10/12/2026, decisão do usuário)**

| Tarefa | Responsável |
|---|---|
| Gabarito, etapa 2 (migração) | Claude Code |
| Cartão de crédito pelo Mercado Pago | Claude Code |
| Extensão: leitura da resposta do ChatGPT (branch `feat/extensao-diagnostico`) | Claude Code |
| Limpeza das worktrees antigas desta máquina (`menteafiada-img` guarda a extensão em uso) | Claude Code |
| `creditos.txt` dando 404 (matcher do middleware) | Codex |
| As 12 falhas antigas dos testes unitários | Codex |
| Registrar os lotes 2 a 5 em [docs/divulgacao-catalogo.md](docs/divulgacao-catalogo.md) | Codex |
| Erros "Assinatura inválida" no webhook do Clerk (só investigação e relatório) | Codex |
| Novos lotes do catálogo ou de influenciadores (pesquisa) | Codex |
| Influenciadores no painel de Divulgação, com acompanhamento pela extensão (pedido de 10/12/2026) | Claude Code |
| **Tarefa F:** buscar os e-mails comerciais dos 30 influenciadores do lote 1 | Codex |

**Pedido novo de 10/12/2026: influenciadores no painel de Divulgação (Claude Code; plano antes de implementar)**
- Os influenciadores entram no painel de Divulgação numa categoria própria, separada das escolas, e o acompanhamento é feito pela extensão.
- Quem tem e-mail recebe o convite como rascunho no Gmail; o usuário revisa e envia com um clique. Quem só tem Instagram ou TikTok recebe o texto pronto para copiar.
- O CSV foi movido para `C:\Users\santos.ricardo_prf\Documents\MenteAfiada\influenciadores-lote-1.csv` (fora do Git). São 30 nomes, 27 do YouTube e 3 do Instagram; só 2 têm e-mail, nenhum tem WhatsApp e 12 têm Instagram.
- Restrição técnica: `outreach_prospects.phone` é `not null unique`, então os influenciadores não cabem na tabela atual sem migração. A migração só é feita com aprovação específica.
- **Tarefa F (Codex):** buscar os e-mails comerciais dos 30 influenciadores (aba Sobre do YouTube, site, bio do Instagram) e devolver o CSV com a coluna `email` e a fonte de cada e-mail. Só contatos comerciais publicados pelo próprio influenciador. O Codex não altera `extension/` nem o código do painel de Divulgação enquanto o Claude Code trabalha neles.

Regras para não haver conflito:
- Nesta semana, só o Claude Code cria migrações, para que as datas das migrações não se cruzem.
- O Codex não altera estes arquivos, em uso pelo Claude Code:
  - `src/lib/pixCheckout.js`;
  - `src/app/planos/`;
  - `src/app/api/payments/`;
  - `src/locales/plansCopy.js`;
  - `extension/`.

  Se uma correção depender deles, o Codex só registra a necessidade.
- Cada agente trabalha em branch e worktree próprias, a partir da `main`, abre o próprio PR e registra a passagem neste arquivo, conforme [docs/governanca.md](docs/governanca.md).
- Merge, deploy e qualquer ação em produção continuam dependendo do OK do usuário.

**Próxima ação.** Na segunda-feira, 14/12/2026, confirmar com o usuário a ordem da semana. Começar pela etapa 2 do gabarito no QA e pelo plano detalhado do cartão, cada um com aprovação antes de executar.

### Passagem anterior — 08/12/2026, perfis do Clerk e gabarito no servidor (Claude Code)

**Estado.** `main` em `813ce66` (PR #61 mesclado). Tudo abaixo está em produção, com deploy da Vercel conferido e testado pelo usuário em menteafiada.net.

**Entregas**

| Item | O que mudou |
|---|---|
| Webhook do Clerk | O Clerk de produção não tinha nenhum endpoint, por isso contas novas não ganhavam perfil e ficavam fora de "Perfis & Planos". O usuário criou o endpoint `https://menteafiada.net/api/webhooks/clerk` com `user.created` e `user.updated`, trocou `CLERK_WEBHOOK_SECRET` na Vercel e fez redeploy; o teste `user.updated` deu Succeeded. `user.deleted` ficou de fora de propósito: o tratamento apaga o perfil e os `game_players` da conta. |
| #62 | `GET /api/profile` cria o perfil que falta no primeiro acesso (Explorador, nome e e-mail do Clerk, papel só dos metadados públicos válidos), sem alterar perfis existentes. Botão "Sincronizar contas do Clerk" no painel do dono (`/api/admin/profiles/sync`, só proprietário): prévia sem gravar e confirmação antes de criar (`ignoreDuplicates`). Teste `profiles-self-heal`. Em produção, o usuário sincronizou as 2 contas que faltavam: 5 perfis. |
| #61 | Gabarito, etapa 1 (só código): aluno e Arena recebem as perguntas por `/api/game/questions` sem gabarito (lacunas e ordenação embaralhadas, de forma estável); `?reveal=N` só libera a alternativa certa com o tempo esgotado na questão atual. Professor lê as questões completas por `GET /api/quizzes?quizId=` (autor, proprietário, ou quiz público/oficial). Mudança de comportamento: o anfitrião não abre mais quizzes privados de outros educadores. Teste `answer-key-privacy`. |
| #54 | Documentação da passagem anterior. |

**Validação**
- QA local no Edge com Clerk de desenvolvimento e Supabase de QA, contas e quiz sintéticos, removidos ao fim: perfis 22/22; gabarito 23/23, com a professora no computador e o aluno num celular de 390 px (sem rolagem lateral, nenhuma resposta com gabarito, correção no servidor dos 4 tipos). Scripts `profiles_qa.mjs` e `gabarito_qa.mjs` no scratchpad da sessão (fora do Git).
- Lint comparado mensagem por mensagem: nenhuma nova. Build `--webpack` ok. Suíte unitária: as mesmas 12 falhas antigas.
- No QA, as contas de desenvolvimento Ricardo Alves e MenteAfiada ganharam perfil no banco de QA (efeito da sincronização de teste).
- Na worktree, `next dev` não serve (Turbopack não segue o atalho do `node_modules` e o Clerk não carrega): use `next build --webpack` e `next start -p 3200`.

**Prévias da Vercel não funcionam para branches comuns.** O ambiente Preview genérico não tem `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (o middleware falha com MIDDLEWARE_INVOCATION_FAILED) e usa o Supabase de produção sem a chave de serviço. Só as branches `qa/pix-institucional`, `qa/pix-ciclos-preview` e `qa/mercado-pago-webhook` têm o conjunto completo. Configurar prévias apontando para o QA exige aprovação de credenciais.

**Pendências**
- **Gabarito, etapa 2 — agendada pelo usuário para a semana de 14/12/2026.** O banco ainda aceita `select` em `questions` com a chave pública (política "Leitura de questões", `using (true)`). Plano apresentado: (1) ler, só para consulta, a definição da visão `public_quiz_questions` no QA e na produção; (2) migração que revoga `select` em `questions` de `anon` e `authenticated` e concede só as colunas `id`, `quiz_id` e `image_url` (mantém a lista do painel de quizzes, que embute `questions(id, image_url)`, e as contagens); revogar também a visão se ela expuser gabarito; (3) `src/app/api/quizzes/official/route.js` contar com a chave de serviço; (4) aplicar primeiro no QA e rodar `profiles_qa`/`gabarito_qa` e os testes; (5) produção só com aprovação específica. Reversão: devolver o `grant select`.
- Investigar as 12 falhas antigas dos testes unitários.
- Remover a worktree `menteafiada-img` e versionar os scripts de QA (extensão, perfis, gabarito).
- Lote 2 do catálogo (Codex, seguindo [docs/divulgacao-catalogo.md](docs/divulgacao-catalogo.md)).

**Próxima ação.** Na semana de 14/12/2026, confirmar com o usuário e executar a etapa 2 do gabarito no QA.

### Passagem anterior — 08/12/2026, quiz ao vivo, planos e extensão 0.4.5 (Claude Code)

**Estado.** `main` em `7459807` (PR #55 mesclado). Tudo abaixo está em produção, com deploy da Vercel conferido. A cópia principal continua na branch `fix/extensao-acompanhar`, já mesclada: o usuário carrega a extensão a partir dessa pasta. A cópia temporária `menteafiada-img` (worktree com atalho para o `node_modules` da principal) foi usada para o site e pode ser removida com cuidado.

**Entregas mescladas**

| PR | O que mudou |
|---|---|
| #56 | Imagens das questões voltaram a aparecer: CSP `img-src` aceita `https:` e saiu o `crossOrigin` das imagens. Teste `csp-images`. |
| #57 | Imagem abaixo do enunciado nas telas do aluno e do professor e nos jogos de lacunas e ordenação. |
| #58 | Correção urgente do #57: a tela do aluno caía ao entrar na sala ("Cannot access 'eG' before initialization"), porque a imagem era declarada depois de um `return` antecipado que já a usava. Teste `play-page-image-order`. |
| #59 | Limites aplicados iguais aos anunciados (tabela abaixo) e selos em português nos cards de planos, no lugar dos rótulos internos. Teste `plans-consistency`. |
| #60 | Aluno vê a alternativa certa em verde e a errada escolhida em vermelho só quando o tempo da questão acaba (`src/lib/answerReveal.js`). Sorteio abre por inteiro (portal acima do painel lateral). Finalizar, Encerrar Sala e Próxima na última questão pedem confirmação. O chat sai da impressão/PDF e fecha com a sala. Teste `quiz-feedback-host-ux`. |
| #55 | Extensão 0.4.5 (detalhes abaixo). |

**Limites dos planos (decisão do usuário, em `src/lib/planLimits.js`)**

| Plano | Alunos por sala | Quizzes |
|---|---|---|
| Explorador | 25 | 3 |
| Aluno Pro | 25 | 5 |
| Educador Pro | 300 | ilimitado |
| Institucional | 500 | ilimitado |

**Extensão 0.4.5 (homologada pelo usuário no Chrome)**
- Só acompanha contatos do catálogo ou adicionados. Lê o formato novo do WhatsApp: direção pela classe, pelo lado da tela, pelo remetente ou pelo ícone. Avisos do sistema ficam de fora.
- Fim das respostas em ciclo:
  - textos enviados pela extensão nunca contam como resposta do contato;
  - nenhum pedido à IA durante um envio;
  - uma resposta automática por mensagem do contato;
  - texto cortado no envio para os próximos balões e pausa o auto-envio do contato.
- A IA responde entre `##inicio` e `##meta`; avisos da página e resumos de raciocínio são descartados. Cada pedido leva as últimas 20 mensagens marcadas Nós/Contato.
- "Nova conversa na IA", do zero: a IA deixa de ver as mensagens anteriores do contato. Um só seletor de IA nas abas Conversa e Ajustes.
- Roteiro: convida a conhecer e pergunta da plataforma gamificada atual; o teste de 1 mês só com interesse claro. Roteiro salvo igual ao padrão antigo é trocado; roteiro editado é mantido.
- Limites de auto-envio contam respostas, não balões.
- O auto-envio só responde quando o contato escreveu por último. Decisão mantida: se a equipe escreve depois do contato, a extensão não atropela.

**Validação**
- Testes unitários: os novos passam. Seguem as mesmas 12 falhas antigas da suíte, sem relação com estas mudanças.
- Lint comparado mensagem por mensagem com a `main`, sem mensagem nova. Lição do #57: comparar só a contagem escondeu um erro de variável usada antes de ser declarada.
- QA da extensão no Edge com WhatsApp e IA simulados (`ext_qa2`, `cycle_qa`, `reconnect_qa`, `prune_qa`, `provider_qa`, `backup_qa`). Os scripts ficam fora do Git, no scratchpad da sessão, e podem se perder: vale versioná-los.
- Produção: páginas carregam sem erro de JavaScript; o usuário testou numa sala real os itens dos PRs #57 e #60.

**Pendências**
- **Gabarito exposto (prioridade).** A política "Leitura de questões" (`20261208150000_quizzes_server_only.sql`) libera `select` em `questions` para `anon` e `authenticated` com `using (true)`. Com isso, qualquer pessoa lê todas as questões com o gabarito, inclusive as de quizzes privados. As telas do aluno (`game/play`) e da Arena leem `correct_option`, e o gabarito dos outros tipos fica em `options` (`correctIndex`, `correctSequence`, `correctOrder`). Há também a visão `public_quiz_questions`, que não está nas migrações. A correção precisa de migração e de rotas no servidor, com plano aprovado antes.
- Investigar as 12 falhas antigas dos testes unitários.
- Remover a worktree `menteafiada-img` e versionar os scripts de QA da extensão.
- Lote 2 do catálogo (Codex, seguindo [docs/divulgacao-catalogo.md](docs/divulgacao-catalogo.md)).

**Próxima ação (superada).** O plano do gabarito foi aprovado e a etapa 1 entrou no PR #61; veja a passagem mais recente.

### Passagem anterior — 07/12/2026, Divulgação no painel do proprietário, fase 2 (Claude Code)

**Estado.** `main` em `4c7b06c` (PR #52 mesclado, com a extensão fase 1 e o botão de abertura). Branch `feat/divulgacao-painel`, na cópia principal.

**Aprovado pelo usuário**
- Migração no QA.
- Token `OUTREACH_SYNC_TOKEN`.
- Régua de estrelas:
  - 5★: EAD ou híbrido, declara Kahoot, Mentimeter, Wayground ou similar, porte pequeno ou médio e WhatsApp ativo;
  - 4★: EAD com portal ou AVA e sinais de metodologias ativas;
  - 3★: EAD com WhatsApp;
  - 2★: grande grupo ou central genérica;
  - 1★: pouca aderência.
- Catálogo inicial de 50 escolas, em lotes, cobrindo todo o Brasil. Só entra quem publica WhatsApp institucional, com a fonte salva.

**Entregas**
- Migração `20261213120000_outreach.sql`, com rollback. Aplicada só no QA.
- Rotas:
  - `GET/POST/PATCH /api/admin/outreach` e `GET /api/admin/outreach/[id]`, só para o owner;
  - `GET/POST /api/outreach/sync`, por token, liberada no middleware.
- Regras em `src/lib/outreach.js` e CSV em `src/lib/outreachCsv.js`.
- Painel `OutreachPanel`, na aba "📣 Divulgação":
  - indicadores e funil;
  - abas Próximos contatos, Já contatados e Catálogo;
  - filtros por estrelas, UF, situação e busca;
  - importação e exportação de CSV;
  - edição de situação, estrelas e notas;
  - gaveta com a conversa e o histórico.
- **Extensão 0.2.0:**
  - sincroniza a cada 2 minutos, com envio dos contatos alterados e recebimento do catálogo;
  - Ajustes ganhou endereço do site, token e "Sincronizar agora";
  - a importação de CSV saiu da extensão e foi para o painel;
  - eventos por contato.
- `tests/unit/outreach.test.mjs`.

**Validação**
- 107 testes unitários e lint sem erro novo (segue o erro antigo do `fetchInitialData` no owner).
- Build OK.
- `ext_qa.mjs` aprovado.
- `site_qa.mjs` aprovado: site local no QA, dono sintético, extensão com páginas simuladas. Ele conferiu:
  - API sem login ou token recusada;
  - importação (4 novos, 1 sem WhatsApp ignorado);
  - ordem por estrelas;
  - recusa;
  - filtro de estrelas;
  - sincronização (3 prospects; a recusa fica de fora);
  - conversa, eventos e datas gravados no site;
  - "Respondeu" no topo da fila;
  - detalhe completo.
- Os dados sintéticos foram removidos ao final.

**Catálogo, lote 1.** 50 escolas pesquisadas e validadas com `cleanProspectRow`, com o CSV fora do Git. O método, a régua, o formato e a lista de sites já catalogados estão em [docs/divulgacao-catalogo.md](docs/divulgacao-catalogo.md). Os próximos lotes podem ser feitos pelo Codex seguindo esse guia.

**Implantação (07/12/2026, autorizada pelo usuário)**
- Migração `20261213120000_outreach.sql` aplicada em produção. Conferido: RLS ligado, `anon` e `authenticated` sem acesso, `service_role` grava.
- `OUTREACH_SYNC_TOKEN` cadastrado na Vercel (Production, sensível), pela CLI local.
- PR #53 mesclado (`095dcf9`) e deploy da Vercel com sucesso. Ele inclui a extensão 0.3.0, com backup diário automático em `Downloads/MenteAfiada/contatos-AAAA-MM-DD.csv`.
- Lote 1 importado em produção: 50 escolas, com 50 eventos `import`.
- Fumaça em produção: `/api/outreach/sync` responde 401 sem token e com token errado; com o token devolve 50 itens de catálogo (3 de 4★, 41 de 3★, 6 de 2★). `/api/admin/outreach` sem login fica bloqueada.
- QA do backup (`backup_qa.mjs`, no Edge com contatos sintéticos e a rede bloqueada): opção ligada por padrão, CSV correto (BOM, cabeçalho, ordem por estrelas), registro no painel e opção desligável. O nome final do arquivo não pôde ser conferido, porque o Playwright renomeia os downloads.

**Pendências**
- O usuário precisa recarregar a extensão (0.3.0) em edge://extensions e colar o token em Ajustes.
- Teste real com o WhatsApp e a conta de IA do usuário.
- Lote 2 do catálogo, com foco em Norte, Nordeste e Centro-Oeste, escolas técnicas e candidatos a 5★.

### Passagem anterior — 07/12/2026, extensão Copiloto de Conversa, fase 1 (Claude Code)

**Estado.** `main` em `5795bda` (PR #51 publicado). Os 4 cursos estão em produção, com 8 aulas cada, sem duplicação. Branch `feat/extensao-copiloto`, na cópia principal.

**Pedido do usuário.** Fase 1 aprovada, com estas mudanças em relação à proposta:
- a resposta da IA é obtida automaticamente;
- a IA é a que ele escolher (ChatGPT, Gemini ou Claude), com uma conversa própria na IA para cada número;
- há uma chave de auto-envio;
- a conversa deve ser fluida e humanizada.

Ele também pediu um catálogo de possíveis clientes (escolas EAD), um controle do diálogo visível na extensão e no painel do proprietário ("Próximos contatos sugeridos") e sugestões para esse controle.

**Entregas**
- `extension/` (Manifest V3, carregada sem compactação). Arquivos:
  - `lib/core.js`: regras puras e testadas;
  - `background.js`: fila de pedidos à IA e regras do auto-envio;
  - `content/whatsapp.js` e `content/ai.js`: leitura e envio nas páginas;
  - `panel/`: abas Conversa, Próximos, Contatos, Registro e Ajustes.
- Os dados ficam só no `chrome.storage.local` e podem ser exportados em CSV. Não há banco nem chave de API nesta fase.
- **Proteções do auto-envio:**
  - desligado por padrão;
  - a primeira mensagem nunca é automática;
  - só responde quando o contato escreveu por último;
  - respeita horário, limite por contato por hora e limite diário;
  - pausa quando a IA marca "humano";
  - quando o contato pede para parar, marca a recusa e desliga o auto-envio;
  - pausa humana de 4 a 45 s com botão Cancelar;
  - não sobrescreve texto que você já digitou.
- `tests/unit/extension-core.test.mjs` (11 testes).

**Validação**
- 100 testes unitários e lint sem erro.
- QA no Edge com a extensão carregada e páginas simuladas do WhatsApp e do ChatGPT, servidas em HTTPS local com `--host-resolver-rules` que bloqueia os outros hosts. O script está no scratchpad da sessão (`ext_qa.mjs`).
- O QA passou: resposta automática da IA, conversa da IA guardada por número, inserir, envio em 3 balões, auto-envio com status e e-mail extraídos da linha `##meta`, recusa sem novo envio, importação de CSV e lista de próximos contatos.
- Na primeira tentativa, a janela aberta pela extensão escapou da rota simulada e carregou o chatgpt.com real, sem login, com o roteiro e dados fictícios. Isso foi corrigido com o servidor local.

**Pendências**
- O teste real com o WhatsApp e a conta de IA do usuário. Os seletores das páginas reais podem precisar de ajuste em Ajustes > Seletores.
- O merge da extensão depende de aprovação. Ela não afeta o site.
- **Fase 2, depende de aprovação e migração:**
  - tabelas `outreach_contacts`, `outreach_messages` e `outreach_events`;
  - API para o dono, com token, para a extensão sincronizar;
  - seção "Divulgação / Próximos contatos" no painel do proprietário.
- O catálogo de escolas EAD depende de o usuário definir critérios.

### Passagem mais antiga — 07/12/2026, cursos completos (Claude Code)

**Estado.** `main` em `a253f1f` (PR #50 publicado; o curso de Matemática está em produção, com 8 aulas). Branch `feat/cursos-completos`, na cópia principal e sem worktrees. Não rastreados a preservar: `.vscode/launch.json` e `supabase/.temp/`.

**Pedido do usuário ("faça todos").** Escrever os outros três cursos.

**Entregas**
- `content/courses/ciencias-natureza.mjs`, `redacao-dissertativa.mjs` e `estudo-ativo.mjs`. Cada curso tem 8 aulas em texto, com 4 ou 5 exercícios com resposta por aula, e é gratuito.
- O curso de Redação usa o modelo do ENEM (5 competências, proposta de intervenção) e não promete nota máxima.
- `tests/unit/lesson-text.test.mjs` valida os 4 cursos e confere que títulos e slugs são únicos.

**Validação**
- 89 testes unitários (`node --experimental-vm-modules --test tests/unit/`); lint sem erro nos arquivos alterados.
- Os 3 cursos foram publicados no Supabase de QA com `scripts/publish-course.mjs`.
- `%TEMP%/devdb/courses_all_qa.mjs` aprovado. Ele conferiu:
  - catálogo com 4 cursos;
  - aula 1 de cada curso novo formatada, com 4 respostas fechadas que abrem;
  - 8 aulas de Ciências concluídas e certificado emitido;
  - nenhum erro de página.

**Pendências**
- Aprovação para publicar os 3 cursos em produção, com o SQL idempotente gerado por `%TEMP%/course_sql.mjs` e executado por `supabase db query --remote=icstsnwdxvkcftiqhhai`.
- Aprovação para o merge.
- Divulgação: o usuário recusou a API oficial em fases e pediu algo simples, uma extensão de navegador que ajude no diálogo do WhatsApp Web, lendo e respondendo mensagens. Proposta de copiloto com humano no controle entregue no chat, aguardando aprovação.

### Passagem mais antiga — 07/12/2026, cursos reais (Claude Code)

**Estado.** `main` em `ce40af0` (PR #49, etapa 4, publicado; Lighthouse em produção: desempenho 63→71, acessibilidade 95→100, boas práticas 93→100, SEO 100). O Search Console foi verificado pelo usuário; falta enviar o `sitemap.xml`. Branch `feat/cursos-reais` com a mudança dos cursos.

**Pedido do usuário.** Retirar os 4 cursos fictícios de "Cursos e materiais" ou, de preferência, criar conteúdo de verdade. Escopo autorizado: passos 1 e 2, começando por um curso completo para revisão.

**Entregas**
- O catálogo (`src/app/dashboard/courses/page.js`) mostra só cursos publicados no banco e, quando não há nenhum, o aviso "Novos cursos em breve". `src/lib/demoCourses.js` continua no código só para a rota de progresso. Em produção há 5 matrículas e 11 aulas marcadas nos cursos fictícios; nada foi apagado.
- Texto das aulas com marcação simples (`src/lib/lessonText.js` e `src/app/components/LessonText.js`): subtítulos, listas, dica, negrito e "Ver resposta" escondida. Textos antigos continuam aparecendo como parágrafo.
- Primeiro curso: `content/courses/matematica-basica.mjs`, com 8 aulas em texto e 33 exercícios com resposta. É gratuito e de criação da plataforma (`creator_clerk_id` nulo; o dono edita pelo Estúdio).
- `scripts/publish-course.mjs`: idempotente, nunca apaga, recusa a produção sem `--prod`.

**Validação.** 85 testes unitários (4 novos), build OK, lint sem erro. Curso publicado no Supabase de QA. `%TEMP%/devdb/courses_qa.mjs` aprovado: catálogo sem fictícios, aula formatada, respostas fechadas que abrem, 8 aulas concluídas e certificado.

**Pendências**
- Revisão do curso pelo usuário.
- Aprovação específica para publicar em produção: `node scripts/publish-course.mjs <env de produção> content/courses/matematica-basica.mjs --prod`.
- Merge com aprovação.
- Escrever os outros cursos (Ciências, Redação, Estudo Ativo).
- Proposta de divulgação (pedido novo do usuário): pesquisa feita sobre WhatsApp oficial, WhatsApp Web, LGPD e o que o código oferece; proposta entregue no chat e aguardando decisão.

### Passagem histórica — 07/12/2026, etapa 4: home e SEO (Claude Code)

**Estado do Git.** Cópia principal, sem worktrees. `main` em `5a9020b` (PR #48 publicado: login volta ao início, rádios com CSP, YouTube no intervalo, até 3 salas no Explorador). Branch `feat/home-seo` com a etapa 4, aguardando aprovação de merge e deploy. Não rastreados a preservar: `.vscode/launch.json` e `supabase/.temp/`.

**Escopo aprovado pelo usuário ("autorizo").** As perguntas 1 e 2 ficaram sem resposta e seguiram a recomendação: o professor é o público principal no topo, com o PIN sempre visível; as salas públicas mostram só o título do quiz e o número de alunos.

**Entregas**
- **Página inicial:** `src/app/page.js` passou a ser componente de servidor (metadados, canônico e JSON-LD com WebSite, Organization e WebApplication). O conteúdo foi para `src/app/HomeClient.js`:
  - hero para o professor; os botões são "Criar conta grátis" e "Ver a Arena" sem login, e "Criar sala ao vivo" e "Minha central" com login;
  - cartão do PIN;
  - "Acontecendo agora", com a próxima batalha (calculada no navegador com `nextArenaBattle`) e até 3 salas públicas (Supabase carregado sob demanda, atualização a cada 30 s, sem respostas fora de ordem);
  - 3 passos do professor e 6 recursos;
  - resumo do plano grátis com números do `planLimits`;
  - bloco discreto de cursos e rodapé.
- **Textos:** `src/locales/homeCopy.js`, chaves `landing_*` nos 4 idiomas. As chaves `home_*` antigas continuam no dicionário.
- **SEO:**
  - `src/lib/site.js`: endereço `https://menteafiada.net`, páginas públicas e caminhos privados.
  - Layout raiz com `metadataBase`, modelo de título "%s | MenteAfiada", Open Graph e Twitter.
  - Layouts de metadados em `/arena`, `/planos` e `/game/play`, cada um com título, descrição, canônico, openGraph e twitter próprios. O Next substitui esses objetos por inteiro, então o `card` é repetido em cada layout.
  - `/arena/[pin]` usa noindex, título absoluto e sem canônico.
  - `robots.js` bloqueia `/dashboard`, `/api/`, `/game/host`, `/sign-in`, `/sign-up` e `/completar-perfil`. `sitemap.js` lista as 4 páginas públicas.
  - Imagem de compartilhamento 1200×630 (`src/lib/shareImage.js`). Existe uma cópia em `src/app/game/play/opengraph-image.js` porque essa rota aninhada não herdava a imagem da raiz.
- **Middleware:** liberados `/robots.txt`, `/sitemap.xml` e `/opengraph-image(.*)`. Antes, o Clerk mandava esses endereços para o login.
- **CSP:** `connect-src` ganhou `https://*.client.protect.clerk.com:*`. São as sondagens antibot do Clerk em portas não padrão, que geravam erros no console em produção.

**Validação (local, Supabase de QA e Clerk de teste)**
- 81 testes unitários (5 novos em `tests/unit/home-seo.test.mjs`) e build OK. Lint sem erro novo.
- `%TEMP%/devdb/home_qa.mjs` aprovado com a CSP de produção injetada:
  - robots, sitemap e imagens OG;
  - título, canônico, og e twitter de cada página;
  - noindex da sala da Arena e JSON-LD;
  - sala pública sintética sem nome do professor;
  - formulário de PIN;
  - 3 larguras × 4 temas sem rolagem lateral;
  - botões com login;
  - nenhum bloqueio de CSP e nenhum erro de página.
- Lighthouse local: acessibilidade 95 → 100 e erros de console zerados. O desempenho local não é comparável, porque o servidor local não tem CDN nem compressão e usa o Clerk de desenvolvimento.
- Linha de base em produção: desempenho 63, LCP 4,4 s, TBT 880 ms. Medir de novo depois do deploy.
- Revisão independente (4 dimensões, 19 agentes): corrigidos o escape do JSON-LD, a corrida no polling das salas, o `aria-live` da contagem, o título e o og da sala da Arena, os textos (IA e importação só nos planos pagos, "até 3 salas para experimentar", prêmio do campeão em vez de certificado, nome do termômetro em en, es e fr), o alt da imagem e os emojis ocultos para leitores de tela.
- Um achado da revisão foi refutado pelo QA: segundo ele, /arena e /planos ficariam sem og:image, mas o HTML gerado tem a imagem.

**Continuação**
- Pedir aprovação do merge (que faz o deploy). Depois do deploy:
  - conferir `/robots.txt`, `/sitemap.xml` e a prévia no WhatsApp;
  - rodar o Lighthouse de novo em produção;
  - orientar o usuário a cadastrar o domínio no Google Search Console e enviar o sitemap.
- Próxima etapa: 5) Meu Perfil v1 (o `badgeEvaluator` deve contar a Arena; bug "Top 20+").

### Passagem anterior — 07/12/2026, continuação (Claude Code)

**Estado do Git.** Cópia principal `C:\Users\santos.ricardo_prf\menteafiada`, sem worktrees. A `main` continua em `95a58fb` (PR #43). Há três PRs abertos, um sobre o outro, todos com base na `main`. Devem ser integrados nesta ordem, porque cada um contém os commits do anterior:
1. `docs/passagem-20261207` (PR #44): passagem anterior.
2. `feat/central-jogador` (`bd6d224`): etapa 3.
3. `feat/intervalo` (`a210fcd`, `3e30ab2`, `c9abd99` e esta passagem): Intervalo, volume, menu enxuto e login no próprio site.

Não rastreados a preservar: `.vscode/launch.json` e `supabase/.temp/`.

**Publicado em 07/12/2026** com aprovação do usuário, nesta ordem e com deploy da Vercel OK em cada merge:
- #44: `631fb2a`;
- #45: `10606c2`;
- #46: `6de452c`.

Conferido em produção:
- `/`, `/arena`, `/planos`, `/sign-in` e `/game/play` respondem 200;
- `/dashboard`, `/dashboard/courses`, `/dashboard/achievements` e `/game/host` sem login vão para `https://menteafiada.net/sign-in?redirect_url=…` (antes iam para `accounts.menteafiada.net`);
- o menu sem login mostra Arena, Entrar por PIN e Planos.

A Vercel **não tem** `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL`, e não deve ter: o destino depois do login vem do fallback `/dashboard` do código, que respeita o `redirect_url`.

Falta conferir logado em produção: a central, o menu com Conquistas e Aprender mais, e o Intervalo numa sala real.

**Correções depois da publicação (branch `fix/login-radios-youtube`, aguardando merge)**

O usuário testou em produção e relatou quatro pontos. Situação de cada um:
- **Login:** o fallback do Clerk voltou para `/` (página inicial), a pedido do usuário. O `redirect_url` continua sendo respeitado.
- **Nenhuma rádio tocava em produção.** A CSP do `vercel.json` não tinha `media-src`, e o valor caía em `'self'`. O `next start` local não aplica o `vercel.json`, por isso o QA local passou. Correções:
  - **CSP:**
    - `media-src` passa a liberar só os domínios das rádios e seus redirecionamentos (`*.radiohost.de`, `*.srg-ssr.ch`), mais `blob:`;
    - `connect-src` passa a liberar a EBC (HLS);
    - `frame-src` passa a liberar `www.youtube-nocookie.com`.
  - **Lista de rádios:** a do usuário, conferida no Edge; as 8 que tocaram, mais a Rádio MEC FM. Ficaram de fora a SomaFM e a ABC Jazz, que não tocaram a partir daqui. A Radio Swiss Jazz usa `…/srgssr/rsj/mp3/128`, porque o endereço original redireciona para http.
  - **Teste unitário novo:** confere que todo host de `BREAK_STATIONS` está na CSP.
  - **QA:** `break_qa2.mjs` injeta os cabeçalhos do `vercel.json` nas páginas e falha se houver bloqueio de CSP.
- **YouTube no intervalo:**
  - Opção "Vídeo do YouTube": `parseYouTubeId` aceita `watch`, `youtu.be`, `shorts`, `live` e `embed`, só de domínios do YouTube.
  - Player `youtube-nocookie` com `enablejsapi`. Volume e mudo vão por `postMessage`. O evento `onError` mostra um aviso, por exemplo quando a incorporação está bloqueada.
  - O botão "Trocar som" muda de rádio, vídeo ou sem som no meio do intervalo, sem mexer na contagem.
  - No modo vídeo, o layout cabe em 1366×900 abaixo do cabeçalho do site.
- **Criar sala para todas as contas:**
  - Conta do usuário: o Institucional dela tinha sido **encerrado** pelo painel do dono às 04:50 de 07/12/2026, e a conta ficou no plano básico. O limite de 3 do Explorador era de **quizzes**, não de salas, e a conta tinha 0 quizzes.
  - Decisão do usuário: "Criar Sala Ao Vivo" aparece para toda conta logada (menu da conta e central). O Explorador fica com **até 3 salas no total** (`maxLiveRooms`).
  - O servidor (`/api/game/live`, ações `room_quota` e `create_session`) recusa a 4ª sala com 403 `room_limit`. Depois de inserir, reconta e desfaz o excesso (pedidos simultâneos).
  - Se a consulta do plano falhar, não limita: `resolvePlanForUser` marca o plano com `lookupFailed`.
  - O dono e os planos pagos não têm limite.
  - A contagem usa as linhas existentes de `game_sessions`, então salas apagadas pelo dono devolvem a cota.

**Validação (local, Supabase de QA e Clerk de teste)**
- 76 testes unitários e build OK.
- Lint sem erro novo.
- `break_qa2.mjs`, 30 de 30, com a CSP de produção:
  - contador "0 de 3" e criação da sala;
  - 11 opções de som;
  - Coldplay & Hits, Swiss Jazz, MEC FM (HLS) e Bossa Nova tocando, com trocas chegando ao aluno;
  - YouTube tocando, com − e silenciar agindo no `<video>` do player;
  - layout sem rolar;
  - limite: aviso, botão desativado e 403 no servidor.
- `break_qa.mjs` (regressão) aprovado.
- Revisão independente (fluxo com 3 agentes): 3 achados confirmados e corrigidos:
  - rebaixamento do plano quando a consulta falha;
  - corrida na criação de salas;
  - redirecionamento http da Swiss Jazz.
- Fora do escopo e já existente em produção: a CSP bloqueia as sondagens de rede do Clerk em portas não padrão (`*.client.protect.clerk.com:8443` etc.).

**Entregas publicadas em 07/12/2026**

| Branch | Conteúdo |
|---|---|
| `feat/central-jogador` | Etapa 3. Central do jogador em `/dashboard`: `src/app/dashboard/PlayerHub.js` e `page.js`, `/api/player/summary` e `src/lib/playerHub.js`. Mostra a posição no ranking mensal da Arena, batalhas e pódios, a próxima batalha (14/16/18/20 h de Brasília), salas públicas, partidas ao vivo, conquistas recentes, bloco do professor e entrada por PIN. Fallback do login do Clerk em `/dashboard` (`layout.js`). Cabeçalho ajustado no celular. Painel do professor: o "Questão X de Y" fica sempre acima dos botões, inclusive depois de liberar as respostas. |
| `feat/intervalo` | **Intervalo da turma.** Componente `src/app/components/ClassBreak.js`; rádios em `src/lib/breakStations.js`; dependência `hls.js` 1.7.4. O botão ☕ aparece na sala de espera, nos controles do jogo e na tela final, entre "Jogar Novo Quiz" e "Voltar ao Menu Principal". O professor escolhe de 1 a 60 minutos e uma rádio (MEC FM e Nacional FM da EBC, Radio Paradise Mellow ou Radio Paradise) ou "Sem som". A rádio toca só na tela do professor. Os alunos veem a contagem pelo canal `class-break-<sessão>` (eventos `break_start`, `break_sync` a cada 10 s e `break_end`). Há volume (silenciar, −/+, faixa, ↑/↓/M, último valor guardado no navegador), +1 minuto e Encerrar. No fim automático, o som para. A SomaFM ficou de fora porque bloqueia acesso de outros sites. **Menu:** Arena, Entrar por PIN, Conquistas (só logado), Aprender mais (só logado) e Planos. "Jogar" e "Ranking" saíram a pedido do usuário; "Minha central" foi para o menu da conta. **Login:** `clerkMiddleware(..., { signInUrl: "/sign-in", signUpUrl: "/sign-up" })`. Em produção, as páginas protegidas mandavam quem não estava logado para `accounts.menteafiada.net`, que não existe (DNS_PROBE_FINISHED_NXDOMAIN). |

**Decisões do usuário (07/12/2026)**
- Intervalo: a contagem aparece para o professor e para os alunos, e a rádio toca só no professor. As rádios foram pesquisadas e propostas pelo Claude e mostradas ao usuário.
- Menu: retirar "Jogar" e "Ranking", trocar "Meu Perfil" por "Conquistas" e esconder "Aprender mais" sem login.

**Validação por ambiente (local, Supabase de QA e Clerk de teste)**
- Testes e build:
  - 71 testes unitários passaram;
  - build de produção OK;
  - lint comparado à `main` sem erro novo em todos os arquivos alterados desde a `main`.
- Correção do método de lint: o formatador `unix` saiu do ESLint, e as comparações antigas feitas com ele saíam vazias. Use `-f json`.
- Central: QA com contas sintéticas aprovado, incluindo posição exata no ranking, batalhas, sala pública, partida ao vivo, desktop e celular.
- Intervalo e menu: QA com professor e aluno sintéticos no Edge (`%TEMP%/devdb/break_qa.mjs`), 35 de 35:
  - menu com e sem login e `/sign-in` do site;
  - as três rádios testadas tocando, volume pelo popup, botões e atalhos;
  - +1 minuto chegando ao aluno, encerrar, fim automático, tela final;
  - professor saindo da tela no meio do intervalo.
- Revisão independente (fluxo com 3 agentes): 4 defeitos do Intervalo confirmados e corrigidos em `3e30ab2`:
  - o `<audio>` era recriado e ignorava o volume;
  - o hls.js vazava ao encerrar durante o carregamento;
  - o `break_end` não saía na desmontagem;
  - erro fatal do HLS deixava "carregando" para sempre.

**Variáveis da Vercel (resolvido).** Nenhuma ação foi necessária. Nota original: Na Vercel, `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` deve passar a `/dashboard` sem redeploy manual; o valor entra no próximo deploy. Também é recomendável conferir `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in` e `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`. O token da Vercel CLI local expirou (403).

**Continuação**
- Integrar os PRs na ordem acima, com aprovação de cada merge, e conferir o deploy: `/dashboard` logado, menu, `/dashboard/courses` sem login abrindo `/sign-in` e Intervalo numa sala real.
- Etapas seguintes sem mudança: 4) home e SEO; 5) Meu Perfil v1; 6) Planos; 7) cursos restritos (migração, QA primeiro); 8) Perfil v2. Continuam pendentes os testes de quizzes e a troca de plano com plano pago ativo.
- Riscos: as rádios são de terceiros e podem mudar de endereço, mas falhas aparecem como aviso e a contagem segue. A rede da escola pode bloquear streaming.

### Passagem anterior — 07/12/2026, etapas 1 e 2 (Claude Code)

**Sessão.** Claude Code, 06 a 07/12/2026. Objetivo: testes de salas e quizzes pedidos pelo usuário e início do reposicionamento da plataforma (foco em jogos). O usuário encerrou a sessão pedindo a documentação completa e continuará depois.

**Estado do Git.** Cópia principal `C:\Users\santos.ricardo_prf\menteafiada`, sem worktrees em uso. A `main` local e a remota estão em `95a58fb` (merge do PR #43), publicada em menteafiada.net. Esta passagem está na branch `docs/passagem-20261207`, com PR de documentação aberto e aguardando aprovação para o merge, porque o merge na `main` gera deploy. Arquivos não rastreados que não são desta entrega e devem ser preservados: `.vscode/launch.json` (configuração local) e `supabase/.temp/` (vínculo da CLI do Supabase). As branches `fix/salas-publicas`, `feat/institucional-escola` e `feat/menu-jogar` já foram integradas.

**Entregas desta sessão (em produção)**

| PR | Merge | Conteúdo |
|---|---|---|
| #38 a #41 | ver tabela abaixo | Gravações fechadas, cancelamento do Pix pendente, tela do professor e salas públicas na Arena |
| #42 | `f754eb9` | Etapa 1, Institucional liberado pelo proprietário: escolher Institucional no painel do dono pede o nome da escola, cria `organizations` com a conta como gestora e libera 1 mês sem Pix e sem receita (linha em `pix_charges` com `source = 'owner_grant'`, valor 0). Botões Renovar +1 mês, Encerrar e Liberar 1 mês (gestor antigo com papel permanente). Ao vencer, o gestor e os professores das vagas voltam ao básico, pois a vigência é lida no banco. A conta fica com papel `participant`/`free` no Clerk e em `profiles`, senão o papel permanente manteria o plano. Rota `POST /api/admin/institutional` (só owner), RPC `grant_institutional_access`, rótulo "liberado pela plataforma" no painel do gestor e nome da escola no painel do dono. Corrigido o nome da escola no Pix: `/s+/g` trocava a letra "s" por espaço (`src/lib/schoolName.js`) |
| #43 | `95a58fb` | Etapa 2, menu: Jogar (`/arena#arena-public-classes`), Arena, Entrar por PIN (`/game/play`), Ranking (`/arena#arena-ranking`), Meu Perfil (`/dashboard/achievements`, só logado), Aprender mais (Cursos e materiais; Estúdio para educadores) e Planos. Menu completo a partir de 1280 px; abaixo disso, botão de menu, e no celular o tema, Entrar e Criar conta ficam dentro dele. Menu da conta inalterado. Ícone da aba: raio no degradê do logotipo (`src/app/icon.svg`, `favicon.ico` 16/32/48 px, `apple-icon.png`) |

**Decisões do usuário (07/12/2026)**
- Reposicionamento: foco principal em quizzes, batalhas na Arena e perfil do jogador; cursos, materiais, certificados e estúdio ficam em "Aprender mais". Não apagar funcionalidades, rotas, tabelas nem dados.
- Regras de trabalho: branch nova por etapa, testes a cada etapa, **perguntar antes de qualquer aplicação em produção (banco ou deploy/merge)**, responder em português. Migrações: QA primeiro, produção só com aprovação específica.
- Institucional atribuído pelo dono = assinatura mensal; ao vencer, gestor e contas indicadas voltam ao básico. Consequência aceita: quem tinha Educador Pro manual sem prazo também volta ao básico no vencimento.
- Planos: vale o limite do código (`src/lib/planLimits.js`) e os textos de `/planos` serão corrigidos; implementar o Selo VIP (hoje inexistente).
- Destino depois do login: autorizada a troca de `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` na Vercel (etapa 3). Confirmar o valor com o usuário antes de alterar.
- Perfil público: mostra só o apelido e vem desligado por padrão (LGPD, menores).
- Cursos restritos por escola (etapa 7): quando o plano da escola vence, continuam acessíveis e passam a ser públicos.
- Ícone da aba: raio (entregue).

**Validação por ambiente**
- Local (`.env.local` → Supabase de QA `gnbrajhnsvfyeswotbxp` + Clerk de teste): 61 testes unitários (`node --experimental-vm-modules --test tests/unit/`), lint comparado à `main` sem piora, build de produção OK em cada etapa.
- QA, etapa 1: migração aplicada; roteiro SQL `tests/sql/institutional-owner-grant.sql` 15/15 em transação desfeita; QA pela aplicação com contas sintéticas (criadas e excluídas) e `INSTITUTIONAL_PIX_ENABLED=1` só no processo local, 18/18 (liberar, papel zerado no Clerk, painel do dono, convite aceito, vencimento derruba gestor e professor, renovar, encerrar, sem receita).
- Etapa 2: capturas em 1366, 1024 e 375 px sem rolagem lateral; favicon, `icon.svg` e `apple-icon.png` servidos.
- Não verificado: telas logadas do menu no celular, painéis do dono e do gestor no navegador após a etapa 1 e `npm run test:e2e`. A revisão automática por subagentes da etapa 1 não rodou (limite de uso); o diff foi revisado manualmente.

**Publicação**
- 07/12/2026, produção: migração `20261212120000_institutional_owner_grant` aplicada **antes** do merge do PR #42. Conferido: 10 cobranças preservadas como `pix`, 1 pagamento preservado, função executável só por `service_role`.
- PRs #41 (`4b1a456`), #42 (`f754eb9`) e #43 (`95a58fb`): checagem da Vercel OK e deploy de produção OK; `/`, `/arena`, `/planos`, `/icon.svg` e `/favicon.ico` respondem 200.

**Continuação**
- Ação do usuário: no painel do dono, usar "Liberar 1 mês" no Ricardo Alves (gestor antigo, papel permanente e sem escola) para criar a escola e o vencimento. Conferir o painel no navegador.
- **Próxima etapa (3), aguardando "pode" do usuário:** central do jogador em `/dashboard`, hoje um redirecionamento para `/dashboard/participant` (galeria de insígnias; `/dashboard/achievements` reexporta essa página). Conteúdo previsto: jogar agora (salas públicas e PIN), posição no ranking da Arena, conquistas recentes e atalhos. Depois, apontar "Jogar" (`PlatformHeader.js`, `mainNav`) e o destino do login para ela. Os redirecionamentos de fallback do Clerk estão em `src/app/layout.js` (≈ linhas 57-58), e as variáveis `FORCE_REDIRECT` da Vercel os sobrepõem. O teste `tests/e2e/live-room-qa.spec.js:174` espera `/` depois do login e precisa ser ajustado junto.
- Etapas seguintes: 4) home e SEO; 5) Meu Perfil v1 (`src/lib/badgeEvaluator` ignora a Arena: `game_answers`/`room_id`; o ranking da Arena mostra "Top 20+" indevidamente); 6) Planos (textos conforme `planLimits`, Selo VIP); 7) cursos restritos por domínio de e-mail ou lista do gestor (`courses`/`course_lessons` têm leitura pública hoje; migração de alto risco, QA primeiro); 8) Perfil v2.
- Pendente de sessões anteriores: testes dos quizzes (criar, editar, importar, gerar com IA, excluir) e troca de plano para quem já tem plano pago ativo.
- Riscos: o painel do gestor e o do dono leem `pix_charges.source`; qualquer banco sem a migração `20261212120000` quebra o painel do gestor. Uma conta que ocupa vaga numa escola não pode receber o Institucional (`other_school`), e uma com outro plano pago no Pix também não (`other_plan`).

### Passagem anterior — 06 a 08/12/2026 (Claude Code)

**Onde o trabalho está.** Tudo está na `main` do GitHub e publicado em menteafiada.net. Desde 08/12/2026, a cópia principal (`C:Userssantos.ricardo_prfmenteafiada`) está na `main`, com o `.env.local` apontando para o banco de QA e desenvolvimento. As alterações antigas de `fix/visits-analytics` foram integradas pelos PRs #26 a #33; o restante ficou guardado em `menteafiada-backups/workspace-20261208.tgz`, na ref `refs/backup/claude-20261208` e na branch local `backup/visits-analytics-20261208`. A worktree `%TEMP%menteafiada-seguranca-perfis` é opcional.

**Entregue em produção nesta sessão**

| PR | Merge | Conteúdo |
|---|---|---|
| #18 | `6e218d7` | `profiles` só pelo servidor (`/api/profile`, `/api/admin/profiles`), estorno Pix (`refund_pix_charge`), cobrança pendente expirada liberada, trava local (Clerk de teste + Supabase de produção) |
| #19 | `2383f3e` | Papel do proprietário lido em `currentUser().publicMetadata` (`src/lib/requester.js`) |
| #20 | `0bba7c4` | Proprietário não rebaixa a si mesmo nem remove o último proprietário; `update-role` responde 404 `clerk_user_not_found`; legenda Atribuição × Plano vigente |
| #21 | `c1c2db1` | Meus Cursos em 4 idiomas; login cai em `/` |
| #22 | `70c4847` | Pix Institucional, painel do gestor (gestor + 5 licenças de Educador Pro) e aceite automático do convite no primeiro acesso |
| #23 | `3eab753` | Estúdio do criador em 4 idiomas; gravação de cursos por `/api/courses/studio` |
| #24 | `ae9b9f3` | Login e cadastro em 4 idiomas: `LocalizedClerkProvider` (cliente) aplica a tradução do Clerk conforme o idioma do site; painéis de `/sign-in` e `/sign-up` traduzidos |
| #25 | `5def12d` | Galeria de conquistas (`/dashboard/achievements`) em 4 idiomas; os 35 emblemas são traduzidos por id em `achievementsCopy.js` (`badgeTranslations`). Um emblema novo no banco precisa da tradução nesse arquivo |
| #26 | merge de `feat/arena-config-idiomas` | Arena (`/arena`, sem as sessões públicas da cópia local), sala por PIN, nuvem de palavras, página e modal de configurações em 4 idiomas (`settingsCopy.js`, `arenaRoomCopy.js`). PR B entregue no #30 |
| #27, #28 | merge de `fix/arena-entrada-premio` e `fix/arena-tick-publico` | Arena: motor em `src/lib/arenaEngine.js` avança a sala pelo relógio via `/api/arena/tick` (pública, chamada pelos jogadores; a Vercel só agenda 1 vez por dia). Entrada aberta até o horário exato (criação + 5 min), 60 s por pergunta, uma sala por rodada, salas vencidas encerradas. Temporada criada automaticamente a cada mês (`ensureArenaSeason`); `arena_monthly_rankings` somado no fim da batalha; meses anteriores consultáveis na Arena. Prêmio: 1º lugar ganha 1 mês de Aluno Pro + insígnia (texto em `arena_seasons` e nas traduções). Sala 570791, presa desde 23/11, foi encerrada |
| #29 | merge de `feat/arena-premio-automatico` | Prêmio automático: `awardArenaChampions` premia o 1º lugar de cada temporada encerrada com 1 mês de Aluno Pro (tabela `arena_rewards`, somado a prêmio vigente) e a insígnia `arena_champion`. Roda em `/api/cron/arena-battle` (diário, 13h55 de Brasília, e na abertura das salas). O plano vigente (`GET /api/payments/pix`) usa o prêmio só sem plano pago nem licença de escola. Migração `20261207120000_arena_rewards` aplicada em produção em 07/12/2026 (aprovada). Novembro/2026 será premiado à conta do fundador, por decisão do Ricardo |
| #30 | merge de `feat/quizzes-play-idiomas` | Banco de questões (`/dashboard/quizzes`), modal do gerador com IA, modal de importação e `/game/play` em 4 idiomas (`quizToolsCopy.js`, ~170 textos). Os valores enviados à API não mudaram. Com isso, as telas principais estão traduzidas |
| #31 | merge de `chore/course-translations-migration` | Migração `20261126130000_course_translations` aplicada em produção em 07/12/2026 (aprovada), com rollback. Chave pública: leitura 200, escrita em `courses` 401. `NEXT_PUBLIC_COURSE_TRANSLATIONS_ENABLED=1` ligada pelo Ricardo na Vercel |
| #32 | merge de `feat/arena-participacao-servidor` | Arena pelo servidor: `/api/game` (entrada idempotente, convidado com token, respostas validadas no banco com prazo de 60 s e pontos calculados pelo servidor), funções `join_arena_room`, `record_arena_answer` e `finish_arena_room`, `game_players.room_id`. Corrigiu a entrada na Arena, que falhava porque `session_id` aponta para `game_sessions`. Migração aplicada no QA e em produção em 08/12/2026, com rollback |
| #33 | merge de `feat/som-presenca` | Som unificado (`useSoundPreference`), presença nas salas (`useRoomPresence`), governança versionada (`CLAUDE.md`, `docs/governanca.md`, `PROMPT_CLAUDE.txt`, skill de passagem), `CONTEXTO_PROJETO.md` e `supabase/README.md` no Git. Descartado: o caminho paralelo de QA do Pix (`qaPix`) e as versões antigas do Pix |
| #35 | `fb44185` | Quizzes e questões só pelo servidor (`/api/quizzes`: criar, importar, clonar, publicar, apagar, editar questões; dono + limites do plano). Gerador com IA lê o plano vigente pelo servidor (`src/lib/serverPlan.js`). Migração `20261208150000_quizzes_server_only` aplicada em produção em 08/12/2026 (aprovada) |
| #36 | `01f345c` | Partidas ao vivo só pelo servidor (`/api/game/live`): apresentador dono da sala controla, troca de quiz e remove jogadores (remover não funcionava); jogador convidado recebe credencial HMAC; correção e pontos no servidor (`src/lib/liveGrading.js`), uma vez por questão; painel do proprietário encerra/exclui/limpa salas. Migração `20261209120000_live_games_server_only` (RLS em `player_answers`, revoga `submit_player_answer` e `purge_legacy_sessions` do público) aplicada em produção em 08/12/2026 (aprovada) |
| #37 | `d5efc06` | Progresso nos cursos (`/api/courses/progress`, regra Pro em `src/lib/courseAccess.js`, catálogo demonstrativo em `src/lib/demoCourses.js`), conquistas avaliadas no servidor (`/api/badges`), retenção de salas pelo servidor, plano Pix pago vale com vendas pausadas, rotas sem reserva de chave pública. Migração `20261210120000_progress_server_only` criou `lesson_completions.course_id` (concluir aula falhava) e foi aplicada em produção em 08/12/2026 (aprovada) |
| #38 | `7fa67d4` | Migração `20261211120000_close_remaining_writes`: fecha a gravação pública nas últimas tabelas (`arena_monthly_rankings` podia ser alterado por qualquer um, `arena_user_rankings`, `arena_messages`, `game_rooms`, `knowledge_bank` e mais 8 sem política). Aplicada no QA e em produção em 08/12/2026 (aprovada); varredura de produção: 0 tabelas graváveis |
| #39 | `c458359` | Cancelar o Pix pendente para trocar de plano: `DELETE /api/payments/pix` cancela a ordem no Mercado Pago (`cancelPixOrder`, `POST /v1/orders/{id}/cancel`) e libera `pix_charges.pending`; se a ordem já foi paga, confirma o plano e informa qual. Botão "Cancelar este Pix e escolher outro plano" em `/planos`. QA local com Pix simulado, Supabase de QA e conta sintética do Clerk de teste (criada e excluída): 10 passos aprovados |
| #40 | `a17aa40` | Partida ao vivo, tela do professor: a lista de alunos e o pódio ficavam vazios porque a consulta ordenava por `game_players.created_at`, coluna inexistente (é `joined_at`); a lista agora carrega ao criar a sala, a cada evento e ao finalizar; limite do plano lido por ref (evita expulsar alunos se o plano Pix carregar depois). Chat da partida assinava e enviava em canais diferentes. Relatório pedagógico refeito: indicadores, destaques coerentes com enunciado completo, desempenho por questão, sugestão para a próxima aula, impressão legível em tema escuro. QA no Supabase de QA com professor sintético e 2 convidados |
| #41 | `4b1a456` | Arena lista as salas ao vivo marcadas "Listar na Arena Pública" (`game_sessions.is_public`, aguardando ou em andamento, últimas 12 h, com quiz e nº de alunos); a opção existia mas nada listava. Tela do aluno esconde as alternativas até o professor dar Play, como na tela do professor; a liberação vem do servidor (RODANDO ou `time_left` menor que o tempo da questão), e o professor grava o tempo restante ao pausar (o cronômetro do aluno voltava ao tempo cheio na pausa). Relatório guarda todas as nuvens de palavras e termômetros da partida (cartão e CSV por rodada). QA no Supabase de QA aprovado |

**Migrações aplicadas em produção** (`icstsnwdxvkcftiqhhai`, reversões em `supabase/rollback/`): `profiles_server_only`, `pix_refunds`, `institutional_pix`, `institutional_seat_invitations`, `institutional_manager_org`, as da tabela acima e `institutional_owner_grant` (07/12/2026, PR #42). Detalhes em [supabase/README.md](supabase/README.md).

**Dados corrigidos em produção.** Os perfis id 1 (Ricardo) e 148 (fundador) apontavam para IDs do Clerk de teste e foram revinculados aos IDs de produção, junto com a atividade do fundador. A cópia prévia está em `menteafiada-backups/relink-20261206.json`, fora do Git. O fundador é `owner`; ProjetoMenteAfiada é Explorador com Educador Pro pago por Pix até 04/12/2027.

**Configuração da Vercel (Production).** `MERCADO_PAGO_PIX_ENABLED=1` e `INSTITUTIONAL_PIX_ENABLED=1`. A `CLERK_SECRET_KEY` é sensível e não pode ser lida pela API.

**Regras de negócio confirmadas pelo usuário**
- *Perfil / Atribuição* é o papel permanente (padrão: Explorador). O *Plano vigente* vem do Pix (`pix_charges.access_until`) e, ao expirar, a conta volta ao papel atribuído. Não altere o papel ao vender um plano.
- Institucional: gestor + 5 membros. O gestor tem Educador Pro pelo próprio plano, sem ocupar vaga. Os membros recebem Educador Pro enquanto o plano da escola estiver pago. O convite é ativado automaticamente quando a pessoa entra com o e-mail convidado, já confirmado.

Ao criar tabela nova, siga o padrão: RLS ligada, só `select` para `anon`/`authenticated` quando a tela precisar ler, gravação apenas por rota com `getServiceDatabase()`. Para conferir, rode a varredura de privilégios (consulta em `has_table_privilege` para `anon`/`authenticated`).

**Próximas prioridades (em ordem)**
1. ~~Tradução do conteúdo dos cursos~~ — concluída em 07/12/2026 (PR #31).
2. **Pix: troca de plano.** Cancelar o Pix pendente — concluído no PR #39. Falta trocar quem já tem plano pago ativo (hoje recebe `active_other_plan`): sugestão de upgrade para o Institucional mantendo o plano anterior em paralelo.
3. ~~Aplicação dos planos no servidor~~ — concluída em 08/12/2026 (PRs #35 a #38).
4. **Restante da cópia local**, por partes: sons (`useSoundPreference`), presença nas salas (`useRoomPresence`), QA do Pix (`qaPix`, `api/qa/payments`, testes E2E) e ajustes em componentes de jogo.
5. ~~Banco de desenvolvimento~~ — resolvido em 07/12/2026: o Pix QA (`gnbrajhnsvfyeswotbxp`) virou o banco único de QA e desenvolvimento. A estrutura da produção foi acrescentada a ele (33 tabelas, restrições, funções, políticas, permissões e Realtime conferidos, sem copiar dados) e recebeu dados sintéticos (insígnias, planos, temporada 2026-12 e um quiz oficial de QA). O `.env.local` aponta para o QA (cópia anterior em `menteafiada-backups/env.local-20261207.bak`); o Clerk de teste continua. Para ressincronizar após novas migrações de produção, aplique a mesma migração no QA.
6. **Limpeza opcional.** Visitas e logs com IDs do Clerk de teste continuam em produção. O painel de visitas agrupa por e-mail.

**Como validar sem risco**
- QA do Pix: Supabase `gnbrajhnsvfyeswotbxp` e Clerk de teste. No Clerk de desenvolvimento, e-mails com `+clerk_test` aceitam o código `424242`; a conta `gestor1+clerk_test@example.com` já tem Institucional ativo. O Preview fixo é `menteafiada-git-qa-pix-institucional-mente-afiada.vercel.app`, liberado para `qa/pix-ciclos-preview`, `qa/pix-institucional` e `feat/institucional-gestor` (`isPixSimulationEnabled`).
- Build na worktree: `node %TEMP%/claude_s/build.mjs <.env.local> --webpack`. A junção de `node_modules` exige webpack.
- Testes: `node --experimental-vm-modules --test tests/unit/` (51 testes). O lint tem 1 erro antigo em `dashboard/owner/page.js` (`react-hooks/immutability`).
- GitHub sem `gh`: a API é chamada com a credencial do Git; no Git Bash, use `MSYS_NO_PATHCONV=1`.

O registro detalhado de cada etapa está no fim deste arquivo, nas seções datadas de 06/12/2026.

### Passagem anterior — segurança de perfis, estorno Pix e trava local

**Atualização de 05/12/2026 · Claude Code.** Com autorização do usuário para push, PR, merge, deploy, migrações, troca do `.env.local` e remoção dos perfis de teste:

- **Publicado.** O [PR #18](https://github.com/ricardorasprf-cyber/Menteafiada/pull/18) foi mesclado em `6e218d7`. A Vercel marcou o deploy desse commit como concluído ([implantação](https://vercel.com/mente-afiada/menteafiada/ASLyCsuqF5MncD5qD97Z65P99uMW)), e o Preview do PR também passou. O PR foi criado pela API do GitHub com a credencial do Git, porque o `gh` não está instalado. Ele nasceu como rascunho com título provisório e foi corrigido em seguida.
- **Pré-checagem da migração (leitura).** Nenhuma view, função, trigger ou publicação Realtime de produção depende de `profiles`. O código publicado usa `SUPABASE_SERVICE_ROLE_KEY`, a mesma variável do Pix de produção, que funciona.
- **Migrações aplicadas em produção em 06/12/2026.** O usuário liberou a ação com uma regra local em `.claude/settings.local.json` (ignorada pelo Git via `.git/info/exclude`), restrita a `supabase db query --remote=icstsnwdxvkcftiqhhai --yes --file supabase/migrations/*`.
  - `20261206120000_profiles_server_only.sql`: só `service_role` tem privilégios em `profiles`, e resta uma única política (`Service role bypass RLS`). A leitura pela chave pública via REST recebe 401/42501. A chave de serviço lê os 3 perfis com preferências. Os 3 perfis foram preservados e `subscription_plans` continua público (200).
  - `20261206130000_pix_refunds.sql`: `refund_pix_charge` existe, fechada para `anon` e `authenticated` e liberada para `service_role`. O extrato segue com 1 lançamento `approved` (o Pix real de R$ 178,80) e 0 `refunded`.
  - Não verificado: as telas no navegador com login real. Se algo falhar, use as reversões em `supabase/rollback/`.
- **Conferência do usuário em produção (06/12/2026).** A lista do painel (`GET /api/admin/profiles` 200) e a troca de papel no banco (`PATCH` 200) funcionaram. A sincronização com o Clerk (`/api/admin/update-role`) respondeu 403. É um defeito anterior: a rota lia o papel em `sessionClaims`, que não traz `publicMetadata` sem configuração no Clerk. O mesmo defeito afetava `arena-winners`, `toggle-official` e a exclusão de perfil.
  - **Corrigido.** O [PR #19](https://github.com/ricardorasprf-cyber/Menteafiada/pull/19) (`291cbad`, merge `2383f3e`) adiciona `src/lib/requester.js` (papel via `currentUser()`). Testes: 21 de 21. Lint: sem erro novo. Build: sucesso. A Vercel concluiu o deploy de produção.
  - **Papéis alterados no teste, ainda sem decisão do usuário.** No Supabase, o perfil 312 (comprador Pix) passou de `participant` para `student_pro`, e o perfil 1 passou de `manager` para `creator_pro`. O Clerk não acompanhou. Repetir a troca no painel agora sincroniza os dois lados.
- **Perfis de origem de teste mantidos.** Os 2 usuários do Clerk de teste têm 6 `game_sessions`, 1 quiz, 11 `user_badges`, rankings da Arena, 2 matrículas e 268 visitas em produção. Remover só os perfis deixaria órfãos, por isso nada foi apagado. Se a limpeza for desejada, ela deve ser planejada tabela a tabela.
- **`.env.local` não alterado.** Não há banco de desenvolvimento disponível: Docker ausente, Pix QA com esquema mínimo e duas instâncias ativas no plano Free. A cópia principal (`fix/visits-analytics`) ainda não contém a trava, então `npm run dev` continua funcionando, com o risco conhecido. A trava passa a valer quando a cópia local receber a `main`. A decisão pendente é instalar o Docker, pausar o Pix QA para criar um projeto de desenvolvimento ou usar um plano pago.

**05/12/2026 · Claude Code.** O usuário autorizou executar as melhorias de prioridade alta e média, preservando o funcionamento, com testes após cada mudança, salvaguarda prévia e documentação nos arquivos de suporte.

- **Salvaguarda.** As alterações locais da cópia principal foram preservadas sem commit:
  - referência Git `refs/backup/claude-20261205` (`git stash create`, arquivos rastreados);
  - arquivo `C:\Users\santos.ricardo_prf\menteafiada-backups\workspace-20261205.tgz`, com os 76 arquivos alterados e não rastreados.

  A cópia principal segue em `fix/visits-analytics` (`a96e303`). Nela, só este arquivo e `supabase/README.md` foram editados.
- **Trabalho.** Worktree `%TEMP%\menteafiada-seguranca-perfis`, branch local `fix/seguranca-perfis-pix`, base `origin/main` `de2d9d3`, árvore limpa. `node_modules` é uma junção para a cópia principal. Commits, ainda **sem push, PR, deploy ou migração aplicada**:
  - `7e4c129`: `profiles` só pelo servidor. Novas rotas `/api/profile` e `/api/admin/profiles`, telas migradas, sem queda para a chave pública. Migração `20261206120000_profiles_server_only.sql` e reversão.
  - `ca76f1b`: estorno total e contestação via RPC `refund_pix_charge`, alerta de resultados anômalos no webhook e desbloqueio de cobrança pendente expirada de outro plano. Migração `20261206130000_pix_refunds.sql` e reversão.
  - `bcbc7ae`: `next.config.mjs` bloqueia Clerk de teste com Supabase de produção fora da Vercel. A liberação é `ALLOW_LOCAL_PRODUCTION_DATABASE=1`. **O `.env.local` atual será bloqueado quando esse código chegar à cópia principal.**
  - `20d60c9`: roteiro em `docs/seguranca-perfis-pix.md` e nota no README.
- **Validação.**
  - Testes unitários: 19 de 19.
  - Lint geral: 36 erros e 12 avisos, contra 36 e 13 na `main`.
  - `next build --webpack`: sucesso.
  - PostgreSQL descartável (`embedded-postgres`): migração e reversão de perfis, e 12 cenários de estorno.
  - Trava local: cinco cenários.
  - Não testado: navegador autenticado, Preview e estorno real.
- **Próxima ação com aprovação.**
  1. Push e PR da branch. Merge e deploy.
  2. Conferir as telas de perfil em produção.
  3. Aplicar a migração de perfis em produção. Depois, a de estorno.
  4. Trocar o `.env.local` para um banco de desenvolvimento (criar projeto Supabase ou instalar Docker).
  5. Decidir sobre os dois perfis de origem de teste em produção.
- **Não executado nesta etapa.**
  - Aplicação de planos no servidor e migração das gravações de quizzes, partidas e cursos para o servidor. É um bloco grande, e outras tabelas ainda não foram auditadas.
  - Correções do Institucional em `qa/pix-institucional`. A migração já aplicada no QA exige uma nova migração.
  - Rebase do Institucional sobre `main`.

### Passagem anterior — revisão inicial do Claude e auditoria de cadastros

**05/12/2026 · Claude Code.** Revisão em leitura na cópia principal (`fix/visits-analytics`, HEAD `a96e303`, índice vazio). Essa branch não contém `origin/main` (`de2d9d3`), então os arquivos Pix locais são versões antigas. Revise e entregue a partir de `main` ou da worktree correspondente. Nenhum código, cadastro, credencial ou configuração foi alterado. O único arquivo editado foi este registro, com autorização do usuário. O usuário pediu que o funcionamento do projeto fosse preservado em todas as mudanças.

- **Auditoria de produção em leitura.** As consultas foram feitas pelo CLI do Supabase com `--read-only` no projeto vinculado `icstsn…`, que é a produção.
  - **R2 confirmado.** `profiles` tem políticas `USING true`/`WITH CHECK true` para `anon` e `authenticated` (`Permissao total profiles`, `Permitir atualizacao de perfil`, `Permitir criacao de perfil`). Os dois papéis têm SELECT, INSERT, UPDATE e DELETE efetivos. Com a chave pública do navegador, qualquer pessoa pode ler e-mails, alterar `role` e `org_id` e apagar perfis.
  - **R1 confirmado.** O site publicado usa Clerk `pk_live`. Dos 3 perfis de produção, `owner` e `manager` (criados em 20 e 23/10) pertencem a usuários do **Clerk de teste**. Logo, foram gravados pelo ambiente local (`.env.local` = Clerk de teste com Supabase de produção). O terceiro perfil (`participant`, 04/12) não é do Clerk de teste.
- **Dependências para corrigir o R2 sem quebrar o site.** O cliente `src/lib/supabase.js` usa só a chave `anon`, sem JWT do Clerk, então a RLS não distingue usuários. Antes da migração, é preciso mover para o servidor:
  - a data de nascimento em `completar-perfil/ClientProfileContent.js`;
  - a leitura de `role` em `UserMenu.js`;
  - a leitura e a gravação de preferências em `dashboard/configuracoes/page.js`;
  - a listagem e a troca de papel em `dashboard/owner/page.js`.

  Depois do deploy, aplicar a migração que remove as políticas abertas e revoga `anon`/`authenticated` em `profiles`. Outras tabelas não foram auditadas.
- **Outras conclusões da revisão.**
  - A branch `qa/pix-institucional` (`d675316`) não pode entrar na `main` como está. Ela aborta builds fora do Preview em `next.config.mjs`, remove o cron da Arena em `vercel.json` e desfaz a sincronização de perfil do PR #13 em `settlePixOrder`.
  - Pontos frágeis do Institucional:
    - a revogação não limpa `profiles.org_id`;
    - revogar uma vaga inexistente retorna `revoked`;
    - o aceite insere um perfil mínimo, a validar contra `profiles.id` em produção;
    - há uma única organização por gestor.
  - O Pix de produção não trata estorno, deixa uma cobrança pendente de outro plano ou ciclo bloquear a compra, responde 200 sem alerta para `amount_mismatch` e aplica o plano no navegador (`usePixPlan`), exceto em `generate-quiz`.
- **Sem acesso ou sem teste.** Lint e testes não foram executados. Não houve `git fetch`, a Vercel não foi consultada e o destino do webhook do Clerk de teste não foi visto. Docker não está instalado e o CLI do Supabase está disponível via `npx`.
- **Próxima ação com aprovação específica (AGENTS.md).**
  1. Bloco R2: rotas de servidor para os cinco acessos acima, testes, PR e deploy. Só depois, a migração de permissões em produção.
  2. Isolar o `.env.local`. Sem Docker, e com o Pix QA tendo esquema mínimo, a decisão é criar um projeto Supabase de desenvolvimento ou instalar o Docker.
  3. Decidir se os dois perfis de origem de teste devem ser removidos de produção. É uma operação destrutiva: conferir antes as referências por `clerk_id`.

### Passagem anterior (Codex) — Pix Institucional, Painel do Gestor e isolamento de cadastros

**05/12/2026 · Codex.** A prioridade é finalizar o Pix e separar completamente os cadastros de desenvolvimento e produção. A cópia principal está em `fix/visits-analytics`, HEAD `a96e303`, com alterações locais de vários escopos. `origin/main` aponta para `de2d9d3` (PR #17) na última conferência. O trabalho Institucional está em `%TEMP%\menteafiada-institucional-qa`, branch publicada `qa/pix-institucional`, HEAD `d675316`, com árvore limpa. Confira o Git antes de retomar.

#### Entregas e validações

- **Produção.** O Pix atende Aluno Pro e Educador Pro nos ciclos mensal e anual. Os quatro cenários foram validados por simulação. Em produção, o Pix real existente de **R$ 178,80** apareceu uma vez no extrato do proprietário e no histórico do comprador. Educador Pro anual ativo até **04/12/2027**. Taxa e líquido apareceram vazios. O Institucional permanece em QA e o cartão ainda está indisponível.
- **Pix Institucional em QA.** O catálogo usa `institutional` e a cobrança piloto registra `manager`. O checkout faz esse mapeamento. A migração `20261204210000_institutional_pix.sql` foi aplicada em `menteafiada-pix-qa`, junto da estrutura mínima de perfis e organizações exclusiva daquele ambiente. O fluxo pressupõe uma organização previamente cadastrada e vinculada ao gestor. Foram confirmadas duas cobranças simuladas de R$ 79,90 e R$ 718,80, com reprocessamento sem duplicação. A captura do Preview confirmou o plano ativo, a vigência até **05/01/2028** após os dois ciclos e o histórico.
- **Painel do Gestor.** O commit `45650c4` corrigiu o selo do menu para o plano efetivo. O commit `d675316` entregou vigência, cinco vagas, convite por e-mail, aceite pelo titular do e-mail principal verificado, cancelamento e revogação. O gestor compartilha o link do painel manualmente. A migração `20261205220000_institutional_seat_invitations.sql` foi aplicada pelo CLI somente em `menteafiada-pix-qa`. As duas funções foram confirmadas em leitura. No Edge local, usando o mesmo banco de QA, passaram reserva, aceite, acesso de Educador Pro e perda do acesso após revogação. O PostgreSQL descartável também cobriu limite, isolamento, convite para e-mail diferente e bloqueio após vencimento.
- **Preview.** A Vercel marcou `d675316` como Ready. As cinco variáveis do Clerk e Supabase de QA têm escopo exclusivo da branch Preview. O build exige o projeto de QA e chaves de teste do Clerk. O [Painel do Gestor em QA](https://menteafiada-git-qa-pix-institucional-mente-afiada.vercel.app/dashboard/manager) exige sessão autenticada. A validação completa dos convites no Edge foi local, com o banco remoto de QA. O fluxo equivalente no Preview remoto ainda precisa de verificação autenticada.
- **Resultados de engenharia.** O lint dos arquivos modificados para o Painel do Gestor passou. O lint geral da base QA reportou 36 erros e 13 avisos. Um teste unitário de confirmação Pix também falha na base anterior do Preview porque ainda espera gravação em perfis. Compare com `main` antes de mudar o contrato do teste.

#### Pendências e ordem de retomada

1. **Isolar cadastros.** `.env.local` na cópia principal ainda combina Clerk de teste com Supabase de produção. `.env.e2e.local` usa Clerk de teste e Supabase de QA do Pix. Evite alterações de cadastro em `localhost:3000` até trocar o banco. A conta possui dois projetos hospedados ativos, produção e Pix QA. A decisão pendente é usar Supabase local via Docker ou compartilhar temporariamente o QA do Pix com o desenvolvimento. A verificação não confirmou se alguém já alterou um cadastro de produção por esse caminho. Após a troca, conferir também a origem e o destino de webhooks de perfil e validar um cadastro sintético de ponta a ponta.
2. **Concluir a homologação do Pix Institucional.** Testar a compra pela tela no Preview com um gestor sintético sem assinatura, validar o vencimento no fluxo completo e conferir o extrato do proprietário. Planejar o provisionamento de escolas e a transição para produção a partir de `main`. A branch QA contém proteções e comportamento exclusivos do Preview. Rever permissões, compatibilidade do esquema de produção, sincronização do perfil, recuperação e sequência de deploy antes de propor o lançamento. Usar Pix simulado e dados sintéticos.
3. **Conciliar o Pix existente.** Investigar taxa e valor líquido com o registro real de R$ 178,80 já aprovado e a fonte oficial de liquidação. Manter campos ausentes até obter evidência. Nenhum pagamento adicional foi realizado nesta etapa.
4. **Retomar salas e Arena depois do Pix.** A worktree `%TEMP%\menteafiada-salas-preview` contém o lote local em `release/salas-ao-vivo-preview`, base `de2d9d3`, com lista do professor, presença no QR Code e salas públicas de professores. Os 12 testes isolados no Edge passaram. Falta homologar entrada tardia, saída, reconexão e salas públicas e privadas em QA dedicado. As duas contas sintéticas de sala já existem no Clerk de teste. O [esquema mínimo](tests/sql/qa-live-room-schema.sql) passou em PostgreSQL descartável. O projeto de banco para salas, a suíte integrada e o Preview seguem pendentes. Nuvem de palavras, cursos e demais mudanças da cópia principal serão revisados em lotes próprios.

O usuário autorizou a separação da configuração local e a aplicação da migração de convites exclusivamente em `menteafiada-pix-qa`. Para ações futuras, siga [AGENTS.md](AGENTS.md), em especial nas mudanças de credenciais, permissões, migrações, produção e pagamentos reais.

### Passagem anterior — salas ao vivo, Arena e nuvem de palavras

O Codex trabalhou na worktree principal, branch `fix/visits-analytics`, HEAD `a96e303`, um commit à frente da referência remota local e com índice vazio na conferência. Há alterações locais de vários escopos. Na época, a retomada previa abrir a mesma worktree no Antigravity. O hook de presença, `.agents/` e `docs/` ainda não estão rastreados e dependem deste workspace para a retomada. Confira o Git antes de editar.

- **Lista do professor.** A consulta de `game_players` passou a ordenar por `joined_at`. A ordenação anterior por `created_at` era incompatível com o inventário do Supabase e explica o HTTP 400 observado. O painel consulta ao abrir a sessão, ao receber eventos e a cada 15 segundos. [Painel do Professor](src/app/game/host/page.js)
- **Salas públicas.** A Arena lista sessões de professores marcadas como públicas no estado `AGUARDANDO`, com entrada por `/game/play?pin=...`. As rodadas oficiais continuam no fluxo próprio de `game_rooms`, com agendamento e ranking. [Arena](src/app/arena/page.js)
- **Nuvem de palavras.** A palavra mais frequente fica no centro, com maior diferença de tamanho em relação às demais. As contagens individuais ficam na tabela das três primeiras, e os totais e o relatório do professor permanecem disponíveis. [Componente](src/app/components/LiveWordCloud.js) · [Traduções da tabela](src/locales/hostCopy.js)
- **Presença no QR Code.** O navegador envia um sinal pelo Supabase Realtime a cada 15 segundos enquanto está na sala. O painel cruza os IDs recebidos com os jogadores cadastrados, consolida abas do mesmo jogador e remove da lista quem fica 45 segundos sem sinal. A lista é rolável e a presença é um indicador da interface. Respostas e pontuação continuam vinculadas ao cadastro da partida. Após o erro observado ao abrir o painel sem sala, o hook passou a tratar explicitamente a falta de sessão e de estado inicial. [Hook](src/lib/useRoomPresence.js) · [Tela do aluno](src/app/game/play/page.js)
- **Evidências locais.** A lista do professor e o filtro das salas públicas passaram com dados simulados, assim como a presença com 10 alunos, abas duplicadas, expiração e reconexão. No Edge, a nuvem passou em 390 px e 1280 px com frequências distintas e palavra longa. O lint geral passou após a integração da presença e o lint do hook passou após a correção da abertura sem sessão. A correção do hook passou em seis cenários simulados de estado inicial e troca de sala.
- **Próxima ação com aprovação.** Homologar com duas sessões sintéticas independentes em QA com Clerk e Supabase dedicados. Abrir o painel sem sala, criar uma sessão, iniciar a partida, entrar depois do início, conferir QR Code, saída e reconexão e validar a Arena com uma sala pública e uma privada. A configuração `.env.e2e.local` estava ausente na última conferência da suíte integrada e precisa ser verificada. As alterações desta passagem seguem locais, sem commit, publicação ou migração. A migração da Arena oficial descrita abaixo é uma frente separada.

### Passagem anterior — lint, cursos e Pix

**Retomada de 27/11/2026 — Codex, lint, cursos e Pix.** O workspace segue em `fix/visits-analytics` no commit `a96e303`, com alterações locais rastreadas e não rastreadas de vários escopos. Confira `git status --short --branch`, `git diff`, `git diff --cached` e `git worktree list` antes de editar. A `origin/main` local pode estar desatualizada. As entregas Pix publicadas estão nos PRs abaixo. Preserve os ajustes locais de Arena, visitações, governança e pagamentos ao separar as mudanças de cursos.

- **Lint local em 27/11.** `npm run lint` passou com **0 erros e 0 avisos**, após as correções dos 34 erros e 13 avisos anteriores. Passaram 20 testes unitários, 12 testes isolados no Edge e `git diff --check`. A suíte integrada aguarda `.env.e2e.local` com Clerk e Supabase dedicados. As correções seguem locais, sem commit ou publicação. Para preparar uma entrega, proponha primeiro o recorte dos arquivos e obtenha aprovação para isolá-los.
- **Interface de cursos em quatro idiomas.** `/dashboard/courses`, `/dashboard/courses/[courseId]` e `/dashboard/creator` usam o seletor existente para português, inglês, espanhol e francês. As interfaces usam [coursesCopy.js](src/locales/coursesCopy.js) e [creatorCopy.js](src/locales/creatorCopy.js), integrados em [interfaceCopy.js](src/locales/interfaceCopy.js). Os formulários mantêm os valores gravados de categoria e formato. A interface de Meus Cursos e a navegação até a sala de aula foram verificadas no Edge em uma simulação com dados sintéticos.
- **Traduções do conteúdo.** No [Estúdio do Criador](src/app/dashboard/creator/CourseTranslationEditor.js), o autor fornece traduções manuais de título e descrição do curso e de título e resumo da aula. Salvar um rascunho preserva a versão pública anterior. O seletor apresenta a versão publicada quando disponível e usa o texto original nos demais casos. Vídeos e PDFs mantêm os arquivos originais. A [rota do Estúdio](src/app/api/courses/studio/route.js) verifica autoria no servidor. A [migração local](supabase/migrations/20261126130000_course_translations.sql) protege as gravações de cursos e aulas e restringe a leitura pública às traduções publicadas de cursos publicados. A autoria, a privacidade dos rascunhos e a leitura pública foram verificadas em PostgreSQL descartável e em testes simulados da rota.
- **Próximo passo dos cursos.** Propor e obter aprovação para isolar os arquivos de cursos em uma branch a partir da versão publicada. Em QA, conferir os privilégios efetivos, a criação e a exclusão de cursos e aulas via servidor e o fluxo de tradução do rascunho à leitura pelo aluno. Coordenar deploy e migração para que o Estúdio publicado já use as rotas de servidor antes de revogar as gravações diretas. Commit, push, PR, merge, migração e deploy requerem as aprovações correspondentes. As mudanças de cursos permanecem locais.
- **Validação do Estúdio em 27/11.** O Edge, com serviços simulados, confirmou a troca entre os quatro idiomas no cabeçalho, no formulário e na seção de traduções. O texto digitado e o valor interno de categoria foram preservados durante a troca. O fluxo completo com Clerk e Supabase dedicados ainda aguarda QA.
- **Pix em produção.** O [PR #6](https://github.com/ricardorasprf-cyber/Menteafiada/pull/6) entrou em `3e0f513`. As duas migrações de produção foram aplicadas separadamente. O painel leu o extrato e salvou preços após a restrição de privilégios. O webhook de produção foi cadastrado para eventos **Order**, e o redeploy com a configuração ativou o receptor. O [PR #7](https://github.com/ricardorasprf-cyber/Menteafiada/pull/7) entrou em `d4badd4` e [foi publicado](https://vercel.com/mente-afiada/menteafiada/4Umxn3QvaeRSiELGFa2F7FgN6dfp), com tratamento de respostas `402` com ordem Pix terminal.
- **Resultado do teste real e bloqueio no provedor.** As três ordens de R$ 1,00 foram vinculadas e encerradas no Supabase. Nenhuma gerou lançamento ou ativação. O preço foi conferido em R$ 178,80 por ano, com o campo de total específico vazio. O suporte do Mercado Pago confirmou a abertura do chamado **Pix em produção com 402 failed e processing_error ao criar order**, sem protocolo informado na conversa. O `x-request-id` informado ao suporte foi `07a732c2-d435-479f-aea2-3ee1f3e80c1f`. Aguarde a análise da falha antes de repetir o teste real.
- **Webhook em diagnóstico.** As três notificações reais retornaram `401` e o simulador de produção obteve sucesso usando a primeira ordem falha. O corpo da simulação era ilustrativo. A alteração local em [route.js](src/app/api/webhooks/mercado-pago/route.js) e [mercado-pago-webhook.test.mjs](tests/unit/mercado-pago-webhook.test.mjs) distingue cabeçalho ausente, formato inválido e assinatura divergente sem gravar valores da requisição. A validação de assinatura continua exigida. A separação em branch, a publicação do diagnóstico e a coleta de evidência do webhook real aguardam aprovação.

**Encerramento de 25/11/2026 — Codex, homologação Pix.** Retome pelo bloco [Pagamento via Pix](#pagamento-via-pix). O workspace está em `fix/visits-analytics` (`a96e303`, um commit à frente da referência remota, índice vazio na conferência). A referência local de `origin/main` está em `d50c301`. Há alterações locais e arquivos não rastreados de pagamentos, visitações, Arena, traduções e governança. Preserve todos. O commit misto da branch principal de trabalho inclui metadados locais do vínculo Supabase. Prepare qualquer entrega Pix em separado, com revisão arquivo a arquivo.

- **Prévia publicada.** A worktree temporária registrada por `git worktree list` mantém `qa/mercado-pago-webhook` em `6e38096`. Nessa versão, o simulador do Mercado Pago confirmou a entrega do webhook. O painel de teste também exibiu a ordem Pix de R$ 50,00 como **Processado / Creditado**. Ainda falta registrar a resposta da consulta autenticada à Orders API para a ordem vinculada ao teste completo.
- **Banco Pix QA provisionado.** O projeto [menteafiada-pix-qa](https://supabase.com/dashboard/project/gnbrajhnsvfyeswotbxp) foi criado na organização Free conforme autorização e recebeu a tabela mínima de extrato e a migração Pix. A conferência encontrou zero cobranças, zero lançamentos, RLS ativa, leitura direta bloqueada para papéis de navegador e RPC restrita ao servidor. Essa base cobre o Pix, enquanto o QA integrado da Arena depende do próprio esquema. A migração Pix foi aplicada exclusivamente no projeto dedicado.
- **Código da confirmação ainda local.** Os arquivos da liquidação, da consulta de pagamentos e dos testes estão no workspace principal, parte deles sem rastreamento. Os 15 testes unitários e as asserções de concorrência no PostgreSQL descartável passaram. O lint geral registrou 34 erros e 13 avisos. A prévia publicada ainda contém apenas o receptor de QA, e o fluxo completo de ativação e extrato segue pendente.
- **Primeiro passo amanhã.** Confirmar a criação do app **MenteAfiada Pix QA** no Clerk, em **Development**, com conta sintética para o cliente e conta administrativa sintética para verificar o extrato. O app dedicado ainda não foi criado nesta sessão. Depois, propor a configuração da prévia e obter autorização para preparar o commit, enviar a branch, publicar a prévia e gravar o vínculo da ordem de teste, conforme a ação correspondente.

**Passagem de 25/11/2026 — Codex, visitações e presença.** O workspace permanece em `fix/visits-analytics`, com HEAD `a96e303` e alterações locais de vários escopos. O [PR #5](https://github.com/ricardorasprf-cyber/Menteafiada/pull/5) foi preparado em worktree separada com seis arquivos, mesclado na `main` em `d50c301` e [publicado em produção](https://vercel.com/mente-afiada/menteafiada/7MUpYSZArPYLNJUtnBZ3qqTuMFgi). Alguns arquivos dessa entrega ainda aparecem como alterações locais porque a branch do workspace tem outra base.

- **Visitações validadas em produção.** A captura do usuário confirmou três grupos por e-mail, com 193, 28 e 19 visitas, somando 240 acessos autenticados, e o ponto verde ao lado da conta ativa. A API agrega na leitura, preserva os IDs de origem e agrupa registros sem e-mail por ID. A presença usa sinais separados dos contadores de visita e expira após dois minutos sem sinal. A captura confirma a exibição do ponto e dos totais. O desaparecimento do ponto foi coberto na validação simulada do limite de tempo.
- **Migração de presença aplicada.** O SQL foi validado em PostgreSQL descartável e aplicado ao Supabase de produção em 25/11/2026 antes do deploy. A conferência em leitura confirmou tabela, índice, RLS e acesso direto restrito ao servidor entre os papéis verificados. A prévia da Vercel passou e o check de ESLint falhou, com 34 erros e 13 avisos na execução local. [Histórico do Supabase](supabase/README.md#registro)

**Passagem de 25/11/2026 — Codex, governança documental.** Bloco aprovado de cinco arquivos concluído no workspace da branch `fix/visits-analytics`, em `a96e303`. O bloco incluía `AGENTS.md`, `CONTEXTO_PROJETO.md`, `README.md`, `PROMPT_ANTIGRAVITY.txt` e `docs/governanca.md`. As quatro alterações locais prévias em `ArenaChat.js`, `LiveWordCloud.js`, `QuickPulseOverlay.js` e `hostCopy.js` seguem fora do bloco documental. A referência local `origin/main` estava em `57886c2` na conferência. A evidência anterior de produção do PR #3 está abaixo. O resultado do piloto de passagem está registrado na validação.

- **Produção confirmada nesta sessão.** A `main` recebeu o [PR #1](https://github.com/ricardorasprf-cyber/Menteafiada/pull/1) em `03317de`, com trabalho de quizzes, planos, proteção do motor da Arena e preparação de QA. O [PR #2](https://github.com/ricardorasprf-cyber/Menteafiada/pull/2) foi publicado no commit de merge `57886c2`. O usuário confirmou que a correção restaurou o contador de visitas em produção. O ESLint geral dos PRs falhou. Os merges foram autorizados e o GitHub os permitiu.
- **Traduções publicadas.** O [PR #3](https://github.com/ricardorasprf-cyber/Menteafiada/pull/3) foi mesclado na `main` em `6a7c9b2`. A Vercel confirmou o [deploy de produção](https://vercel.com/mente-afiada/menteafiada/GJj9tgWLfQ6CGuJSGPrxgwrpxrMb). O PR contém página inicial, cabeçalho, Planos, painel do proprietário, Painel do Professor e componentes compartilhados. Os testes no Edge com serviços simulados confirmaram os quatro idiomas, a moeda BRL, o ciclo mensal selecionado e a preservação do PIN. O check geral de ESLint falhou, e a comparação com a versão anterior registrou zero novos erros nos arquivos da entrega.
- **Workspace no momento do registro.** Branch `fix/visits-analytics`, com `HEAD` local em `a96e303` e ajustes locais adicionais. Esse commit reúne trabalho de Arena, traduções, inventários, migração e testes, além de metadados locais do vínculo Supabase. O PR #3 foi preparado à parte, com seleção de 19 arquivos, e não incluiu esse commit misto. O ZIP em `28fbfdc` é um ponto de recuperação anterior.
- **Idioma concluído localmente.** Português, inglês, espanhol e francês no seletor. A preferência salva prevalece sobre o idioma do navegador, e o padrão é português quando nenhum idioma suportado é reconhecido. O atributo `lang` acompanha a escolha. Página inicial, cabeçalho, página e sala da Arena e as quatro abas do painel do proprietário foram verificadas no Edge com serviços simulados. Conteúdo cadastrado preserva o idioma original. Horários oficiais da Arena usam Brasília mesmo quando o navegador está em outro fuso.
- **Cobertura de idioma restante.** As páginas da Arena foram traduzidas no workspace e aguardam a publicação separada da Arena. O PR de interface incluiu os catálogos e os componentes compartilhados. A validação integrada dos fluxos de autenticação, persistência e Realtime continua para o QA dedicado. Também há telas com textos fixos e formulários do Clerk a revisar.
- **Arena em andamento local.** A criação automática por `/api/cron/arena-battle` foi preservada. No banco de produção, `game_room_players` não existe, e a coleta encontrou 2 salas da Arena e 0 sessões com o mesmo ID. `game_players.session_id` referencia `game_sessions.id`. O trabalho local adiciona `game_players.room_id`, entrada e reconexão de convidados por credencial, cálculo de pontuação no servidor e encerramento transacional que grava `final_rank`. O agendamento externo do motor ainda precisa ser confirmado. **A migração não foi aplicada ao Supabase e esse fluxo ainda não foi publicado.** [Controle do Supabase](supabase/README.md) · [Migração](supabase/migrations/20261124190000_arena_room_participation.sql)
- **Limites do QA.** O esquema parcial usado na migração veio dos inventários locais. As operações SQL passaram no PostgreSQL embarcado descartável. Os testes unitários da API da Arena passaram com simulação, assim como os da API de IA. O QA dedicado continua sem `.env.e2e.local`. As chaves do `.env.local` pertencem à produção e ficam fora dos testes com gravação.

## Ordem para continuar

**Ordem vigente em 04/12/2026.** Siga primeiro a passagem mais recente acima para concluir o Pix. Os registros e a sequência abaixo pertencem à retomada de governança de 25/11.

**Validação da passagem de 25/11/2026.** Identificador `2026-11-25-governanca`. A conferência de 93 links locais e a verificação de whitespace passaram. O diff em `src` coincidiu com o registrado antes da edição. O lint geral retornou 34 erros e 13 avisos. A entrega documental permanece local, sem commit.

**Ensaio em leitura no Antigravity.** A captura fornecida pelo usuário mostra que o cliente reportou a descoberta automática da skill [session-handoff](.agents/skills/session-handoff/SKILL.md), ainda sem rastreamento no Git. O ensaio recuperou a branch `fix/visits-analytics`, o HEAD `a96e303` e o estado da migração da Arena, pendente de aplicação em QA e produção. A parte da resposta sobre a próxima ação que exige aprovação ficou fora da captura.

1. Revisar o Git e o diff antes de editar. Se a outra ferramenta usar o mesmo workspace, ela verá os arquivos locais. Se usar outra cópia, transfira também o trabalho não commitado num pacote ou commit revisado e autorizado.
2. Se houver nova demanda de idioma, revisar as telas ainda com textos fixos e os formulários do Clerk. A publicação de Planos e Anfitrião já foi confirmada.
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

### Passagem entre Codex e Claude

Desde 05/12/2026, Codex e Claude Code compartilham a passagem registrada neste arquivo. Abra o mesmo workspace local e use o [prompt de retomada](PROMPT_CLAUDE.txt) ao iniciar uma sessão pelo chat. Consulte [AGENTS.md](AGENTS.md) para as regras permanentes e o [guia de governança](docs/governanca.md#transferência-de-contexto) para preparar a próxima passagem. As bases Markdown exportadas podem estar desatualizadas ou incompletas. Confira o comportamento nos arquivos em `src` e `scripts`.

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
| Média | **Segredos, ambiente e interface.** O script de diagnóstico pode imprimir parte de uma chave privada em caso de erro. A política de conteúdo permite scripts inline e `eval`. O contexto de idioma atualiza o atributo `lang` do documento quando a seleção muda. Contraste, teclado, foco, movimento reduzido e anúncios do cronômetro e do ranking precisam de teste manual. [Diagnóstico de chave](scripts/test-key.js) · [Política de conteúdo](vercel.json) · [Idioma](src/contexts/LanguageContext.js) |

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
| P2 | Corrigir a exportação de foco para preservar todo o conteúdo e identificar documentos de forma inequívoca. Documentar instalação, banco e implantação. Versionar esquema e políticas e adicionar cobertura dos fluxos críticos. Manter o lint limpo nas próximas entregas. | Exportação completa, ambiente de teste reproduzível e verificações automatizadas de build, lint e operações críticas. |
| P2 | [Integrar e homologar Pix avulso para o Educador Pro anual](#pagamento-via-pix). | O cliente gera e recupera a cobrança, o pagamento confirmado libera o período contratado uma única vez e o proprietário consegue conciliá-lo. |
| P2 | [Homologar cartão de crédito à vista no Mercado Pago](#homologação-de-cartão-em-qa). | O QA confirma aprovação, recusa, reenvio do webhook e conciliação. A habilitação no site depende da validação e de aprovação separada. |
| P3 | Medir a carga das partidas e o custo das consultas. Validar a experiência móvel e acessível. Tratar gestão B2B como entrega de produto com critérios próprios. | Dados de latência e volume orientam as mudanças. O fluxo do PIN ao resultado é validado com teclado e leitor de tela. |

Para continuar o P0 de QA, obter uma fonte autorizada das definições SQL, funções, políticas de acesso por linha, permissões e modelo de salas. Provisionar Clerk e Supabase de QA com dados fictícios. Nenhuma política de RLS foi verificada em execução nesta etapa.

### Pagamento via Pix

**Preparação local do teste real em 26/11/2026.** A modalidade aprovada para preparação é Pix avulso do Educador Pro anual. O campo **Total anual em R$**, em **Planos & Receita**, aceita um total exato e pode ser limpo para voltar ao preço mensal do ciclo anual multiplicado por 12. Antes de alterar o campo, registre o valor original, inclusive se estiver vazio. A emissão consulta o banco no servidor e fixa o valor na cobrança. Restaurar o preço afeta as próximas emissões. Verifique no Mercado Pago se sobrou uma ordem de teste pendente após a restauração.

- A [migração local](supabase/migrations/20261126120000_pix_checkout.sql) restringe a escrita de preços e o acesso ao extrato ao servidor. Ela também cria a confirmação transacional, com um lançamento por pagamento e vigência anual. O extrato apresenta valor bruto e deixa taxa e líquido sem valor até a conciliação. As rotas de edição de preços e extrato verificam o papel de proprietário no Clerk.
- O fluxo usa `MERCADO_PAGO_PIX_ENABLED`, `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` em produção. A autenticação do webhook e a consulta à Orders API ocorrem no servidor. A habilitação, a configuração externa, a migração em produção, a publicação e o pagamento de R$ 1,00 dependem das respectivas autorizações. A ordem de aplicação precisa considerar a troca simultânea do acesso ao extrato e da edição de preços para o servidor. Revise a migração individualmente, separada da migração Pix exclusiva de QA.
- O pagamento real ainda não foi emitido. A cobertura local inclui [testes unitários](tests/unit/pix-checkout.test.mjs) e [verificações SQL com esquema sintético](tests/sql/pix-checkout.sql). Antes da publicação, conferir privilégios efetivos, papel do proprietário no Clerk e os recursos liberados para a conta de validação.

**Estado.** Mercado Pago escolhido para a primeira entrega, com Pix avulso. O [checkout](src/app/planos/page.js) ainda exibe o aviso de pré-lançamento. O cartão fica visível e desabilitado, marcado como **Em breve** no workspace.

**Homologação inicial em 25/11/2026.** Na aplicação **MenteAfiada**, Checkout Transparente com Orders API, o usuário confirmou a criação e a consulta de uma ordem Pix de R$ 50,00 em **Teste**, com código Pix, imagem do QR Code e estado inicial `action_required (waiting_transfer)`. A captura dos detalhes da ordem em **Pagamentos de teste** confirmou a transição para **Processado**, com detalhe **Creditado**. O painel mostra `201 OK` para a solicitação da ordem. Para reproduzir, configure `MERCADO_PAGO_TEST_ACCESS_TOKEN` da aba **Teste** no arquivo local de QA ignorado pelo Git e execute `node --env-file=.env.e2e.local scripts/test-mercado-pago-pix.mjs --confirm-test-credential`. O prefixo do token por si só não comprova o ambiente. [Utilitário local](scripts/test-mercado-pago-pix.mjs) · [Teste Pix do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/integration-test/pix)

- **Primeira entrega.** Pix avulso para o Educador Pro anual. Em **Planos**, mostrar plano, período, valor, QR Code, botão **Copiar código Pix**, validade e status da cobrança. No menu da conta, em **Minha assinatura**, mostrar o plano vigente, a data de término do acesso e **Ver Pix pendente** para recuperar a cobrança válida. Após o pagamento confirmado, indicar a data de vencimento e a renovação manual.
- **Confirmação e conciliação.** Criar a cobrança no servidor para a conta autenticada, com preço validado no banco. Reutilizar a cobrança pendente válida em tentativas repetidas. Autenticar a notificação do provedor, conferir cobrança, valor e status, e aplicar uma única ativação. Revisar `payment_transactions` para refletir o pagamento no extrato do proprietário.
- **Extrato do proprietário.** Em **Planos & Receita**, mostrar cada pagamento confirmado uma vez, com cliente, plano, ciclo, meio de pagamento, referência do provedor, data, valor bruto, taxa, valor líquido e status. Manter pendentes e expirados fora do total recebido. Vincular o estorno ao pagamento original, preservar ambos no histórico e descontar o valor efetivamente devolvido da receita líquida. Conciliar o extrato com o provedor no mesmo período, incluindo taxas, estornos e pagamentos repetidos. O [inventário de 24/11](supabase/schema/public-2026-11-24.json) registra uma política de leitura `public` com `USING (true)` para `payment_transactions`. Conferir os privilégios efetivos e validar, antes de gravar dados reais, que o extrato financeiro fica restrito às contas administrativas autorizadas e que cada cliente consulta apenas as próprias cobranças.
- **Critérios de aceite.** Em ambiente isolado, comprovar que outro usuário fica sem acesso à cobrança, que o cliente consegue reabri-la, que confirmações repetidas liberam o plano uma única vez e que cobrança expirada ou com valor divergente mantém o acesso atual. Validar estorno e conciliação. Qualquer cobrança real de baixo valor para validação em produção requer autorização separada.
- **Etapa posterior.** Ampliar **Minha assinatura** com o histórico completo e os detalhes de pagamentos e estornos. Avaliar Pix Automático em atividade própria se houver demanda por renovação automática.

#### Plano de homologação do webhook em QA

1. Preparar um receptor HTTPS de QA para notificações de **Order**, com credenciais de teste do Mercado Pago, segredo de assinatura no servidor e banco descartável. Criar uma referência de cobrança local ligada à conta e ao plano sintéticos. Registrar a URL no ambiente **Teste** somente após o receptor estar disponível e mediante autorização.
2. Verificar a assinatura HMAC conforme o contrato da Orders API e consultar a ordem pelo ID autenticado em `GET /v1/orders/{id}`. Antes de confirmar o pagamento, cruzar a referência local, o meio registrado na cobrança (Pix ou cartão), a moeda e o valor, além do status e detalhe do pagamento. Responder com sucesso após processar ou armazenar o evento de forma durável para processamento. [Notificações de Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/notifications)
3. Testar com eventos simulados e depois com uma ordem Pix de teste vinculada ao QA. Confirmar a entrega no painel do Mercado Pago e comprovar que reenvios e entregas concorrentes geram uma única ativação e um único lançamento no extrato. Cobrir assinatura inválida, referência desconhecida, valor divergente, pendência, expiração e falha temporária na consulta. Verificar que uma notificação fora de ordem não reverte um pagamento confirmado e que um estorno posterior pode ser conciliado.

**Receptor de QA.** `POST /api/webhooks/mercado-pago` valida a assinatura e consulta a ordem. A rota fica desabilitada em produção e exige `MERCADO_PAGO_WEBHOOK_QA_ENABLED=1`, `MERCADO_PAGO_TEST_WEBHOOK_SECRET` e `MERCADO_PAGO_TEST_ACCESS_TOKEN` em QA. A [prévia na Vercel](https://vercel.com/mente-afiada/menteafiada/68QKarRJ2tn1dpv44Gvuf9dJy9A3) foi publicada a partir da branch `qa/mercado-pago-webhook`, commit `6e38096`. A exclusão dessa rota do matcher do Clerk resolveu o erro 500 por falta das chaves do Clerk na prévia. A prévia mantém a proteção da Vercel e o callback de teste usa o bypass para automação.

**Validação.** A suíte unitária local passou com 14 testes, incluindo três do receptor com API simulada. Foram verificados o ID da URL assinada, a rejeição de notificações adulteradas, o bloqueio em produção e a resposta de erro quando a consulta falha. Em 25/11/2026, a captura do painel do Mercado Pago confirmou o sucesso da simulação de um evento **Order** para a ordem Pix de R$ 50,00. O status `processed / accredited` aparece na seção **Solicitação**, que mostra o payload do simulador. O corpo da resposta do receptor ainda precisa ser conferido para registrar o estado retornado pela consulta à Orders API.

**Confirmação Pix no workspace.** A [migração de QA](supabase/migrations/20261125200000_qa_pix_settlement.sql) vincula a ordem e a referência da cobrança a um ID Clerk sintético e ao valor esperado em centavos. A confirmação grava o extrato e o vencimento anual na mesma transação. Reenvios preservam o lançamento e a vigência. Em QA, `GET /api/qa/payments` consulta a vigência da própria conta, a API de geração de quizzes reconhece o acesso vigente e **Planos & Receita** consulta o extrato por uma rota de servidor restrita a administradores. Os valores de taxa e líquido nessa etapa são sintéticos.

**Validação da confirmação.** Os 15 testes unitários passaram, incluindo a restrição do extrato de QA a contas administrativas verificadas. A validação com API simulada cobriu estado, moeda, valor e isolamento do banco. Em PostgreSQL descartável, a migração passou em reenvio, renovação anual, reversão transacional por ID de pagamento duplicado e controle de acesso. O [teste local de concorrência](tests/sql/qa-pix-concurrency.mjs) confirmou em duas sessões independentes que a segunda confirmação espera a primeira, recebe `already_confirmed` e deixa uma única transação e uma única vigência anual. A entrega simultânea pelo webhook e o fluxo completo com serviços de QA ainda precisam ser homologados.

Para repetir o teste de concorrência, use um cluster PostgreSQL novo e descartável em `127.0.0.1`, com o banco vazio `qa_pix_disposable`. Configure `QA_PIX_DISPOSABLE_DATABASE_URL` com a conexão local e disponibilize o pacote `pg` por `NODE_PATH` a partir de uma instalação temporária. Execute `node tests/sql/qa-pix-concurrency.mjs`. O teste cria papéis e tabelas sintéticos no cluster, aplica a migração e encerra as conexões. Descarte o cluster após o teste.

**Próximos passos da confirmação em QA.**

1. Depois de criar o Clerk dedicado, conferir a configuração do proxy do Clerk e garantir que a prévia use o Supabase de QA também nas rotas e clientes compartilhados. Limitar a configuração à branch `qa/mercado-pago-webhook` no ambiente Preview. Usar as chaves de Development do Clerk, `E2E_SUPABASE_REF=gnbrajhnsvfyeswotbxp`, `QA_PIX_SUPABASE_SERVICE_ROLE_KEY` no servidor e as variáveis públicas de conexão do Supabase dedicado. Habilitar `MERCADO_PAGO_PIX_SETTLEMENT_QA_ENABLED=1` junto das variáveis de webhook e credenciais de teste da prévia. Manter valores secretos no painel ou em arquivo local ignorado pelo Git.
2. Selecionar apenas os arquivos Pix para a worktree de QA. Revisar e validar antes do commit e da publicação autorizados. Confirmar que o checkout de produção continua fora da homologação, com cartão previsto para validação posterior em QA.
3. Com autorização para gravação em QA, vincular uma ordem Pix sintética à conta em `qa_pix_charges` pelo ID, referência externa e valor esperado. Obter a referência pelo retorno da Orders API ou criar uma ordem nova com referência conhecida. O campo `ext_ref_1234` exibido na simulação é ilustrativo.
4. Homologar a consulta à ordem, o reenvio do webhook, um único registro no extrato, uma única vigência anual e a restrição de leitura para cliente e administrador. Usar apenas contas e dados sintéticos. A criação e recuperação da cobrança pelo checkout, a vigência em todos os recursos Pro, a conciliação de taxas e estornos reais e a proteção do extrato em produção seguem pendentes.

#### Homologação de cartão em QA

- Usar a mesma aplicação **MenteAfiada** do Mercado Pago e o Checkout Transparente com Orders API. Testar **crédito à vista**, com uma parcela e renovação manual. O Pix avulso segue como primeira entrega planejada. O cartão permanece visível e desabilitado até a validação e a aprovação de lançamento.
- Gerar o token de cartão no navegador com o componente oficial do Mercado Pago. Enviar ao servidor apenas o token e os dados da cobrança necessários à Orders API. Manter número, validade e código de segurança fora do servidor, do banco e dos logs do Mente Afiada.
- Usar cartões sintéticos para testar aprovação, recusa e reenvio da notificação. Uma aprovação deve liberar o período contratado uma única vez e gerar um único lançamento em **Planos & Receita**, identificado como **Cartão de Crédito**. Uma recusa deve manter o acesso atual e ficar fora da receita recebida. Reusar os controles de confirmação e conciliação do Pix para os dois meios. [Teste de cartões no Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/integration-test/cards)

### 2026-12-06 — Revinculação dos perfis ao Clerk de produção (Claude Code)

- Causa do 500 em `/api/admin/update-role`: o Clerk de produção respondia `Not Found` porque os perfis id 1 e 148 guardavam IDs do Clerk de teste.
- IDs de produção informados pelo usuário a partir do painel do Clerk: fundador `user_3MWmN…`, Ricardo `user_3MX8D…`, ProjetoMenteAfiada `user_3MbjpbnHG…` (este já estava correto).
- Transação aplicada em produção (`icstsnwdxvkcftiqhhai`): `profiles` (1 e 148), e a atividade do fundador migrada do ID de teste para o de produção em `game_sessions`, `quizzes`, `user_badges`, `arena_user_rankings`, `arena_monthly_rankings` e 1 matrícula (`redacao-dissertativa`). A matrícula duplicada `ebook-produtividade` do ID antigo ficou intacta. Os logs de visita e presença não foram alterados.
- ProjetoMenteAfiada (id 312): gravei `creator_pro` por engano e o usuário voltou o papel para Explorador, que é o correto. O Pix guarda a validade em `pix_charges.access_until` e não altera `profiles.role`: o papel atribuído é a base permanente, e o plano vigente sobrepõe Explorador e Aluno Pro enquanto o Pix vale, voltando à base quando ele expira.
- Cópia prévia das linhas: `menteafiada-backups/relink-20261206.json`, fora do Git. Para desfazer, use os valores dessa cópia.
- A chave `CLERK_SECRET_KEY` da Vercel é sensível e não pode ser lida pela API.
- Pendente: ressincronizar os papéis no Clerk pelo painel (deve dar 200); definir o papel final do Ricardo (o banco mostra `manager`); opcionalmente, fazer o `update-role` responder 404 com uma mensagem clara quando o ID não existir no Clerk.

### 2026-12-06 — PRs #20 e #21 e bloco D (Claude Code)

- PR #20 (merge `0bba7c4`): o proprietário não rebaixa a si mesmo nem remove o último proprietário (409); `update-role` responde 404 `clerk_user_not_found`; legenda Atribuição × Plano vigente no painel.
- PR #21 (merge `c1c2db1`): interface de Meus Cursos em 4 idiomas, trazida da cópia local; o login cai em `/` (`signInFallbackRedirectUrl`). Em produção não há `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL`.
- Cópia local (`fix/visits-analytics`): 41 arquivos modificados e cerca de 20 novos, sem commit. Ainda faltam o Estúdio do criador traduzido (`creatorCopy.js`, `CourseTranslationEditor`), a migração `course_translations` (muda permissões de `courses`), sons, presença e QA do Pix. Não enviar a pasta inteira: vários arquivos conflitam com os PRs #18 a #21.
- Bloco D, branch `feat/institucional-gestor` (`0383e49`), também enviada como `qa/pix-institucional` (avanço rápido):
  - integra o Pix Institucional sobre a `main`; `next.config` e `vercel.json` ficam com a versão de produção;
  - liga em produção com `INSTITUTIONAL_PIX_ENABLED=1`, além de `MERCADO_PAGO_PIX_ENABLED=1`;
  - a primeira compra cria a escola (nova migração `20261206140000_institutional_manager_org`: uma escola por gestor e escrita só pelo servidor);
  - painel `/dashboard/manager` com gestor mais 5 vagas de Educador Pro por e-mail; o gestor tem Educador Pro pelo próprio plano, sem ocupar vaga (decisão do usuário);
  - reversões em `supabase/rollback/`.
- QA (`gnbrajhnsvfyeswotbxp`): aplicadas `pix_refunds` e `institutional_manager_org`; roteiro SQL de 18 passos em transação desfeita, todos com o resultado esperado. Testes unitários 23/23, lint ok, build ok.
- Pendentes do bloco D: conferência visual no Preview de QA; PR e merge; 3 migrações em produção (`institutional_pix`, `seat_invitations`, `manager_org`), que só serão aplicadas com confirmação do usuário; criar `INSTITUTIONAL_PIX_ENABLED=1` na Vercel.
- Próximo bloco: tradução do Estúdio do criador (pedido do usuário) e levantamento do restante da cópia local.

### 2026-12-06 — Institucional publicado (Claude Code)

- PR #22 (merge `70c4847`): Pix Institucional, painel do gestor e aceite automático do convite no primeiro acesso (consulta `GET /api/payments/pix`).
- Validado pelo usuário no Preview de QA: compra simulada, convite, aceite manual (vaga 1) e aceite automático (vaga 2).
- QA: `profiles` recebeu `name`, `email`, `role` e `created_at`, para ficar igual à produção. A falta dessas colunas causava 503 depois do Pix confirmado, e o clique repetido gerou uma renovação dupla no gestor de teste.
- Produção (`icstsnwdxvkcftiqhhai`): aplicadas `20261204210000_institutional_pix`, `20261205220000_institutional_seat_invitations` e `20261206140000_institutional_manager_org`. Conferido: tabela e funções criadas; `anon` sem execução nem inserção; 7 cobranças, 1 pagamento aprovado e 3 perfis preservados.
- Pendente (usuário): criar `INSTITUTIONAL_PIX_ENABLED=1` em Production na Vercel e fazer redeploy. Sem a variável, o Institucional fica desligado e `/dashboard/manager` mostra "não disponível".
- Ideia futura: permitir o upgrade para o Institucional com outro plano ativo; hoje a compra é bloqueada até o vencimento.
- Próximo bloco: tradução do Estúdio do criador e levantamento do restante da cópia local.

### 2026-12-06 — Estúdio em 4 idiomas (Claude Code)

- PR #23 (merge `3eab753`): Estúdio do criador traduzido (`creatorCopy.js`), com gravação de cursos e aulas por `POST /api/courses/studio` (autoria e limite do plano conferidos no servidor; a licença institucional conta como Educador Pro).
- O editor de tradução do conteúdo (`CourseTranslationEditor`) foi publicado, mas fica oculto até `NEXT_PUBLIC_COURSE_TRANSLATIONS_ENABLED=1`. Antes de ligá-lo, é preciso aplicar `20261126130000_course_translations.sql`, que cria a tabela e revoga a escrita do navegador em `courses` e `course_lessons` (mudança de permissão; exige aprovação específica).
- Restante da cópia local ainda não enviado: sons (`useSoundPreference`), presença nas salas (`useRoomPresence`), QA do Pix (`qaPix`, `api/qa/payments`) e ajustes em componentes de jogo.
