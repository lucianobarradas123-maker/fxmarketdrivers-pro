/**
 * COT — Commitments of Traders (CFTC), posicionamento nos futuros de moedas (D75–D78). Funções puras.
 * Medida principal: especuladores (relatório "Legacy", não comerciais). Detalhe: relatório TFF
 * (fundos alavancados e gestores de ativos). Dados semanais (terça), publicados à sexta.
 */
import type { Currency } from "@/lib/data/types";

/** Contratos de futuros (CME; USD = índice do dólar no ICE). */
export const COT_CODES: Record<Currency, string> = {
  EUR: "099741",
  GBP: "096742",
  JPY: "097741",
  CHF: "092741",
  CAD: "090741",
  AUD: "232741",
  NZD: "112741",
  USD: "098662",
};

export const COT_WINDOW = 156; // 3 anos de semanas
export const COT_EXTREME = 10; // índice ≤ 10 ou ≥ 90

export interface CotWeek {
  date: string; // terça-feira do relatório (AAAA-MM-DD)
  spec: number; // especuladores (não comerciais), líquido
  lev: number | null; // fundos alavancados (TFF), líquido
  am: number | null; // gestores de ativos (TFF), líquido
  oi: number; // contratos em aberto
}

/** Índice COT: posição líquida atual entre o mínimo (0) e o máximo (100) da janela. */
export function cotIndex(values: number[], window = COT_WINDOW): number | null {
  const w = values.slice(-window);
  if (w.length < 26) return null; // menos de ~6 meses: pouco fiável
  const lo = Math.min(...w);
  const hi = Math.max(...w);
  return hi === lo ? 50 : Math.round(((w.at(-1)! - lo) / (hi - lo)) * 100);
}

export type CotZone = "extremo comprador" | "extremo vendedor" | "normal";
export function cotZone(index: number | null): CotZone {
  if (index === null) return "normal";
  if (index >= 100 - COT_EXTREME) return "extremo comprador";
  if (index <= COT_EXTREME) return "extremo vendedor";
  return "normal";
}

export interface CotSummary {
  code: Currency;
  date: string;
  spec: number;
  specChange: number;
  specIndex: number | null;
  zone: CotZone;
  lev: { net: number; index: number | null } | null;
  am: { net: number; index: number | null } | null;
  oi: number;
}

export function summarizeCot(code: Currency, weeks: CotWeek[]): CotSummary | null {
  if (!weeks.length) return null;
  const last = weeks.at(-1)!;
  const prev = weeks.at(-2);
  const specIndex = cotIndex(weeks.map((w) => w.spec));
  const levs = weeks.filter((w) => w.lev !== null).map((w) => w.lev!);
  const ams = weeks.filter((w) => w.am !== null).map((w) => w.am!);
  return {
    code,
    date: last.date,
    spec: last.spec,
    specChange: prev ? last.spec - prev.spec : 0,
    specIndex,
    zone: cotZone(specIndex),
    lev: last.lev === null ? null : { net: last.lev, index: cotIndex(levs) },
    am: last.am === null ? null : { net: last.am, index: cotIndex(ams) },
    oi: last.oi,
  };
}

/**
 * Leitura de uma operação face ao COT. Comprar o par = comprar a base e vender a cotada.
 * "A favor de um extremo": juntas-te ao lado já cheio (ex.: comprar uma moeda em extremo comprador).
 * "Contra um extremo": vais contra o lado cheio (é aqui que os extremos costumam dar viragens).
 */
export type CotTradeRead = "a favor de um extremo" | "contra um extremo" | "sem extremo";

export function cotTradeRead(side: "compra" | "venda", base: CotZone, quote: CotZone): CotTradeRead {
  const longBase = side === "compra";
  const crowdedWith =
    (longBase && base === "extremo comprador") ||
    (!longBase && base === "extremo vendedor") ||
    (longBase && quote === "extremo vendedor") ||
    (!longBase && quote === "extremo comprador");
  const against =
    (longBase && base === "extremo vendedor") ||
    (!longBase && base === "extremo comprador") ||
    (longBase && quote === "extremo comprador") ||
    (!longBase && quote === "extremo vendedor");
  if (crowdedWith && !against) return "a favor de um extremo";
  if (against && !crowdedWith) return "contra um extremo";
  return "sem extremo";
}

/** Índice COT semana a semana, cada um calculado só com as semanas anteriores (sem dados do futuro). */
export function rollingCotIndex(values: number[], window = COT_WINDOW): (number | null)[] {
  return values.map((_, i) => cotIndex(values.slice(0, i + 1), window));
}
