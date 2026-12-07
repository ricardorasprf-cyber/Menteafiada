-- Reversão da divulgação. ATENÇÃO: apaga o catálogo e as conversas registradas.
-- Exporte os dados antes (painel do proprietário > Divulgação > Exportar CSV) e use só com aprovação.
drop table if exists public.outreach_events;
drop table if exists public.outreach_messages;
drop table if exists public.outreach_prospects;
