-- Desfaz 20261215120000_partner_coupons.sql. Apaga os cupons e os usos registrados:
-- rode só com aprovação e depois de exportar os dados que precisarem ser guardados.
begin;
drop table if exists public.partner_redemptions;
drop table if exists public.partners;
commit;
