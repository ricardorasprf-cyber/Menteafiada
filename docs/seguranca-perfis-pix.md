# Segurança de perfis, estorno Pix e trava do ambiente local

Branch `fix/seguranca-perfis-pix`, criada a partir de `origin/main` (`de2d9d3`) em 05/12/2026.

## Contexto

A auditoria em leitura de 05/12/2026 na produção (`icstsn…`) confirmou que:

- `profiles` tinha políticas `USING true` e privilégios SELECT, INSERT, UPDATE e DELETE para `anon` e `authenticated`. Com a chave pública do navegador era possível ler e-mails, trocar `role` e `org_id` e apagar perfis.
- Dois dos três perfis de produção (`owner` e `manager`) pertenciam a usuários do Clerk de teste. Eles foram gravados pelo `localhost` com `.env.local` combinando Clerk de teste e Supabase de produção.

## O que mudou

| Commit | Mudança |
|---|---|
| `7e4c129` | Novas rotas `GET/PATCH /api/profile` (próprio perfil: papel e preferências) e `GET/PATCH /api/admin/profiles` (somente `owner` no Clerk, com papéis permitidos). Menu do usuário, configurações, completar perfil e painel do proprietário passaram a usar essas rotas e ações de servidor. Rotas e ações de servidor usam só `SUPABASE_SERVICE_ROLE_KEY`, sem cair para a chave pública. Migração `20261206120000_profiles_server_only.sql` e reversão. |
| `ca76f1b` | `settlePixOrder` trata estorno total e contestação (`refunded`, `charged_back`) pela RPC `refund_pix_charge`. A RPC marca o lançamento original como `refunded`, o que o tira da receita, e encerra a vigência daquela cobrança. Estorno parcial e outros resultados anômalos geram `console.warn` no webhook para conferência. Uma cobrança pendente de outro plano ou ciclo cuja ordem expirou, foi cancelada ou falhou deixa de bloquear nova compra. Migração `20261206130000_pix_refunds.sql` e reversão. |
| `bcbc7ae` | `next.config.mjs` impede iniciar fora da Vercel com Clerk `pk_test_` e o Supabase de produção. A liberação consciente usa `ALLOW_LOCAL_PRODUCTION_DATABASE=1`. |

## Ordem de implantação (cada passo exige aprovação própria)

1. PR, revisão e merge desta branch. Deploy de produção na Vercel.
2. Conferir em produção: configurações salvam, menu mostra o papel, completar perfil salva a data e o painel do proprietário lista e troca papéis.
3. Aplicar `20261206120000_profiles_server_only.sql` em produção. Antes disso o código novo já funciona com as permissões antigas. Depois dele, o acesso pelo navegador fica bloqueado.
4. Repetir a conferência do passo 2. Em caso de problema, aplicar `supabase/rollback/20261206120000_profiles_server_only_down.sql`.
5. Aplicar `20261206130000_pix_refunds.sql`. Ela é independente da ordem: sem ela, um estorno faz o webhook responder 502 e o Mercado Pago reenviar.

## Limitações conhecidas

- O estorno encerra a vigência só da cobrança estornada. Se ela estava no meio de uma sequência de renovações, as cobranças posteriores mantêm o vencimento calculado com o período estornado.
- Estorno parcial não altera vigência nem extrato. Fica para conferência manual pelo alerta do log.
- Outras tabelas do Supabase não foram auditadas nesta etapa. Quizzes, partidas e cursos ainda são gravados pelo navegador com a chave pública, e os limites de plano continuam aplicados na interface (exceto em `generate-quiz`).

## Validação

| Verificação | Resultado |
|---|---|
| Testes unitários (`node --experimental-vm-modules --test tests/unit/*.test.mjs`) | 19 de 19 passaram. 12 eram anteriores, 3 são de perfis e 4 são de estorno. |
| Lint geral | 36 erros e 12 avisos, contra 36 erros e 13 avisos na `main`. Nenhum erro novo. |
| `next build --webpack` com as variáveis locais | Sucesso. Rotas novas compiladas. O Turbopack não roda nesta worktree porque `node_modules` é uma junção externa. |
| PostgreSQL descartável: perfis | No estado de produção, `anon` conseguia se promover a `owner`. Após a migração, `anon` e `authenticated` recebem 42501, `service_role` grava, a migração é reaplicável e a reversão restaura as 8 políticas e os privilégios. |
| PostgreSQL descartável: estorno | 12 cenários passaram: confirmação, renovação empilhada, estorno, lançamento `refunded`, vigência encerrada, compra anterior preservada, reenvio idempotente, ordem divergente, cobrança não confirmada, confirmação após estorno, RPC fechada para `anon` e reversão. |
| Trava local | Cinco cenários: teste com produção bloqueia; com liberação inicia; teste com QA inicia; live com produção inicia; Vercel inicia. |
| Não testado | Fluxo autenticado no navegador, Preview na Vercel e estorno real no Mercado Pago. |
