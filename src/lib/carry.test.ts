import { describe, expect, it } from "vitest";
import { carryOf } from "./carry";

describe("carryOf", () => {
  const eurusd = { pair: "EUR/USD", price: 1.17, baseRate: 2.75, quoteRate: 4.125 };
  it("comprar a moeda de juro mais baixo paga swap; vender recebe o simétrico", () => {
    // 1,17 × −1,375% ÷ 365 = −0,0000441 → −0,44 pips
    expect(carryOf({ ...eurusd, side: "compra" })).toEqual({ pctYear: -1.38, pipsNight: -0.44, read: "contra" });
    expect(carryOf({ ...eurusd, side: "venda" }).pipsNight).toBe(0.44);
  });
  it("pares com JPY usam pips de 0,01", () => {
    // 160 × 4,125% ÷ 365 = 0,01808 → 1,81 pips
    expect(carryOf({ pair: "USD/JPY", side: "compra", price: 160, baseRate: 4.125, quoteRate: 0 })).toEqual({ pctYear: 4.13, pipsNight: 1.81, read: "a favor" });
  });
  it("diferença pequena ou nula = neutro", () => {
    expect(carryOf({ pair: "USD/CAD", side: "venda", price: 1.4, baseRate: 2.75, quoteRate: 2.5 }).read).toBe("neutro");
    expect(Object.is(carryOf({ pair: "EUR/CAD", side: "venda", price: 1.6, baseRate: 2.75, quoteRate: 2.75 }).pctYear, 0)).toBe(true);
  });
});
