-- Taxa de juro e próxima reunião editáveis na app, junto da leitura do banco central (D90).
-- Colunas novas em leituras_bancos: herdam as regras de segurança (RLS) existentes.
alter table public.leituras_bancos
  add column taxa numeric(6, 3) check (taxa between -2 and 25),     -- EUA: ponto médio do intervalo
  add column proxima_reuniao date,
  add column taxa_anterior numeric(6, 3) check (taxa_anterior between -2 and 25), -- antes da última decisão registada
  add column decisao_em date,                                        -- data dessa decisão
  add column factos_em timestamptz,                                  -- quando a taxa ou a data foram editadas
  add constraint leituras_factos_completos check (factos_em is null or (taxa is not null and proxima_reuniao is not null));
