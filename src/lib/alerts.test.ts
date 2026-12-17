import { describe, expect, it } from "vitest";
import { cotAlerts, macroAlerts, retailAlerts } from "./alerts";
import type { CotWeek } from "./cot";

const week = (i: number, spec: number): CotWeek => ({
  date: `2026-${String(1 + Math.floor(i / 4)).padStart(2, "0")}-${String(1 + (i % 4) * 7).padStart(2, "0")}`,
  spec,
  lev: null,
  am: null,
  oi: 1,
  gross: { spec: { long: 0, short: 0 }, lev: null, am: null },
});

describe("cotAlerts", () => {
  it("alerta quando a última semana está no máximo; a chave fica fixa enquanto o extremo durar", () => {
    const base = Array.from({ length: 40 }, (_, i) => week(i, i % 2 ? 100 : -100));
    const w1 = [...base, week(40, 500)];
    const w2 = [...w1, week(41, 600)];
    const a1 = cotAlerts({ JPY: w1 });
    const a2 = cotAlerts({ JPY: w2 });
    expect(a1).toHaveLength(1);
    expect(a1[0].title).toContain("extremo comprador");
    expect(a2[0].key).toBe(a1[0].key);
  });
  it("sem alerta fora dos extremos", () => {
    expect(cotAlerts({ EUR: [...Array.from({ length: 40 }, (_, i) => week(i, i % 2 ? 100 : -100)), week(40, 0)] })).toHaveLength(0);
  });
});

describe("retailAlerts", () => {
  it("só pares com ≥ 70% de um lado", () => {
    const a = retailAlerts(
      {
        "EUR/USD": { pair: "EUR/USD", longPct: 75, shortPct: 25, positions: null },
        "GBP/USD": { pair: "GBP/USD", longPct: 60, shortPct: 40, positions: null },
        "USD/JPY": { pair: "USD/JPY", longPct: 20, shortPct: 80, positions: null },
      },
      "2026-12-14",
    );
    expect(a.map((x) => x.key)).toEqual(["retalho:EUR/USD:compra:2026-12-14", "retalho:USD/JPY:venda:2026-12-14"]);
  });
});

describe("macroAlerts", () => {
  const day = (dia: string, t: Record<string, number>) => Object.entries(t).map(([moeda, total]) => ({ dia, moeda: moeda as "USD", total }));
  it("mudança ≥ 1 ponto e novo par de maior divergência", () => {
    const rows = [...day("2026-12-15", { USD: 1, EUR: -1.5, JPY: 0.5 }), ...day("2026-12-16", { USD: 0, EUR: -1.5, JPY: 1.6 })];
    const a = macroAlerts(rows);
    expect(a.map((x) => x.key)).toEqual(["macro:USD:2026-12-16", "macro:JPY:2026-12-16", "topo:EUR/JPY:2026-12-16"]);
  });
  it("só um dia registado → sem alertas", () => expect(macroAlerts(day("2026-12-16", { USD: 1 }))).toHaveLength(0));
});
