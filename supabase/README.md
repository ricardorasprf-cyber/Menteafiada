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

## Validação da Arena

A migração adiciona o vínculo dos jogadores com `game_rooms`, restringe as gravações da Arena ao servidor e cria operações transacionais para respostas e encerramento. Ela preserva jogadores de partidas ao vivo vinculados a `game_sessions`. A coleta anterior encontrou zero jogadores sem sessão, respostas da Arena ou registros de histórico para migrar. Reconfirme esses totais antes de aplicar a migração em outro ambiente.

No QA descartável, aplique a migração e execute [o teste SQL](../tests/sql/arena-room-participation.sql), que usa dados sintéticos e reverte as gravações. Para testar a API isoladamente, execute `node --experimental-vm-modules --test tests/unit/arena-game.test.mjs`.

Antes de publicar, valide uma sala criada pela automação de abertura, a entrada e reconexão de convidado, a pontuação, o pódio e uma partida ao vivo. A aplicação da migração e a publicação do código devem ser coordenadas, pois a migração bloqueia a RPC legada para os papéis do navegador. Confirme o agendador do motor e a chave de servidor no ambiente escolhido.

Em caso de reversão após receber jogadores ou respostas, preserve os registros e as novas colunas até revisar a recuperação. Excluir `room_id`, as credenciais ou as funções do banco não faz parte de uma reversão de código.
