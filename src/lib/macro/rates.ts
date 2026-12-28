/**
 * Taxas de juro de referência dos bancos centrais a partir do BIS (D83) — funções puras, testadas em rates.test.ts.
 * Fonte: BIS, "Central bank policy rates" (WS_CBPOL), série diária. EUA = ponto médio do intervalo da Fed;
 * zona euro = taxa da facilidade de depósito do BCE.
 */
import type { CentralBank } from "@/data/central-banks";
import type { Currency } from "@/lib/data/types";

export const BIS_AREA: Record<Currency, string> = { USD: "US", EUR: "XM", GBP: "GB", JPY: "JP", CHF: "CH", CAD: "CA", AUD: "AU", NZD: "NZ" };

export interface PolicyRate {
  rate: number;
  /** Último dia com valor publicado. */
  asOf: string;
  /** Dia em que a taxa passou a ter o valor atual (null se não mudou no período pedido). */
  changedOn: string | null;
  previous: number | null;
}

/** Lê o CSV SDMX do BIS (colunas REF_AREA, TIME_PERIOD, OBS_VALUE, por nome) → série ordenada por área. */
export function parseBisCsv(text: string): Record<string, { date: string; value: number }[]> {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = splitCsv(head);
  const iArea = cols.indexOf("REF_AREA");
  const iDate = cols.indexOf("TIME_PERIOD");
  const iVal = cols.indexOf("OBS_VALUE");
  if (iArea < 0 || iDate < 0 || iVal < 0) throw new Error("Formato do BIS inesperado (faltam colunas).");
  const out: Record<string, { date: string; value: number }[]> = {};
  for (const l of lines) {
    const v = splitCsv(l);
    const value = Number(v[iVal]);
    if (v[iVal] === "" || v[iVal] === "NaN" || !Number.isFinite(value)) continue;
    (out[v[iArea]] ??= []).push({ date: v[iDate], value });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** Valor atual, data e última alteração de uma série. */
export function summarizeRate(series: { date: string; value: number }[]): PolicyRate | null {
  if (!series.length) return null;
  const last = series.at(-1)!;
  let i = series.length - 1;
  while (i > 0 && series[i - 1].value === last.value) i--;
  return { rate: last.value, asOf: last.date, changedOn: i > 0 ? series[i].date : null, previous: i > 0 ? series[i - 1].value : null };
}

const pct = (v: number) => `${v.toFixed(2).replace(".", ",")}%`;

/** Etiqueta como no ficheiro manual: intervalo na Fed, "(depósito)" no BCE. */
export function rateLabel(code: Currency, rate: number): string {
  if (code === "USD") return `${pct(rate - 0.125).replace("%", "")}–${pct(rate + 0.125)}`;
  if (code === "EUR") return `${pct(rate)} (depósito)`;
  return pct(rate);
}

const short = (code: Currency, v: number) => rateLabel(code, v).replace(" (depósito)", "");

export type BankWithRate = CentralBank & { rateSource: { kind: "bis" | "manual"; asOf: string | null } };

/**
 * Aplica as taxas do BIS às fichas manuais. A taxa do BIS prevalece quando é mais recente do que a revisão manual;
 * se a taxa mudou depois da última decisão registada, a "última decisão" passa a refletir essa alteração.
 */
export function applyRates(banks: CentralBank[], rates: Partial<Record<Currency, PolicyRate>>, reviewedAt: string): BankWithRate[] {
  return banks.map((b) => {
    const r = rates[b.code];
    if (!r || r.asOf < reviewedAt) return { ...b, rateSource: { kind: "manual", asOf: reviewedAt } };
    // Só quando a ficha ainda não conhece a taxa nova: o BIS usa a data de entrada em vigor, dias depois da decisão.
    const changed = r.rate !== b.rate && r.changedOn && r.changedOn > b.lastDecision.date && r.previous !== null;
    return {
      ...b,
      rate: r.rate,
      rateLabel: rateLabel(b.code, r.rate),
      lastDecision: changed
        ? { date: r.changedOn!, text: `${r.rate > r.previous! ? "Subiu" : "Desceu"} de ${short(b.code, r.previous!)} para ${short(b.code, r.rate)}` }
        : b.lastDecision,
      rateSource: { kind: "bis", asOf: r.asOf },
    };
  });
}
