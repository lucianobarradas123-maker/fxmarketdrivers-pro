# Revisão do modelo macro (28/12/2026)

Teste histórico: 8 moedas, jan. 2005 – out. 2026, dados OCDE + fechos mensais Twelve Data.
Atrasos simulados: inflação 1 mês, desemprego 2 meses. Medida: correlação de ordem (IC) entre a pontuação
no fim do mês e o retorno relativo das moedas a seguir. 0 = sem relação.

| Sinal | IC 1 mês (t) | IC 3 meses (t) |
|---|---|---|
| Juro, nível (atual) | +0,001 (0,0) | +0,011 (0,2) |
| Inflação vs. meta (atual) | +0,043 (1,9) | +0,067 (1,6) |
| Emprego 6 meses (atual) | +0,013 (0,5) | +0,042 (0,8) |
| **Dados, modelo atual** | +0,020 (0,7) | +0,047 (0,9) |
| Inflação + emprego (sem juro) | +0,047 (1,7) | +0,071 (1,5) |
| Juro, variação 3 meses | −0,004 (−0,2) | −0,018 (−0,5) |
| Juro a 10 anos, variação 3 meses | −0,019 (−0,7) | +0,007 (0,2) |
| Juro real | −0,047 (−1,8) | −0,041 (−0,8) |
| Confiança empresarial, 6 meses | +0,016 (0,6) | +0,059 (1,4) |

- Nenhum sinal chega a t = 2; com 17 sinais testados, nenhum está provado.
- Tirar o juro melhora, mas a diferença não é significativa (t = 1,3 a 1 mês; 0,7 a 3 meses).
- No MESMO mês, a variação do juro a 10 anos acompanha a moeda (IC +0,115; t = 4,6): explica, não prevê.
- Pares, 1 mês: divergência de Dados < 1 → 48,8% no sentido do viés; 1–2 → 52,4%; ≥ 2 → 52,7%.
- Pares, 3 meses: 49,2% / 53,3% / 55,6%.
- Juro alto rende em swap: +0,22%/mês com juros incluídos, contra −0,07% só em preço.

## Alterações aplicadas (28/12/2026)
O juro saiu da pontuação. Escala 1,5 → 1,3 para manter a amplitude (desvio 0,90 → 0,89). Acerto no sentido do viés, por divergência:

| Modelo | Prazo | < 1 | 1–2 | ≥ 2 |
|---|---|---|---|---|
| Anterior (com juro, 1,5) | 1 mês | 49,0% | 51,8% | 52,8% |
| Novo (sem juro, 1,3) | 1 mês | 50,9% | 51,8% | 55,0% |
| Anterior | 3 meses | 49,4% | 52,1% | 55,9% |
| Novo | 3 meses | 49,9% | 53,8% | 58,2% |

Limites: a escolha foi feita com os mesmos dados do teste, por isso a melhoria real pode ser menor; não testa a leitura dos bancos centrais nem o sentimento de risco (sem histórico), nem prazos de dias;
usa dados revistos; desemprego só cobre 194 dos 262 meses.

# Segundo teste: dados que podiam estar a faltar (30/12/2026)

Semanal, jan. 2004 – dez. 2026 (~1190 semanas), 8 moedas; IC contra o retorno relativo nas 2 semanas seguintes.
IC negativo = o sinal funciona ao contrário. Foram testados ~35 sinais nos dois estudos: exige-se t acima de ~3 para levar a sério.

| Sinal | IC 2 sem. (t) | 2004–11 / 2012–19 / 2020–26 |
|---|---|---|
| **COT: variação em 4 semanas** | **−0,061 (−3,5)** | −0,063 / −0,076 / −0,043 |
| idem, descontado o preço | −0,047 (−2,8) | −0,052 / −0,065 / −0,023 |
| Preço: variação em 4 semanas | −0,049 (−2,8) | −0,029 / −0,054 / −0,065 |
| COT: índice de 3 anos (usado na app) | −0,027 (−1,5) | +0,044 / −0,055 / −0,040 |
| Sentimento de risco (usado na pontuação) | −0,042 (−2,0) | +0,006 / −0,068 / −0,068 |

- Pares: seguir um movimento de 4 semanas acertou, 2 semanas depois, 49,9% (< 0,5 desvios), 48,0% (0,5–1), 46,1% (1–2), 43,3% (≥ 2).
- Entrada do COT em extremo: ≥ 90 → a moeda sobe em 52% das vezes em 4 semanas; ≤ 10 → 46%. Não antecede viragens com clareza.
- Risco e matérias-primas explicam a MESMA semana (S&P 500 × sensibilidade: IC +0,176; petróleo–CAD: +0,26; cobre–AUD: +0,35),
  mas a variação passada não previu a seguinte.
- Mensal: inflação subjacente (IC 1 mês +0,035) não melhora a inflação total (+0,043); PIB homólogo +0,020 (t 0,8).

Limites: janelas sobrepostas e pares correlacionados tornam as percentagens menos seguras do que parecem; sem custos de transação;
o risco semanal usa médias de 10 semanas em vez de 50 dias. Não testado por falta de histórico gratuito: juros a 2 anos,
probabilidades de mercado para as reuniões, surpresas dos dados, leituras dos bancos centrais.

## Regra do aviso "movimento esticado" (D93)
Seguir o movimento de 4 semanas do par: acerto 2 semanas depois (n = pares × semanas, sobrepostos).

| Movimento | COT ≥ +40 do mesmo lado | COT 0 a +40 | COT contra |
|---|---|---|---|
| < 1× o habitual | 41% (896) | 48% (10 403) | 51% (8 407) |
| 1–2× | **37% (561)** | 45% (3 977) | 49% (2 227) |
| ≥ 2× | **34% (237)** | *42% (1 002)* | 49% (430) |

Negrito = nível forte; itálico = moderado. Forte por período (1–2× / ≥ 2×): 30/32%, 44/41%, 30/31%.
O limite de 40 pontos foi fixado antes de ver os resultados, mas a escolha das células avisadas usou estes dados.
