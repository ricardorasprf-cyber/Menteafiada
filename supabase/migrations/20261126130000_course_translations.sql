begin;

-- A autoria usada pelo Estúdio é definida pelo servidor.
revoke insert, update, delete, truncate on public.courses, public.course_lessons
  from public, anon, authenticated;
grant select, insert, delete on public.courses, public.course_lessons to service_role;
alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
drop policy if exists "Acesso geral courses" on public.courses;
drop policy if exists "Acesso geral course_lessons" on public.course_lessons;
create policy "Leitura de cursos" on public.courses for select to anon, authenticated using (true);
create policy "Leitura de aulas" on public.course_lessons for select to anon, authenticated using (true);

create table public.course_translations (
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.course_lessons(id) on delete cascade,
  locale text not null check (locale in ('en', 'es', 'fr')),
  published boolean not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(body) <= 10000),
  unique nulls not distinct (course_id, lesson_id, locale, published)
);

alter table public.course_translations enable row level security;
revoke all on public.course_translations from public, anon, authenticated;
grant select on public.course_translations to anon, authenticated;
grant select, insert, update on public.course_translations to service_role;
create policy "Traduções publicadas de cursos disponíveis" on public.course_translations
  for select to anon, authenticated
  using (published and exists (
    select 1 from public.courses c where c.id = course_id and c.is_published
  ));

commit;
