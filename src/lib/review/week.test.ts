import { describe, expect, it } from "vitest";
import { addDays, tradesOfWeek, weekStart } from "./week";

describe("weekStart", () => {
  it("quarta 16/12/2026 → segunda 14/12", () => expect(weekStart("2026-12-16T10:00:00Z")).toBe("2026-12-14"));
  it("domingo 20/12 23h30 Lisboa ainda é a mesma semana", () => expect(weekStart("2026-12-20T23:30:00Z")).toBe("2026-12-14"));
  it("segunda 21/12 00h30 de verão (Lisboa = UTC+1) já é a semana seguinte", () => expect(weekStart("2026-07-19T23:30:00Z")).toBe("2026-07-20"));
  it("addDays atravessa o mês", () => expect(addDays("2026-12-28", 6)).toBe("2027-01-03"));
});

describe("tradesOfWeek", () => {
  it("inclui operações abertas ou fechadas na semana", () => {
    const t = [
      { aberta_em: "2026-12-15T09:00:00Z", fechada_em: null },
      { aberta_em: "2026-12-10T09:00:00Z", fechada_em: "2026-12-14T09:00:00Z" },
      { aberta_em: "2026-12-01T09:00:00Z", fechada_em: "2026-12-02T09:00:00Z" },
    ];
    expect(tradesOfWeek(t, "2026-12-14")).toHaveLength(2);
  });
});
