import { describe, expect, it } from "vitest";
import { CURRENCIES, EVENT_CATALOG } from "@/data/event-catalog";
import type { Currency } from "@/lib/data/types";
import { missingActual, parseValue, ruleFor, summarizeSurprises, surpriseOf } from "./surprise";

const s = (moeda: Currency, nome: string, previsao: string | null, atual: string | null) => surpriseOf({ moeda, nome, previsao, atual });

describe("parseValue", () => {
  it("lê os formatos habituais", () => {
    expect(parseValue("25.5k")).toEqual({ value: 25.5, unit: "K" });
    expect(parseValue(" −36,4 K")).toEqual({ value: -36.4, unit: "K" });
    expect(parseValue("0,3%")).toEqual({ value: 0.3, unit: "%" });
    expect(parseValue("48.1")).toEqual({ value: 48.1, unit: "" });
  });
  it("recusa o que não é um número simples", () => {
    for (const x of [null, "", "n/d", "4–4,25%", "1.2.3"]) expect(parseValue(x)).toBeNull();
  });
});

describe("surpriseOf (casos reais do calendário)", () => {
  it("inflação acima do esperado = a favor", () => expect(s("USD", "IPC (inflação)", "0.3%", "0.4")).toEqual({ diff: "+0,1 p.p.", read: "a favor", level: "clara" }));
  it("mais desemprego = contra; menos = a favor", () => {
    expect(s("AUD", "Unemployment Rate", "4.7%", "4.9%")).toEqual({ diff: "+0,2 p.p.", read: "contra", level: "forte" });
    expect(s("USD", "Taxa de desemprego", "4.2%", "4.1%")!.read).toBe("a favor");
  });
  it("evento de emprego com duas medidas: distingue empregos (K) de taxa (%)", () => {
    const n = "Emprego (variação e taxa de desemprego)";
    expect(s("AUD", n, "25.5k", "-43.5k")).toEqual({ diff: "−69K", read: "contra", level: "forte" });
    expect(s("CAD", n, "6.5%", "6.7%")!.read).toBe("contra");
    expect(s("NZD", "Emprego trimestral", "0.2%", "0.5%")!.read).toBe("a favor");
  });
  it("pedidos de subsídio lêem-se ao contrário", () => expect(s("USD", "Unemployment Claims", "198k", "203k")).toEqual({ diff: "+5K", read: "contra", level: "ligeira" }));
  it("NFP 100 mil acima = a favor, clara", () => expect(s("USD", "Payroll não-agrícola (NFP)", "65k", "165k")).toEqual({ diff: "+100K", read: "a favor", level: "clara" }));
  it("igual ao esperado = em linha", () => expect(s("GBP", "Decisão de juros (BoE)", "4.00%", "4.00%")!.read).toBe("em linha"));
  it("sem previsão, sem valor real ou unidades diferentes = null", () => {
    expect(s("GBP", "Discurso do governador do BoE", null, "3.6%")).toBeNull();
    expect(s("USD", "PIB", "2%", null)).toBeNull();
    expect(s("USD", "Payroll não-agrícola (NFP)", "150K", "165")).toBeNull();
  });
  it("tipo desconhecido mostra a diferença sem dizer a favor/contra", () => expect(s("USD", "Trade Balance", "1.0B", "2.0B")).toEqual({ diff: "+1B", read: "sem leitura", level: null }));
});

describe("catálogo", () => {
  it("todos os dados e decisões da lista têm leitura", () => {
    for (const c of CURRENCIES)
      for (const e of EVENT_CATALOG[c].filter((x) => x.kind !== "discurso" && x.kind !== "politica" && !/Conferência/.test(x.name)))
        expect(ruleFor(e.name, c, { value: 1, unit: /Payroll|subsídio/.test(e.name) ? "K" : "%" }), `${c} ${e.name}`).not.toBeNull();
  });
});

describe("resumos", () => {
  const ev = (id: string, d: string, moeda: Currency, nome: string, previsao: string | null, atual: string | null) => ({ id, data_hora: d, moeda, nome, previsao, atual });
  it("conta por moeda, mais recentes primeiro, sem os que não têm leitura", () => {
    const r = summarizeSurprises([
      ev("1", "2026-11-06T13:30:00Z", "USD", "NFP", "65k", "165k"),
      ev("2", "2026-11-19T14:30:00Z", "USD", "Unemployment Claims", "198k", "203k"),
      ev("3", "2026-11-20T14:30:00Z", "USD", "Trade Balance", "1B", "2B"),
    ]);
    expect(r.USD).toMatchObject({ favor: 1, against: 1, inline: 0 });
    expect(r.USD!.items.map((i) => i.id)).toEqual(["2", "1"]);
    expect(r.EUR).toBeUndefined();
  });
  it("falta o valor real só depois de sair e se houver previsão", () => {
    const now = Date.parse("2026-12-28T12:00:00Z");
    const e = { data_hora: "2026-12-28T10:00:00Z", previsao: "0.3%", atual: null };
    expect(missingActual(e, now)).toBe(true);
    expect(missingActual({ ...e, previsao: null }, now)).toBe(false);
    expect(missingActual({ ...e, atual: "0.2%" }, now)).toBe(false);
    expect(missingActual({ ...e, data_hora: "2026-12-29T10:00:00Z" }, now)).toBe(false);
  });
});
