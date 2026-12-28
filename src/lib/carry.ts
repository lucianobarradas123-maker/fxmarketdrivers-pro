/**
 * Swap estimado de um par (D86) — função pura, testada em carry.test.ts.
 * Quem compra BASE/COTADA recebe o juro da base e paga o da cotada (ao contrário na venda).
 * É uma estimativa pelas taxas dos bancos centrais: NÃO inclui a margem da corretora, que piora sempre o valor.
 */
import { pipSize } from "@/lib/risk";

export interface Carry {
  /** Diferencial a favor (+) ou contra (−) da operação, em % ao ano. */
  pctYear: number;
  /** Equivalente em pips por noite. */
  pipsNight: number;
  read: "a favor" | "contra" | "neutro";
}

/** Abaixo disto (% ao ano) o swap pesa pouco e a margem da corretora costuma anulá-lo. */
export const CARRY_MIN = 0.5;

/** Arredonda a 2 casas de forma simétrica: comprar e vender dão o mesmo valor com sinal contrário. */
const round2 = (v: number) => (Math.sign(v) * Math.round(Math.abs(v) * 100)) / 100 || 0;

export function carryOf(i: { pair: string; side: "compra" | "venda"; price: number; baseRate: number; quoteRate: number }): Carry {
  const diff = (i.baseRate - i.quoteRate) * (i.side === "compra" ? 1 : -1);
  const pips = (i.price * diff) / 100 / 365 / pipSize(i.pair);
  return {
    pctYear: round2(diff),
    pipsNight: round2(pips),
    read: diff >= CARRY_MIN ? "a favor" : diff <= -CARRY_MIN ? "contra" : "neutro",
  };
}
