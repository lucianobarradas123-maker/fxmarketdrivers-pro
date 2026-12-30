import { describe, expect, it } from "vitest";
import { moveSize, STRETCH_BARS, stretchOf, stretchTradeRead } from "./stretch";

/** Oscila ±1% entre blocos de 20 dias (movimento habitual = 1%) e termina com um movimento de `last`. */
function series(last: number, n = STRETCH_BARS + 40) {
  const logs: number[] = Array.from({ length: n }, (_, i) => (Math.floor(i / 20) % 2 ? 0.01 : 0));
  const base = logs[n - 21];
  for (let i = 0; i < 20; i++) logs[n - 20 + i] = base + (last * (i + 1)) / 20;
  return logs.map((l) => ({ close: Math.exp(l) }));
}

describe("moveSize", () => {
  it("mede o movimento de 4 semanas face ao habitual", () => {
    const m = moveSize(series(0.02))!;
    expect(m.pct).toBe(2);
    expect(m.size).toBeGreaterThan(1.7);
    expect(moveSize(series(-0.02))).toMatchObject({ pct: -2 });
    expect(moveSize(series(-0.02))!.size).toBeLessThan(-1.7);
  });
  it("sem histórico suficiente ou sem variação = null", () => {
    expect(moveSize(series(0.02).slice(-STRETCH_BARS + 1))).toBeNull();
    expect(moveSize(Array.from({ length: STRETCH_BARS }, () => ({ close: 1 })))).toBeNull();
  });
});

describe("stretchOf", () => {
  const big = series(0.03);
  const mid = series(0.015);
  it("movimento notável + especuladores a entrar depressa do mesmo lado = forte", () => {
    expect(stretchOf(mid, 30, -15)).toMatchObject({ level: "forte", direction: "subida", cotChange: 45 });
    expect(stretchOf(series(-0.015), -30, 15)).toMatchObject({ level: "forte", direction: "descida", cotChange: 45 });
  });
  it("movimento muito grande sem corrida no COT = moderado; também sem dados do COT", () => {
    expect(stretchOf(big, 5, 0)!.level).toBe("moderado");
    expect(stretchOf(big, null, 10)).toMatchObject({ level: "moderado", cotChange: null });
  });
  it("especuladores contra, ou movimento normal = sem aviso", () => {
    expect(stretchOf(big, -10, 0)!.level).toBeNull();
    expect(stretchOf(mid, 10, 0)!.level).toBeNull();
    expect(stretchOf(series(0.003), 60, 0)!.level).toBeNull();
  });
  it("leitura da operação", () => {
    const up = stretchOf(big, 5, 0)!;
    expect(stretchTradeRead("compra", up)).toBe("a seguir");
    expect(stretchTradeRead("venda", up)).toBe("contra");
    expect(stretchTradeRead("compra", stretchOf(mid, 10, 0)!)).toBe("sem movimento esticado");
  });
});
