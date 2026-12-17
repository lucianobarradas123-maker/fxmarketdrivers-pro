/**
 * Sazonalidade mensal (D79) — funções puras, testadas em seasonality.test.ts.
 * Base: fechos mensais dos 7 pares contra o USD. Qualquer par ou moeda deriva deles:
 *  - retorno da moeda C em USD: log(valor_t / valor_{t−1});
 *  - força relativa da moeda: retorno em USD − média das 8;
 *  - retorno de um par BASE/COTADA: retorno(BASE) − retorno(COTADA).
 */
import type { Currency } from "@/lib/data/types";
import { CURRENCIES_ORDER, USD_LEGS } from "@/lib/history";

export const MONTHS_PT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export interface MonthlyPoint {
  month: string; // AAAA-MM
  close: number;
}

/** Retornos mensais (log) de cada moeda em USD, para os meses em que os 7 pares têm dados. */
export function currencyMonthlyReturns(legs: Record<string, MonthlyPoint[]>): { month: string; r: Record<Currency, number> }[] {
  const maps = Object.fromEntries(
    Object.entries(USD_LEGS).map(([c, l]) => [c, new Map((legs[l.pair] ?? []).map((p) => [p.month, l.invert ? 1 / p.close : p.close]))]),
  ) as Record<Exclude<Currency, "USD">, Map<string, number>>;
  const months = [...maps.EUR.keys()].filter((m) => Object.values(maps).every((x) => x.has(m))).sort();
  const out: { month: string; r: Record<Currency, number> }[] = [];
  for (let i = 1; i < months.length; i++) {
    const [prev, cur] = [months[i - 1], months[i]];
    if (monthsBetween(prev, cur) !== 1) continue; // só meses consecutivos
    const r = { USD: 0 } as Record<Currency, number>;
    for (const c of Object.keys(maps) as Exclude<Currency, "USD">[]) r[c] = Math.log(maps[c].get(cur)! / maps[c].get(prev)!);
    out.push({ month: cur, r });
  }
  return out;
}

function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export interface MonthStat {
  month: number; // 0 = janeiro
  avg: number; // média, em %
  positivePct: number; // % de anos com retorno positivo
  years: number;
  best: number;
  worst: number;
}

function stats(values: { month: string; v: number }[]): MonthStat[] {
  return MONTHS_PT.map((_, m) => {
    const vs = values.filter((x) => Number(x.month.slice(5, 7)) === m + 1).map((x) => x.v * 100);
    const n = vs.length;
    return {
      month: m,
      avg: n ? Math.round((vs.reduce((s, v) => s + v, 0) / n) * 100) / 100 : 0,
      positivePct: n ? Math.round((vs.filter((v) => v > 0).length / n) * 100) : 0,
      years: n,
      best: n ? Math.round(Math.max(...vs) * 100) / 100 : 0,
      worst: n ? Math.round(Math.min(...vs) * 100) / 100 : 0,
    };
  });
}

/** Meses completos dos últimos N anos civis completos (exclui o ano em curso). */
export function lastFullYears<T extends { month: string }>(rows: T[], years: number, currentYear: number): T[] {
  const from = currentYear - years;
  return rows.filter((r) => {
    const y = Number(r.month.slice(0, 4));
    return y >= from && y < currentYear;
  });
}

/** Sazonalidade da força relativa de cada moeda (face à média das 8). */
export function currencySeasonality(rows: { month: string; r: Record<Currency, number> }[]): Record<Currency, MonthStat[]> {
  return Object.fromEntries(
    CURRENCIES_ORDER.map((c) => {
      const values = rows.map((row) => {
        const mean = CURRENCIES_ORDER.reduce((s, k) => s + row.r[k], 0) / 8;
        return { month: row.month, v: row.r[c] - mean };
      });
      return [c, stats(values)];
    }),
  ) as Record<Currency, MonthStat[]>;
}

/** Sazonalidade de um par: retorno médio mensal e % de anos em alta. */
export function pairSeasonality(rows: { month: string; r: Record<Currency, number> }[], pair: string): MonthStat[] {
  const [b, q] = pair.split("/") as [Currency, Currency];
  return stats(rows.map((row) => ({ month: row.month, v: row.r[b] - row.r[q] })));
}

/** Padrão consistente: pelo menos 70% (ou no máximo 30%) dos anos na mesma direção, com ≥ 8 anos. */
export function isConsistent(s: MonthStat): "alta" | "baixa" | null {
  if (s.years < 8) return null;
  if (s.positivePct >= 70) return "alta";
  if (s.positivePct <= 30) return "baixa";
  return null;
}

export type SeasonalRead = "a favor" | "contra" | "sem padrão";

/** A operação vai a favor ou contra o padrão consistente do mês? (sem padrão consistente → "sem padrão") */
export function seasonalTradeRead(side: "compra" | "venda", s: MonthStat): SeasonalRead {
  const c = isConsistent(s);
  if (!c) return "sem padrão";
  return (c === "alta") === (side === "compra") ? "a favor" : "contra";
}
