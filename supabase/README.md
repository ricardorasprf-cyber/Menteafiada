# Controle do esquema do Supabase

O histórico fica no repositório do Mente Afiada, junto do código que depende do banco.

| Caminho | Finalidade |
|---|---|
| [schema/public-2026-11-24.json](schema/public-2026-11-24.json) | Inventário inicial do esquema `public` de produção. |
| [schema/arena-2026-11-24.json](schema/arena-2026-11-24.json) | Levantamento da Arena com índices, triggers, privilégios e contagem de vínculos com sessões. |
| [migrations/](migrations/) | Migrações SQL aprovadas, ordenadas por data. |

O inventário foi coletado no SQL Editor em 24/11/2026. Ele contém 28 tabelas e duas views, com colunas, tipos, nulabilidade, valores padrão, restrições e políticas RLS. Faltam definições de views, funções, triggers, índices independentes e permissões. Para reconstruir o banco de QA, ainda é preciso reunir essas definições e validar a restauração.

O levantamento complementar cobre sete objetos da Arena. `public.game_room_players` está ausente e a consulta aos objetos existentes não encontrou triggers próprios nem funções públicas que os mencionem pela busca textual utilizada. Os privilégios de tabela registrados devem ser interpretados junto das políticas RLS do inventário inicial. A contagem confirmou duas salas da Arena em produção, ambas sem uma linha de mesmo ID em `game_sessions`. Isso é relevante porque `game_players.session_id` referencia `game_sessions.id` e a tela da Arena tenta usar o ID de `game_rooms` nesse campo.

## Como registrar uma mudança

1. Crie uma migração com nome no formato `AAAAMMDDHHMMSS_descricao.sql` e revise o SQL com o código afetado.
2. Registre neste arquivo o objetivo, os objetos afetados, a validação em QA e o estado da aplicação em cada ambiente.
3. Depois de uma aplicação aprovada, registre quando ela ocorreu e atualize o inventário com uma nova coleta datada.

Mantenha credenciais, dados de usuários e o vínculo local em `supabase/.temp/` fora dos commits. Inventários servem para comparação. Migrações são os scripts executáveis e a aplicação a cada ambiente exige autorização própria.

## Registro

