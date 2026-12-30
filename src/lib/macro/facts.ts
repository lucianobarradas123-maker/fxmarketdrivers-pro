/** Taxa de juro e próxima reunião editadas na app (D90) — funções puras, testadas em facts.test.ts. */
import type { Currency } from "@/lib/data/types";
import { rateLabel, type BankWithRate } from "./rates";

export interface FactsOverride {
  rate: number;
  nextMeeting: string;
  /** Dia da edição (AAAA-MM-DD). */
  editedOn: string;
  /** Última decisão registada na app; null se só se acertou a data da próxima reunião. */
  decision: Decision | null;
}

export interface Decision {
  on: string;
  previousRate: number;
}

/**
 * Que decisão resulta de uma edição? Taxa diferente → decisão na reunião marcada, se já passou, ou hoje.
 * Taxa igual depois da reunião marcada → manteve. Taxa igual antes dela → só se acertou a data (null).
 * Uma correção no mesmo dia da edição anterior mantém a decisão já registada.
 */
export function decisionFrom(i: { before: number; after: number; meetingBefore: string; today: string; sameDay: Decision | null }): Decision | null {
  if (i.sameDay) return i.sameDay;
  const held = i.meetingBefore <= i.today;
  if (i.after === i.before && !held) return null;
  return { on: held ? i.meetingBefore : i.today, previousRate: i.before };
}

function decisionText(rate: number, previous: number): string {
  const diff = Math.round(Math.abs(rate - previous) * 1000) / 1000;
  return diff === 0 ? "Manteve (registada por ti)" : `${rate > previous ? "Subiu" : "Desceu"} ${String(diff).replace(".", ",")} (registada por ti)`;
}

/**
 * O BIS só substitui a taxa editada se os dados forem mais de 7 dias posteriores à edição: publica a taxa nova na
 * data de entrada em vigor, que pode ser quase uma semana depois da decisão.
 */
export const BIS_GRACE_DAYS = 7;

const HALF_RANGE = 0.125; // a Fed usa um intervalo de 0,25; a app guarda o ponto médio

/** Valor mostrado no formulário (Fed: limite superior do intervalo) ↔ valor guardado. */
export const rateToInput = (code: Currency, rate: number) => (code === "USD" ? rate + HALF_RANGE : rate);
export const inputToRate = (code: Currency, value: number) => Math.round((code === "USD" ? value - HALF_RANGE : value) * 1000) / 1000;

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export type BankFacts = Omit<BankWithRate, "rateSource"> & { rateSource: { kind: "bis" | "manual" | "app"; asOf: string | null } };

/** @param fileReviewedAt data da última revisão da ficha do código: uma ficha mais recente prevalece sobre a edição. */
export function applyFacts(b: BankWithRate, o: FactsOverride | null, fileReviewedAt: string): BankFacts {
  if (!o || o.editedOn < fileReviewedAt) return b;
  const base = {
    ...b,
    nextMeeting: o.nextMeeting,
    lastDecision: o.decision && o.decision.on > b.lastDecision.date ? { date: o.decision.on, text: decisionText(o.rate, o.decision.previousRate) } : b.lastDecision,
  };
  if (o.rate === b.rate) return base; // a taxa coincide: mantém-se a origem
  if (b.rateSource.kind === "bis" && b.rateSource.asOf && daysBetween(o.editedOn, b.rateSource.asOf) > BIS_GRACE_DAYS) {
    return { ...b, nextMeeting: o.nextMeeting };
  }
  return { ...base, rate: o.rate, rateLabel: rateLabel(b.code, o.rate), rateSource: { kind: "app", asOf: o.editedOn } };
}
