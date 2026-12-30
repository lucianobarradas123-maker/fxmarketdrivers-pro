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
  /** Posições brutas (compras e vendas) de cada participante, para decompor as variações (D78). */
  gross: {
    spec: { long: number; short: number };
    lev: { long: number; short: number } | null;
    am: { long: number; short: number } | null;
  };
}

export type Participant = "spec" | "lev" | "am";

/** O que explicou a variação da posição líquida numa semana. */
export type FlowKind =
  | "novas compras"
  | "fecho de vendas"
  | "compras e fecho de vendas"
  | "compras superam novas vendas"
  | "novas vendas"
  | "fecho de compras"
  | "vendas e fecho de compras"
  | "vendas superam novas compras"
  | "fecho de compras e de vendas"
  | "sem alteração";

export interface WeekFlow {
  date: string;
  dNet: number; // variação da posição líquida = dLong − dShort
  dLong: number; // + compras abertas · − compras fechadas
  dShort: number; // + vendas abertas · − vendas fechadas
  kind: FlowKind;
  /** Parte da variação líquida explicada pelas compras (0–100%); o resto vem das vendas. */
  longShare: number | null;
}

/**
 * Classifica a variação: por exemplo, a líquida sobe +17 mil porque se fecharam 32 mil vendas
 * (short covering) apesar de se fecharem 15 mil compras → "fecho de vendas".
 */
export function classifyFlow(dLong: number, dShort: number): FlowKind {
  const dNet = dLong - dShort;
  if (dNet === 0 && dLong === 0) return "sem alteração";
  if (dNet > 0) {
    if (dLong > 0 && dShort < 0) return "compras e fecho de vendas";
    if (dLong > 0 && dShort > 0) return "compras superam novas vendas";
    if (dLong > 0) return "novas compras";
    return "fecho de vendas"; // dLong ≤ 0: a subida vem só do fecho de vendas
  }
  if (dNet < 0) {
    if (dShort > 0 && dLong < 0) return "vendas e fecho de compras";
    if (dShort > 0 && dLong > 0) return "vendas superam novas compras";
    if (dShort > 0) return "novas vendas";
    return "fecho de compras"; // dShort ≤ 0: a descida vem só do fecho de compras
  }
  return dLong < 0 ? "fecho de compras e de vendas" : "sem alteração";
}

/** Fluxos semanais (compras vs vendas) de um participante. */
export function weeklyFlows(weeks: CotWeek[], who: Participant): WeekFlow[] {
  const out: WeekFlow[] = [];
  for (let i = 1; i < weeks.length; i++) {
    const a = weeks[i - 1].gross[who];
    const b = weeks[i].gross[who];
    if (!a || !b) continue;
    const dLong = b.long - a.long;
    const dShort = b.short - a.short;
    const total = Math.abs(dLong) + Math.abs(dShort);
    out.push({
      date: weeks[i].date,
      dNet: dLong - dShort,
      dLong,
      dShort,
      kind: classifyFlow(dLong, dShort),
      longShare: total ? Math.round((Math.abs(dLong) / total) * 100) : null,
    });
  }
  return out;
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
  /** Variação do índice em 4 semanas (pontos); null sem histórico. */
  indexChange4w: number | null;
  lev: { net: number; index: number | null } | null;
  am: { net: number; index: number | null } | null;
  oi: number;
  /** Decomposição da última semana dos especuladores (compras vs vendas). */
  flow: WeekFlow | null;
}

export function summarizeCot(code: Currency, weeks: CotWeek[]): CotSummary | null {
  if (!weeks.length) return null;
  const last = weeks.at(-1)!;
  const prev = weeks.at(-2);
  const specIndex = cotIndex(weeks.map((w) => w.spec));
  const indexBefore = cotIndex(weeks.slice(0, -4).map((w) => w.spec));
  const levs = weeks.filter((w) => w.lev !== null).map((w) => w.lev!);
  const ams = weeks.filter((w) => w.am !== null).map((w) => w.am!);
  return {
    code,
    date: last.date,
    spec: last.spec,
    specChange: prev ? last.spec - prev.spec : 0,
    specIndex,
    zone: cotZone(specIndex),
    indexChange4w: indexBefore === null || specIndex === null ? null : specIndex - indexBefore,
    lev: last.lev === null ? null : { net: last.lev, index: cotIndex(levs) },
    am: last.am === null ? null : { net: last.am, index: cotIndex(ams) },
    oi: last.oi,
    flow: weeklyFlows(weeks.slice(-2), "spec")[0] ?? null,
  };
}

/**
 * Leitura de uma operação face ao COT. Comprar o par = comprar a base e vender a cotada.
 * "A favor de um extremo": juntas-te ao lado já cheio (ex.: comprar uma moeda em extremo comprador).
 * "Contra um extremo": vais contra o lado cheio (no teste de 2004–2026 os extremos, sozinhos, quase não anteciparam viragens).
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
