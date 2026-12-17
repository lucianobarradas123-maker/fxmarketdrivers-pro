import { describe, expect, it } from "vitest";
import { currencyMonthlyReturns, currencySeasonality, isConsistent, lastFullYears, pairSeasonality, seasonalTradeRead, type MonthlyPoint } from "./seasonality";
import { USD_LEGS } from "./history";

/** 3 anos de dados em que o EUR/USD sobe 2% em todos os janeiros e fica igual nos restantes meses. */
function legs(): Record<string, MonthlyPoint[]> {
  const out: Record<string, MonthlyPoint[]> = {};
  const months: string[] = [];
  for (let y = 2021; y <= 2023; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, "0")}`);
  for (const l of Object.values(USD_LEGS)) out[l.pair] = months.map((month) => ({ month, close: 1 }));
  let v = 1;
  out["EUR/USD"] = months.map((month) => {
    if (month.endsWith("-01")) v *= 1.02;
    return { month, close: v };
  });
  return out;
}

describe("sazonalidade", () => {
  const rows = currencyMonthlyReturns(legs());
  it("retornos mensais só entre meses consecutivos", () => {
    expect(rows[0].month).toBe("2021-02");
    expect(rows).toHaveLength(35);
  });
  it("EUR/USD: janeiro sobe ~2% em 100% dos anos; outros meses 0", () => {
    const s = pairSeasonality(rows, "EUR/USD");
    expect(s[0].avg).toBeCloseTo(1.98, 1); // log(1,02)
    expect(s[0].positivePct).toBe(100);
    expect(s[0].years).toBe(2); // 2021-01 não tem mês anterior
    expect(s[5].avg).toBe(0);
  });
  it("par inverso tem o sinal oposto (USD/… derivado)", () => {
    expect(pairSeasonality(rows, "GBP/USD")[0].avg).toBe(0);
    expect(pairSeasonality(rows, "EUR/GBP")[0].avg).toBeCloseTo(1.98, 1);
  });
  it("força relativa: EUR forte em janeiro, as outras ligeiramente fracas; soma zero", () => {
    const c = currencySeasonality(rows);
    expect(c.EUR[0].avg).toBeCloseTo(1.73, 1); // 1,98 − 1,98/8
    expect(c.JPY[0].avg).toBeCloseTo(-0.25, 1);
  });
  it("só anos civis completos anteriores ao ano atual", () => {
    expect(lastFullYears(rows, 2, 2024).every((r) => r.month >= "2022-01" && r.month < "2024-01")).toBe(true);
    expect(lastFullYears(rows, 1, 2023).every((r) => r.month.startsWith("2022"))).toBe(true);
  });
  it("consistência exige ≥ 8 anos e ≥ 70% (ou ≤ 30%) na mesma direção", () => {
    expect(isConsistent({ month: 0, avg: 1, positivePct: 80, years: 15, best: 3, worst: -1 })).toBe("alta");
    expect(isConsistent({ month: 0, avg: -1, positivePct: 20, years: 15, best: 1, worst: -3 })).toBe("baixa");
    expect(isConsistent({ month: 0, avg: 1, positivePct: 60, years: 15, best: 3, worst: -1 })).toBeNull();
    expect(isConsistent({ month: 0, avg: 1, positivePct: 100, years: 5, best: 3, worst: -1 })).toBeNull();
  });
});

describe("seasonalTradeRead", () => {
  const s = (positivePct: number, years = 15) => ({ month: 11, avg: 0.5, positivePct, years, best: 1, worst: -1 });
  it("compra num mês de alta consistente = a favor; venda = contra", () => {
    expect(seasonalTradeRead("compra", s(73))).toBe("a favor");
    expect(seasonalTradeRead("venda", s(73))).toBe("contra");
  });
  it("venda num mês de baixa consistente = a favor", () => expect(seasonalTradeRead("venda", s(20))).toBe("a favor"));
  it("sem consistência ou poucos anos = sem padrão", () => {
    expect(seasonalTradeRead("compra", s(60))).toBe("sem padrão");
    expect(seasonalTradeRead("compra", s(80, 5))).toBe("sem padrão");
  });
});
