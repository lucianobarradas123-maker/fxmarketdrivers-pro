import "server-only";
import { connection } from "next/server";
import { cotAlerts, macroAlerts, retailAlerts, type Alert } from "@/lib/alerts";
import { getCotSafe } from "@/lib/cot-data";
import { getRetailSentimentSafe } from "@/lib/retail-data";
import { weekStart } from "@/lib/review/week";
import { createClient } from "@/lib/supabase/server";

export interface AlertsResult {
  alerts: (Alert & { seen: boolean })[];
  unseen: number;
}

/** Alertas atuais (COT, retalho, força macro) e quais já foram vistos. Nunca lança erro: uma fonte em falha fica de fora. */
export async function getAlerts(): Promise<AlertsResult> {
  await connection();
  const supabase = await createClient();
  const since = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
  const [cot, retail, strength, seen] = await Promise.all([
    getCotSafe(),
    getRetailSentimentSafe(),
    supabase.from("historico_forca").select("dia, moeda, total").gte("dia", since).order("dia"),
    supabase.from("alertas_vistos").select("chave"),
  ]);
  const alerts: Alert[] = [
    ...macroAlerts((strength.data ?? []).map((r) => ({ ...r, total: Number(r.total) }))),
    ...(cot ? cotAlerts(cot.weeks) : []),
    ...(retail ? retailAlerts(retail.pairs, weekStart(new Date().toISOString())) : []),
  ];
  const seenKeys = new Set((seen.data ?? []).map((r) => r.chave as string));
  const out = alerts.map((a) => ({ ...a, seen: seenKeys.has(a.key) }));
  return { alerts: out, unseen: out.filter((a) => !a.seen).length };
}
