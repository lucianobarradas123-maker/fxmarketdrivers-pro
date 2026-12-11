import { describe, expect, it } from "vitest";
import { classifyFlow, cotIndex, cotTradeRead, cotZone, rollingCotIndex, summarizeCot, weeklyFlows, type CotWeek } from "./cot";

describe("índice COT", () => {
  const ramp = Array.from({ length: 160 }, (_, i) => i * 100); // posição a subir sempre
  it("máximo da janela → 100; mínimo → 0", () => {
    expect(cotIndex(ramp)).toBe(100);
    expect(cotIndex([...ramp].reverse())).toBe(0);
  });
  it("usa só as últimas 156 semanas", () => {
    const v = [999_999, ...Array.from({ length: 156 }, (_, i) => (i % 2 ? 0 : 100))];
    expect(cotIndex(v)).toBe(0); // o pico antigo fica fora da janela
  });
  it("pouco histórico → indefinido", () => expect(cotIndex([1, 2, 3])).toBeNull());
  it("zonas de extremo a 10/90", () => {
    expect(cotZone(5)).toBe("extremo vendedor");
    expect(cotZone(90)).toBe("extremo comprador");
    expect(cotZone(50)).toBe("normal");
    expect(cotZone(null)).toBe("normal");
  });
});

describe("resumo semanal", () => {
  it("posição, variação semanal e detalhe TFF", () => {
    const weeks: CotWeek[] = Array.from({ length: 30 }, (_, i) => ({
      date: `w${i}`,
      spec: -i * 1000,
      lev: i * 10,
      am: null,
      oi: 500_000,
      gross: { spec: { long: 50_000, short: 50_000 + i * 1000 }, lev: null, am: null },
    }));
    const s = summarizeCot("AUD", weeks)!;
    expect(s.spec).toBe(-29000);
    expect(s.specChange).toBe(-1000);
    expect(s.zone).toBe("extremo vendedor");
    expect(s.lev).toEqual({ net: 290, index: 100 });
    expect(s.am).toBeNull();
    expect(s.flow).toMatchObject({ dNet: -1000, dLong: 0, dShort: 1000, kind: "novas vendas" });
  });
});

describe("leitura da operação face ao COT", () => {
  it("vender AUD/USD com AUD em extremo vendedor = a favor do extremo (lado cheio)", () => {
    expect(cotTradeRead("venda", "extremo vendedor", "normal")).toBe("a favor de um extremo");
  });
  it("comprar AUD/USD com AUD em extremo vendedor = contra o extremo", () => {
    expect(cotTradeRead("compra", "extremo vendedor", "normal")).toBe("contra um extremo");
  });
  it("cotada também conta: comprar EUR/JPY com JPY em extremo comprador = contra o extremo", () => {
    expect(cotTradeRead("compra", "normal", "extremo comprador")).toBe("contra um extremo");
  });
  it("sinais opostos anulam-se", () => {
    expect(cotTradeRead("compra", "extremo comprador", "extremo comprador")).toBe("sem extremo");
  });
});

describe("índice COT ao longo do tempo", () => {
  it("cada semana só usa o passado", () => {
    const v = Array.from({ length: 40 }, (_, i) => i); // sempre a subir
    const r = rollingCotIndex(v);
    expect(r[10]).toBeNull(); // menos de 26 semanas
    expect(r[30]).toBe(100); // em cada semana, é o máximo até então
  });
});

describe("compras vs vendas (o que mexeu a posição líquida)", () => {
  // Casos reais (especuladores, semana de 1/12/2026)
  it("AUD: líquida +17 447 por fecho de 32 499 vendas, apesar de 15 052 compras fechadas → fecho de vendas", () => {
    expect(classifyFlow(-15_052, -32_499)).toBe("fecho de vendas");
  });
  it("JPY: líquida −49 103 sobretudo por fecho de compras (com algumas vendas novas) → vendas e fecho de compras", () => {
    expect(classifyFlow(-42_021, 7_082)).toBe("vendas e fecho de compras");
  });
  it("outros casos", () => {
    expect(classifyFlow(10_000, 0)).toBe("novas compras");
    expect(classifyFlow(10_000, -5_000)).toBe("compras e fecho de vendas");
    expect(classifyFlow(10_000, 4_000)).toBe("compras superam novas vendas");
    expect(classifyFlow(0, 8_000)).toBe("novas vendas");
    expect(classifyFlow(-6_000, 0)).toBe("fecho de compras");
    expect(classifyFlow(3_000, 9_000)).toBe("vendas superam novas compras");
    expect(classifyFlow(-5_000, -5_000)).toBe("fecho de compras e de vendas");
    expect(classifyFlow(0, 0)).toBe("sem alteração");
  });
  it("fluxos semanais e peso das compras na variação", () => {
    const w = (i: number, long: number, short: number): CotWeek => ({ date: `w${i}`, spec: long - short, lev: null, am: null, oi: 0, gross: { spec: { long, short }, lev: null, am: null } });
    const f = weeklyFlows([w(0, 100, 50), w(1, 130, 40)], "spec");
    expect(f).toEqual([{ date: "w1", dNet: 40, dLong: 30, dShort: -10, kind: "compras e fecho de vendas", longShare: 75 }]);
    expect(weeklyFlows([w(0, 1, 1), w(1, 2, 2)], "lev")).toEqual([]); // sem dados TFF
  });
});
