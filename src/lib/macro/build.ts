/** Junta as fichas dos bancos centrais (manual) com os dados da OCDE (automático). */
import { BANKS_REVIEWED_AT, CENTRAL_BANKS, RATES_REVIEWED_AT } from "@/data/central-banks";
import snapshot from "@/data/macro-snapshot.json";
import policyRates from "@/data/policy-rates.json";
import { applyRates, type PolicyRate } from "./rates";
import type { BankStance, Currency } from "@/lib/data/types";
import { computeDataScores, monthsBehind, type MacroSnapshotEntry } from "./data-score";
import { applyFacts, type FactsOverride } from "./facts";
import { STANCE_POINTS } from "./score";
import { riskContribution, type RiskSentiment } from "@/lib/sentiment";

export { MACRO_META } from "./meta";

const entries = snapshot.currencies as Partial<Record<Currency, MacroSnapshotEntry>>;

/** Fichas dos bancos centrais com a taxa de juro do BIS, quando é mais recente do que a revisão manual (D83). */
export const BANKS = applyRates(CENTRAL_BANKS, policyRates.rates as Partial<Record<Currency, PolicyRate>>, RATES_REVIEWED_AT);
export const RATES_META = { source: policyRates.source, fetchedAt: policyRates.fetchedAt as string | null };

/** Mais de 4 meses de atraso face à recolha → aviso de dado desatualizado. */
export const STALE_MONTHS = 4;

/** Leitura de um banco central guardada pelo utilizador na app (substitui a do ficheiro inicial). */
export interface ReadingOverride {
  stance: BankStance;
  reasoning: string;
  updatedAt: string;
  /** Taxa e próxima reunião editadas na app (D90); null = usar a ficha/BIS. */
  facts: FactsOverride | null;
}
export type Readings = Partial<Record<Currency, ReadingOverride>>;

/**
 * Força macro de cada moeda. Total = Dados + Banco central + Sentimento de risco (D46), limitado a ±3.
 * @param risk sentimento de risco atual; null → componente a zero (fonte indisponível).
 * @param readings leituras dos bancos centrais editadas na app (as restantes vêm do ficheiro inicial).
 */
export function getMacro(risk: RiskSentiment | null = null, readings: Readings = {}) {
  const scores = computeDataScores(BANKS, entries);
  return BANKS.map((bank) => {
    const o = readings[bank.code];
    const base = applyFacts(bank, o?.facts ?? null, RATES_REVIEWED_AT);
    const b = o
      ? { ...base, stance: o.stance, reasoning: o.reasoning, reviewedAt: o.updatedAt.slice(0, 10), editedInApp: true }
      : { ...base, reviewedAt: base.reviewedAt ?? BANKS_REVIEWED_AT, editedInApp: false };
    const s = scores.find((x) => x.code === b.code)!;
    const m = entries[b.code]!;
    const riskScore = riskContribution(b.code, risk?.index ?? null);
    const total = Math.max(-3, Math.min(3, s.dataScore + STANCE_POINTS[b.stance] + riskScore));
    return {
      ...b,
      macro: m,
      components: s.components,
      dataScore: s.dataScore,
      riskScore,
      total: Math.round(total * 10) / 10,
      stale: {
        inflation: monthsBehind(m.inflation.period, snapshot.fetchedAt) > STALE_MONTHS,
        unemployment: monthsBehind(m.unemployment.period, snapshot.fetchedAt) > STALE_MONTHS,
      },
    };
  }).sort((a, b) => b.total - a.total);
}

export { BANKS_REVIEWED_AT };
