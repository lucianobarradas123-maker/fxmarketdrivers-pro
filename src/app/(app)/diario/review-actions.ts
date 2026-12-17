"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { summarize } from "@/lib/journal";
import { getTrades } from "@/lib/journal-data";
import { reviewWeek } from "@/lib/review/analyze";
import { tradeForAi, tradesOfWeek } from "@/lib/review/week";
import { MODEL } from "@/lib/speech/analyze";
import { createClient } from "@/lib/supabase/server";

export type ReviewState = { error?: string; ok?: number } | undefined;

const input = z.object({ semana: z.iso.date() });

export async function reviewWeekAction(_: ReviewState, form: FormData): Promise<ReviewState> {
  const parsed = input.safeParse({ semana: form.get("semana") });
  if (!parsed.success) return { error: "Semana inválida." };
  const { semana } = parsed.data;
  if (new Date(`${semana}T12:00:00Z`).getUTCDay() !== 1) return { error: "Semana inválida." };
  if (!process.env.ANTHROPIC_API_KEY) return { error: "Falta configurar a chave da Anthropic (ANTHROPIC_API_KEY)." };

  const { trades } = await getTrades();
  const week = tradesOfWeek(trades, semana);
  if (week.length === 0) return { error: "Não há operações nesta semana." };
  const closed = trades.filter((t) => t.estado === "fechada");
  const s = summarize(closed.map((t) => ({ resultado_r: t.resultado_r ?? 0, resultado_eur: t.resultado_eur })));

  let analysis;
  try {
    analysis = await reviewWeek({
      week: semana,
      trades: week.map(tradeForAi),
      overall: { fechadas: s.count, acerto: s.winRate, r_medio: s.avgR, total_r: s.totalR },
    });
  } catch (e) {
    console.error("Revisão semanal falhou:", e);
    const msg = e instanceof Error ? e.message : "";
    if (/401|authentication|api[-_ ]key/i.test(msg)) return { error: "A chave da Anthropic não é válida." };
    if (/429|rate/i.test(msg)) return { error: "Limite de pedidos da Anthropic atingido. Tenta dentro de 1 minuto." };
    if (/credit|billing|balance/i.test(msg)) return { error: "Sem crédito na conta da Anthropic." };
    return { error: msg && msg.length < 200 ? msg : "A revisão falhou. Tenta novamente." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("revisoes_semanais")
    .upsert({ semana, analise: analysis, operacoes: week.length, modelo: MODEL, criada_em: new Date().toISOString() }, { onConflict: "user_id,semana" });
  if (error) return { error: "A revisão foi feita mas não foi possível guardá-la." };
  revalidatePath("/diario");
  return { ok: Date.now() };
}
