import "server-only";
/**
 * COT da CFTC (API pública Socrata, sem chave): relatórios "Legacy" (6dca-aqww) e "TFF" (gpe5-46if).
 * Semanal: dados de terça, publicados à sexta (~20h30 em Lisboa). Cache de 6 h. Nunca lança erro na cache (D50).
 */
import { cacheLife, cacheTag } from "next/cache";
import type { Currency } from "@/lib/data/types";
import { COT_CODES, summarizeCot, type CotSummary, type CotWeek } from "@/lib/cot";

const BASE = "https://publicreporting.cftc.gov/resource";

async function socrata(dataset: string, select: string, since: string): Promise<Record<string, string>[]> {
  const where = `cftc_contract_market_code in(${Object.values(COT_CODES).map((c) => `'${c}'`).join(",")}) AND report_date_as_yyyy_mm_dd >= '${since}'`;
  const q = new URLSearchParams({ $select: select, $where: where, $order: "report_date_as_yyyy_mm_dd", $limit: "5000" });
  const res = await fetch(`${BASE}/${dataset}.json?${q}`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`CFTC respondeu ${res.status}`);
  return res.json();
}

export interface CotData {
  weeks: Record<Currency, CotWeek[]>;
  summaries: Record<Currency, CotSummary>;
  lastDate: string;
  fetchedAt: string;
}

export async function getCot(): Promise<CotData | { error: string }> {
  "use cache";
  cacheTag("cot");
  try {
    const since = new Date(Date.now() - 3.3 * 365 * 864e5).toISOString().slice(0, 10);
    const [legacy, tff] = await Promise.all([
      socrata("6dca-aqww", "cftc_contract_market_code,report_date_as_yyyy_mm_dd,open_interest_all,noncomm_positions_long_all,noncomm_positions_short_all", since),
      socrata("gpe5-46if", "cftc_contract_market_code,report_date_as_yyyy_mm_dd,lev_money_positions_long,lev_money_positions_short,asset_mgr_positions_long,asset_mgr_positions_short", since),
    ]);
    const tffKey = new Map(tff.map((r) => [`${r.cftc_contract_market_code}|${r.report_date_as_yyyy_mm_dd}`, r]));
    const byCode = Object.fromEntries(Object.entries(COT_CODES).map(([cur, code]) => [code, cur])) as Record<string, Currency>;
    const weeks = Object.fromEntries(Object.keys(COT_CODES).map((c) => [c, [] as CotWeek[]])) as Record<Currency, CotWeek[]>;
    for (const r of legacy) {
      const cur = byCode[r.cftc_contract_market_code];
      if (!cur) continue;
      const t = tffKey.get(`${r.cftc_contract_market_code}|${r.report_date_as_yyyy_mm_dd}`);
      const g = (long: string, short: string) => ({ long: Number(long), short: Number(short) });
      const spec = g(r.noncomm_positions_long_all, r.noncomm_positions_short_all);
      const lev = t ? g(t.lev_money_positions_long, t.lev_money_positions_short) : null;
      const am = t ? g(t.asset_mgr_positions_long, t.asset_mgr_positions_short) : null;
      weeks[cur].push({
        date: r.report_date_as_yyyy_mm_dd.slice(0, 10),
        spec: spec.long - spec.short,
        lev: lev ? lev.long - lev.short : null,
        am: am ? am.long - am.short : null,
        oi: Number(r.open_interest_all),
        gross: { spec, lev, am },
      });
    }
    const summaries = {} as Record<Currency, CotSummary>;
    for (const c of Object.keys(weeks) as Currency[]) {
      const s = summarizeCot(c, weeks[c]);
      if (!s) throw new Error(`Sem dados COT para ${c}`);
      summaries[c] = s;
    }
    const lastDate = Object.values(summaries).map((s) => s.date).sort().at(-1)!;
    cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 24 * 3600 });
    return { weeks, summaries, lastDate, fetchedAt: new Date().toISOString() };
  } catch (e) {
    cacheLife("minutes");
    return { error: e instanceof Error ? e.message : "Erro desconhecido" };
  }
}

export async function getCotSafe(): Promise<CotData | null> {
  const r = await getCot();
  if ("error" in r) {
    console.error("COT indisponível:", r.error);
    return null;
  }
  return r;
}
