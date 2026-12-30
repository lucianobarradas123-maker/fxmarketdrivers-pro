/**
 * Movimento esticado (D93) — funções puras, testadas em stretch.test.ts.
 * Junta o que o par já andou em 4 semanas com a entrada recente dos especuladores (COT) do mesmo lado.
 * Teste semanal 2004–2026, 28 pares (docs/REVISAO-MACRO.md): seguir o movimento acertou, 2 semanas depois,
 * 36% no nível "forte", 42% no "moderado" e cerca de 48% nos restantes. Serve para evitar entrar tarde, não para inverter.
 */
import type { Bar } from "@/lib/risk";

const DAYS = 20; // 4 semanas de dias úteis
const STEP = 5; // uma amostra por semana
const SAMPLES = 52; // comparação com o último ano

/** Barras diárias necessárias para medir o movimento. */
export const STRETCH_BARS = SAMPLES * STEP + DAYS + 1;

/** Variação das últimas 4 semanas, em múltiplos do movimento habitual de 4 semanas do último ano; null se faltar histórico. */
export function moveSize(bars: Pick<Bar, "close">[]): { pct: number; size: number } | null {
  if (bars.length < STRETCH_BARS) return null;
  const change = (end: number) => Math.log(bars[end].close / bars[end - DAYS].close);
  const last = bars.length - 1;
  let sum = 0;
  for (let k = 1; k <= SAMPLES; k++) sum += change(last - k * STEP) ** 2;
  const usual = Math.sqrt(sum / SAMPLES);
  if (!(usual > 0)) return null;
  const now = change(last);
  return { pct: Math.round((Math.exp(now) - 1) * 1000) / 10, size: Math.round((now / usual) * 10) / 10 };
}

export const MOVE_NOTABLE = 1;
export const MOVE_LARGE = 2;
/** Entrada rápida dos especuladores: 40 pontos de índice COT em 4 semanas, somando os dois lados do par. */
export const COT_RUSH = 40;

export interface Stretch {
  direction: "subida" | "descida";
  level: "forte" | "moderado" | null;
  pct: number;
  size: number;
  /** Variação do índice COT em 4 semanas no sentido do movimento (negativa = especuladores contra); null = sem dados. */
  cotChange: number | null;
}

/** @param base,quote variação do índice COT de cada moeda em 4 semanas. */
export function stretchOf(bars: Pick<Bar, "close">[], base: number | null, quote: number | null): Stretch | null {
  const m = moveSize(bars);
  if (!m) return null;
  const up = m.size >= 0;
  const cotChange = base === null || quote === null ? null : (base - quote) * (up ? 1 : -1) || 0;
  const abs = Math.abs(m.size);
  const level =
    abs >= MOVE_NOTABLE && cotChange !== null && cotChange >= COT_RUSH
      ? "forte"
      : abs >= MOVE_LARGE && (cotChange === null || cotChange >= 0)
        ? "moderado"
        : null;
  return { direction: up ? "subida" : "descida", level, pct: m.pct, size: m.size, cotChange };
}

export type StretchRead = "a seguir" | "contra" | "sem movimento esticado";

/** A operação segue um movimento já esticado? */
export function stretchTradeRead(side: "compra" | "venda", s: Stretch): StretchRead {
  if (!s.level) return "sem movimento esticado";
  return (s.direction === "subida") === (side === "compra") ? "a seguir" : "contra";
}
