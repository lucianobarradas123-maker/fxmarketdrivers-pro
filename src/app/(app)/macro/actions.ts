"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decisionFrom, inputToRate } from "@/lib/macro/facts";
import { STANCES } from "@/lib/speech/schema";
import { createClient } from "@/lib/supabase/server";

export type ReadingState = { error?: string; ok?: number } | undefined;

const schema = z.object({
  moeda: z.enum(["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"]),
  postura: z.enum(STANCES, "Escolhe a postura."),
  justificacao: z.string().trim().min(2, "Escreve uma justificação curta.").max(500, "Máximo 500 caracteres."),
});

const factsSchema = z.object({
  taxa: z
    .string()
    .trim()
    .regex(/^-?\d{1,2}([.,]\d{1,3})?$/, "Taxa inválida. Exemplo: 4,25")
    .transform((v) => Number(v.replace(",", ".")))
    .refine((v) => v >= -1.5 && v <= 25, "Taxa fora do intervalo possível."),
  proxima_reuniao: z.iso.date("Indica a data da próxima reunião."),
});

/**
 * Guarda (ou atualiza) a leitura do banco central de uma moeda. A taxa e a próxima reunião só vêm do formulário de
 * edição e só são gravadas quando mudam ("Mantém-se" e "Aplicar sugestão" não lhes tocam).
 */
export async function saveReading(_: ReadingState, form: FormData): Promise<ReadingState> {
  const parsed = schema.safeParse({ moeda: form.get("moeda"), postura: form.get("postura"), justificacao: form.get("justificacao") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  let facts = {};
  const changed = form.has("taxa") && (form.get("taxa") !== form.get("taxa_antes") || form.get("proxima_reuniao") !== form.get("proxima_antes"));
  if (changed) {
    const f = factsSchema.safeParse({ taxa: form.get("taxa"), proxima_reuniao: form.get("proxima_reuniao") });
    const antes = factsSchema.safeParse({ taxa: form.get("taxa_antes"), proxima_reuniao: form.get("proxima_antes") });
    if (!f.success) return { error: f.error.issues[0].message };
    if (!antes.success) return { error: "Não foi possível guardar a taxa. Recarrega a página." };
    const { moeda } = parsed.data;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const { data: row, error: readError } = await supabase.from("leituras_bancos").select("factos_em, decisao_em, taxa_anterior").eq("moeda", moeda).maybeSingle();
    if (readError) return { error: "Não foi possível guardar a leitura." };
    const taxa = inputToRate(moeda, f.data.taxa);
    const decision = decisionFrom({
      before: inputToRate(moeda, antes.data.taxa),
      after: taxa,
      meetingBefore: antes.data.proxima_reuniao,
      today,
      sameDay: row?.decisao_em && row.factos_em?.slice(0, 10) === today ? { on: row.decisao_em, previousRate: Number(row.taxa_anterior) } : null,
    });
    facts = {
      taxa,
      proxima_reuniao: f.data.proxima_reuniao,
      factos_em: now,
      ...(decision && { decisao_em: decision.on, taxa_anterior: decision.previousRate }), // null: mantém a última registada
    };
  }

  const { error } = await supabase
    .from("leituras_bancos")
    .upsert({ ...parsed.data, ...facts, atualizado_em: new Date().toISOString() }, { onConflict: "user_id,moeda" });
  if (error) return { error: "Não foi possível guardar a leitura." };
  revalidatePath("/", "layout"); // painel, Macro e pré-operação usam a leitura
  return { ok: Date.now() };
}
