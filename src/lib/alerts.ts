/**
 * Alertas dentro da app (D82) — funções puras, testadas em alerts.test.ts.
 * Os alertas são calculados na hora a partir dos dados; cada um tem uma chave estável para se saber se já foi visto.
 */
import type { Currency } from "@/lib/data/types";
import { cotZone, rollingCotIndex, type CotWeek } from "@/lib/cot";
import { CURRENCIES_ORDER } from "@/lib/history";
import { PAIRS } from "@/lib/pairs";
import { RETAIL_EXTREME, type RetailPair } from "@/lib/retail";

export type AlertKind = "cot" | "retalho" | "macro";

export interface Alert {
  key: string;
  kind: AlertKind;
  title: string;
  detail: string;
  since: string; // AAAA-MM-DD (início da situação)
  href: string;
  tone: "up" | "down" | "neutral";
}

/** Mudança mínima na força macro (pontos, de −3 a +3) entre dois dias registados. */
export const MACRO_CHANGE = 1;

/** COT: moedas em extremo; a chave usa a semana em que o extremo começou (não repete enquanto durar). */
export function cotAlerts(weeks: Partial<Record<Currency, CotWeek[]>>): Alert[] {
  const out: Alert[] = [];
  for (const c of CURRENCIES_ORDER) {
    const w = weeks[c];
    if (!w?.length) continue;
    const idx = rollingCotIndex(w.map((x) => x.spec));
    const zone = cotZone(idx.at(-1) ?? null);
    if (zone === "normal") continue;
    let start = w.length - 1;
    while (start > 0 && cotZone(idx[start - 1]) === zone) start--;
    const weeksIn = w.length - start;
    out.push({
      key: `cot:${c}:${zone}:${w[start].date}`,
      kind: "cot",
      title: `${c}: COT em ${zone} (${idx.at(-1)})`,
      detail: `Especuladores no ${zone === "extremo comprador" ? "máximo" : "mínimo"} de 3 anos${weeksIn > 1 ? ` há ${weeksIn} semanas` : " (nova esta semana)"}. Lado cheio: contexto, não sinal de viragem.`,
      since: w[start].date,
      href: `/historico?vista=cot&moedas=${c}`,
      tone: zone === "extremo comprador" ? "down" : "up",
    });
  }
  return out;
}

/** Retalho: pares (majors e minors) com ≥ 70% de um lado. A chave muda por semana para lembrar extremos persistentes. */
export function retailAlerts(pairs: Record<string, RetailPair>, week: string): Alert[] {
  return PAIRS.flatMap((p) => {
    const r = pairs[p];
    if (!r) return [];
    const long = r.longPct >= RETAIL_EXTREME;
    const short = r.shortPct >= RETAIL_EXTREME;
    if (!long && !short) return [];
    const majority = long ? "compra" : "venda";
    const pct = long ? r.longPct : r.shortPct;
    return [
      {
        key: `retalho:${p}:${majority}:${week}`,
        kind: "retalho" as const,
        title: `${p}: ${pct}% do retalho em ${majority}`,
        detail: `Extremo do retalho. Contrário: ${long ? "venda" : "compra"} (confirma com macro e técnica).`,
        since: week,
        href: `/pre-operacao?par=${encodeURIComponent(p)}`,
        tone: long ? ("down" as const) : ("up" as const),
      },
    ];
  });
}

export interface StrengthRow {
  dia: string;
  moeda: Currency;
  total: number;
}

/**
 * Força macro: compara o último dia registado com o anterior.
 * Alerta quando uma moeda muda ≥ 1 ponto ou quando o par de maior divergência muda.
 */
export function macroAlerts(rows: StrengthRow[]): Alert[] {
  const days = [...new Set(rows.map((r) => r.dia))].sort();
  if (days.length < 2) return [];
  const [prev, last] = days.slice(-2);
  const at = (d: string) => Object.fromEntries(rows.filter((r) => r.dia === d).map((r) => [r.moeda, r.total])) as Partial<Record<Currency, number>>;
  const a = at(prev);
  const b = at(last);
  const out: Alert[] = [];
  for (const c of CURRENCIES_ORDER) {
    if (a[c] === undefined || b[c] === undefined) continue;
    const d = Math.round((b[c]! - a[c]!) * 10) / 10;
    if (Math.abs(d) < MACRO_CHANGE) continue;
    out.push({
      key: `macro:${c}:${last}`,
      kind: "macro",
      title: `${c}: força macro ${d > 0 ? "subiu" : "desceu"} ${Math.abs(d).toFixed(1).replace(".", ",")} pontos`,
      detail: `De ${fmt(a[c]!)} para ${fmt(b[c]!)} (${prev} → ${last}). Vê o que mudou: dados, banco central ou sentimento de risco.`,
      since: last,
      href: `/historico?vista=moedas&moedas=${c}`,
      tone: d > 0 ? "up" : "down",
    });
  }
  const topA = topPair(a);
  const topB = topPair(b);
  if (topA && topB && topA.pair !== topB.pair) {
    out.push({
      key: `topo:${topB.pair}:${last}`,
      kind: "macro",
      title: `Novo par de maior divergência: ${topB.pair}`,
      detail: `Divergência ${fmt(topB.div)} (antes: ${topA.pair}, ${fmt(topA.div)}).`,
      since: last,
      href: `/pre-operacao?par=${encodeURIComponent(topB.pair)}`,
      tone: "neutral",
    });
  }
  return out;
}

function fmt(v: number) {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")}`;
}

/** Par (na ordem padrão base/cotada) com a maior divergência de força em valor absoluto. */
function topPair(t: Partial<Record<Currency, number>>): { pair: string; div: number } | null {
  let best: { pair: string; div: number } | null = null;
  for (const p of PAIRS) {
    const [x, y] = p.split("/") as [Currency, Currency];
    if (t[x] === undefined || t[y] === undefined) continue;
    const div = Math.round((t[x]! - t[y]!) * 10) / 10;
    if (!best || Math.abs(div) > Math.abs(best.div)) best = { pair: p, div };
  }
  return best;
}
