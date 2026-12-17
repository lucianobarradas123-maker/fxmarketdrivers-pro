/**
 * Revisão semanal do diário (D81) — funções puras, testadas em week.test.ts.
 * Semana = segunda a domingo, hora de Lisboa.
 */
import type { Trade } from "@/lib/journal-data";

/** Segunda-feira (AAAA-MM-DD, Lisboa) da semana que contém `iso`. */
export function weekStart(iso: string): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(iso)); // AAAA-MM-DD
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Operações da semana: abertas ou fechadas entre segunda e domingo. */
export function tradesOfWeek<T extends Pick<Trade, "aberta_em" | "fechada_em">>(trades: T[], monday: string): T[] {
  const inWeek = (iso: string | null) => !!iso && weekStart(iso) === monday;
  return trades.filter((t) => inWeek(t.aberta_em) || inWeek(t.fechada_em));
}

/** Texto compacto de uma operação para a IA (sem dados pessoais nem saldo). */
export function tradeForAi(t: Trade): Record<string, unknown> {
  return {
    par: t.par,
    direcao: t.direcao,
    estado: t.estado,
    aberta: t.aberta_em.slice(0, 16),
    fechada: t.fechada_em?.slice(0, 16) ?? null,
    estrategia: t.estrategia,
    emocao: t.emocao,
    motivo: t.motivo,
    stop_pips: t.stop_pips,
    alvo_pips: t.alvo_pips,
    resultado_r: t.resultado_r,
    resultado_pips: t.resultado_pips,
    seguiu_plano: t.seguiu_plano,
    licoes: t.licoes,
    contexto_entrada: t.contexto,
    checklist: t.checklist.map((c) => `${c.status}: ${c.label}`),
  };
}
