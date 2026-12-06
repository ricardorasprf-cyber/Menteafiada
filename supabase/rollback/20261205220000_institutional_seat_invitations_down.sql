begin;
drop function if exists public.accept_institutional_educator_seat(bigint, text, text);
drop function if exists public.manage_institutional_educator_seat(bigint, text, text, smallint);
drop index if exists public.institutional_seat_one_invitation_per_email;
delete from public.institutional_educator_seats where educator_clerk_id is null;
alter table public.institutional_educator_seats
  drop constraint if exists institutional_seat_email_normalized,
  drop constraint if exists institutional_seat_has_recipient,
  drop column if exists invitation_email,
  alter column educator_clerk_id set not null;
commit;