| Data | Mudança | Validação e ambiente |
|---|---|---|
| 24/11/2026 | Inventário inicial do esquema `public`. | As 30 entradas do material de produção foram normalizadas e verificadas localmente. Nenhuma migração foi aplicada. |
| 24/11/2026 | Levantamento dos objetos e vínculos da Arena. | Sete objetos inventariados. A consulta agregada em produção encontrou duas salas, zero com sessão de mesmo ID e duas sem sessão correspondente. |
| 24/11/2026 | [Vínculo dos jogadores, respostas e fechamento da Arena](migrations/20261124190000_arena_room_participation.sql). | Operações verificadas em PostgreSQL embarcado com esquema sintetizado do inventário. Aplicação em QA e produção pendente. |
| 25/11/2026 | [Presença de usuários na aba Visitações](migrations/20261125190000_site_user_presence.sql). | Validada em PostgreSQL descartável com dados sintéticos e aplicada em produção antes do [PR #5](https://github.com/ricardorasprf-cyber/Menteafiada/pull/5). A verificação em leitura confirmou tabela, índice e RLS, acesso de leitura, inserção e atualização para `service_role` e ausência de acesso direto para `anon` e `authenticated`. O usuário confirmou a exibição do indicador no painel publicado. |
| 05/12/2026 | Auditoria em leitura de `profiles` e migrações preparadas na branch `fix/seguranca-perfis-pix`: `20261206120000_profiles_server_only.sql` (revoga o acesso do navegador a `profiles`) e `20261206130000_pix_refunds.sql` (RPC `refund_pix_charge`), com reversões em `supabase/rollback/`. | Produção confirmou políticas `USING true` e privilégios completos de `anon` e `authenticated` em `profiles`. As duas migrações passaram em PostgreSQL descartável. Código publicado pelo PR #18 (`6e218d7`). **Ambas aplicadas em produção em 06/12/2026**, perfis primeiro. Conferência: `profiles` só com `service_role`, chave pública recebe 401/42501, 3 perfis preservados; `refund_pix_charge` restrita a `service_role`, extrato inalterado (1 `approved`, 0 `refunded`). Não aplicadas no Pix QA. Ordem e evidências em `docs/seguranca-perfis-pix.md` da branch. |
| 06/12/2026 | Pix Institucional (PR #22, `70c4847`): `20261204210000_institutional_pix.sql` (plano `manager` em `pix_charges`, `organization_id`, tabela `institutional_educator_seats`, nova `confirm_pix_charge`), `20261205220000_institutional_seat_invitations.sql` (convites por e-mail e RPCs de gestão e aceite) e `20261206140000_institutional_manager_org.sql` (uma escola por gestor, escrita só pelo servidor). Reversões em `supabase/rollback/`. | QA: roteiro SQL de 18 passos em transação desfeita, todos com o resultado esperado; fluxo conferido no Preview. **Aplicadas em produção em 06/12/2026.** Conferência: funções restritas a `service_role`, `anon` sem inserção em `organizations`, 7 cobranças, 1 pagamento aprovado e 3 perfis preservados. Liga no site com `INSTITUTIONAL_PIX_ENABLED=1`. |
- `20261207120000_arena_rewards`: prêmio automático do campeão mensal da Arena (tabela `arena_rewards`, insígnia `arena_champion`). Aplicada em produção em 07/12/2026. Rollback em `supabase/rollback/20261207120000_arena_rewards_down.sql`.
| 07–08/12/2026 | [Traduções dos cursos](migrations/20261126130000_course_translations.sql) (PR #31), [prêmios da Arena](migrations/20261207120000_arena_rewards.sql) (PR #29) e [participação na Arena pelo servidor](migrations/20261208120000_arena_room_participation.sql) (PR #32). | Aplicadas no QA e em produção em 07–08/12/2026, com aprovação específica e rollback em `supabase/rollback/`. |
| 08/12/2026 | Gravações só pelo servidor: [quizzes e questões](migrations/20261208150000_quizzes_server_only.sql) (PR #35), [partidas ao vivo](migrations/20261209120000_live_games_server_only.sql) (PR #36; RLS em `player_answers`, revoga `submit_player_answer` e `purge_legacy_sessions` do público), [progresso, conquistas e configurações](migrations/20261210120000_progress_server_only.sql) (PR #37; cria `lesson_completions.course_id`) e [tabelas restantes](migrations/20261211120000_close_remaining_writes.sql) (PR #38; inclui `arena_monthly_rankings`). Rollbacks em `supabase/rollback/`. | QA primeiro: chave pública lê e recebe 401/42501 em toda gravação; servidor grava; tempo real das partidas recebe eventos com a chave pública. As quatro aplicadas em produção em 08/12/2026 (aprovadas), conferidas por `has_table_privilege` e políticas. Varredura no QA e em produção após a última: 0 tabelas graváveis por `anon`/`authenticated`. |
| 07/12/2026 | [Institucional liberado pelo proprietário](migrations/20261212120000_institutional_owner_grant.sql) (branch `feat/institucional-escola`): `pix_charges.source` (`pix`/`owner_grant`), valor 0 só na liberação e RPC `grant_institutional_access` (cria a escola e libera, renova ou encerra 1 mês). Rollback em `supabase/rollback/`. | **Aplicada no QA em 07/12/2026** (aprovada). Roteiro [`tests/sql/institutional-owner-grant.sql`](../tests/sql/institutional-owner-grant.sql), 15 passos em transação desfeita, todos OK; QA pela aplicação com contas sintéticas (liberar, convidar, vencer, renovar, encerrar), 18 passos OK. Função só para `service_role`. **Aplicada em produção em 07/12/2026** (aprovada), antes do merge do PR #42 (`f754eb9`); 10 cobranças preservadas como `pix`, 1 pagamento preservado, função só para `service_role`. |
| 07/12/2026 | [Divulgação](migrations/20261213120000_outreach.sql) (branch `feat/divulgacao-painel`): tabelas `outreach_prospects`, `outreach_messages` e `outreach_events`, só para o servidor. Rollback em `supabase/rollback/` (apaga o catálogo; exporte antes). | **Aplicada no QA em 07/12/2026** (aprovada). Conferido: RLS ligado, `anon` e `authenticated` sem leitura nem escrita, `service_role` grava. QA integrado (painel + extensão + API com token) aprovado com dados sintéticos removidos ao final. **Aplicada em produção em 07/12/2026** (autorizada pelo usuário), com a mesma conferência de RLS e permissões. |

## Validação da Arena

A migração adiciona o vínculo dos jogadores com `game_rooms`, restringe as gravações da Arena ao servidor e cria operações transacionais para respostas e encerramento. Ela preserva jogadores de partidas ao vivo vinculados a `game_sessions`. A coleta anterior encontrou zero jogadores sem sessão, respostas da Arena ou registros de histórico para migrar. Reconfirme esses totais antes de aplicar a migração em outro ambiente.

No QA descartável, aplique a migração e execute [o teste SQL](../tests/sql/arena-room-participation.sql), que usa dados sintéticos e reverte as gravações. Para testar a API isoladamente, execute `node --experimental-vm-modules --test tests/unit/arena-game.test.mjs`.

Antes de publicar, valide uma sala criada pela automação de abertura, a entrada e reconexão de convidado, a pontuação, o pódio e uma partida ao vivo. A aplicação da migração e a publicação do código devem ser coordenadas, pois a migração bloqueia a RPC legada para os papéis do navegador. Confirme o agendador do motor e a chave de servidor no ambiente escolhido.

Em caso de reversão após receber jogadores ou respostas, preserve os registros e as novas colunas até revisar a recuperação. Excluir `room_id`, as credenciais ou as funções do banco não faz parte de uma reversão de código.

## Pix mensal e anual

Em 04/12/2026, o projeto dedicado `menteafiada-pix-qa` recebeu um catálogo mínimo com preços sintéticos e as migrações [checkout Pix](migrations/20261126120000_pix_checkout.sql) e [planos e ciclos](migrations/20261204120000_pix_plan_cycles.sql). A preparação foi feita com SQL direcionado ao projeto de QA. A tabela `qa_pix_charges` do simulador foi preservada.

Os testes no Supabase de QA confirmaram Aluno Pro e Educador Pro nos ciclos mensal e anual, renovação, valor divergente, reenvio idempotente, bloqueio da troca durante a vigência e permissões de leitura. Os registros sintéticos foram revertidos na mesma transação. A rota de resumo foi verificada com uma identidade simulada e o banco remoto de QA em leitura.

Na [prévia protegida da Vercel](https://menteafiada-git-qa-pix-ciclos-preview-mente-afiada.vercel.app/planos), a API autenticada passou nas quatro combinações com Clerk e Supabase de QA. A simulação validou preço divergente, emissão interna, confirmação, reenvio e atualização do plano e do histórico. Os lançamentos dessa rodada são sintéticos e ficam no extrato de QA. A simulação pertence à branch de preview e não envia ordens ao Mercado Pago. O cabeçalho e o histórico foram conferidos no navegador em QA. Em 04/12/2026, a migração de ciclos foi aplicada em produção via SQL direcionado. A conferência por leitura confirmou as cinco cobranças preservadas, com os mesmos vencimentos, incluindo um acesso ativo. O [PR #17](https://github.com/ricardorasprf-cyber/Menteafiada/pull/17) foi mesclado e o commit `de2d9d3` foi publicado em produção. Os quatro preços foram conferidos no catálogo, sem emitir cobrança.
