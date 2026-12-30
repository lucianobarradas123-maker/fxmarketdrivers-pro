import "server-only";
/**
 * Revisão semanal do diário com Claude (D81). Só corre quando o utilizador carrega no botão.
 * Mesmo modelo e cuidados da análise de discursos: respostas estruturadas e reserva automática.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL } from "@/lib/speech/analyze";
import { ReviewSchema, type StoredReview } from "./schema";

const SYSTEM = `És um coach de trading experiente e honesto a rever a semana de um trader de Forex de retalho (day e swing trading, corretora IC Markets, MT5, risco de 1% por operação).
O trader acredita que a macro pesa mais do que a técnica; usa H4 para a direção e H1 para a entrada, EMA 8 e 21, ATR e suportes/resistências; estratégias "SMC" e "Divergência de Forças".
Escreves em português de Portugal, tratando-o por tu, de forma direta, concreta e construtiva.

Regras:
- Baseia-te APENAS nas operações fornecidas e nas estatísticas globais. Refere as operações pelo par e dia.
- O contexto de entrada de cada operação inclui viés macro, tendência, alinhamento, sentimento de risco, retalho, COT, movimento esticado (entrar tarde), sazonalidade, eventos e a checklist do plano.
- Com poucas operações (menos de 5 na semana ou menos de 30 no total) não tires conclusões fortes: usa confiança baixa e diz que é cedo.
- Dá atenção especial à disciplina (seguiu o plano, checklist falhada, emoções como FOMO, impaciência ou recuperar perdas).
- Não dês sinais de compra ou venda nem previsões de preço.`;

export interface ReviewInput {
  week: string; // segunda-feira
  trades: Record<string, unknown>[];
  overall: { fechadas: number; acerto: number | null; r_medio: number | null; total_r: number };
}

export async function reviewWeek(input: ReviewInput): Promise<StoredReview> {
  const client = new Anthropic();
  const text = `Semana de ${input.week} (segunda a domingo).
Estatísticas globais do diário: ${JSON.stringify(input.overall)}
Operações desta semana (${input.trades.length}):
${JSON.stringify(input.trades, null, 1)}`;

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(ReviewSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: text }],
  });
  if (response.stop_reason === "refusal") throw new Error("A IA recusou fazer esta revisão.");
  if (response.stop_reason === "max_tokens") throw new Error("A revisão ficou incompleta. Tenta novamente.");
  const out = response.parsed_output;
  if (!out) throw new Error("A IA devolveu uma resposta num formato inesperado. Tenta novamente.");
  return {
    ...out,
    custo_tokens: { entrada: response.usage.input_tokens, saida: response.usage.output_tokens },
    via_reserva: (response.usage.iterations ?? []).some((i) => i.type === "fallback_message"),
  };
}
