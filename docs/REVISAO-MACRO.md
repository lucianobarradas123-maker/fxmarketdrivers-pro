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
