-- Revisão semanal do diário com IA (D81) e alertas dentro da app (D82)

-- Uma revisão por semana (segunda-feira da semana, hora de Lisboa); refazer substitui a anterior.
create table public.revisoes_semanais (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  semana date not null check (extract(isodow from semana) = 1),
  analise jsonb not null,
  operacoes int not null check (operacoes >= 0),
  modelo text not null check (char_length(modelo) <= 60),
  criada_em timestamptz not null default now(),
  primary key (user_id, semana)
);

-- Alertas já vistos (os alertas em si são calculados na hora; aqui só fica a chave de cada um).
create table public.alertas_vistos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chave text not null check (char_length(chave) between 3 and 120),
  visto_em timestamptz not null default now(),
  primary key (user_id, chave)
);

alter table public.revisoes_semanais enable row level security;
alter table public.alertas_vistos enable row level security;
revoke all on public.revisoes_semanais, public.alertas_vistos from anon;

create policy "revisoes: só o dono, com sessão segura" on public.revisoes_semanais for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.sessao_segura()))
  with check (user_id = (select auth.uid()) and (select privado.sessao_segura()));

create policy "alertas: só o dono, com sessão segura" on public.alertas_vistos for all to authenticated
  using (user_id = (select auth.uid()) and (select privado.sessao_segura()))
  with check (user_id = (select auth.uid()) and (select privado.sessao_segura()));
