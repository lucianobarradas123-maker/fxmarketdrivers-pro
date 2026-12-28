import { describe, expect, it } from "vitest";
import { CENTRAL_BANKS } from "@/data/central-banks";
import { applyRates, parseBisCsv, rateLabel, summarizeRate } from "./rates";

/** Ficha fixa, para os testes não dependerem das taxas atuais. */
const BANKS = CENTRAL_BANKS.map((b) => (b.code === "USD" ? { ...b, rate: 3.875, lastDecision: { date: "2026-10-28", text: "Manteve" } } : b));

const CSV = `STRUCTURE,STRUCTURE_ID,ACTION,FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE,UNIT_MEASURE
dataflow,BIS:WS_CBPOL(1.0),I,D,US,2026-12-08,3.875,"Per cent, per year"
dataflow,BIS:WS_CBPOL(1.0),I,D,US,2026-12-10,4.125,"Per cent, per year"
dataflow,BIS:WS_CBPOL(1.0),I,D,US,2026-12-09,3.875,"Per cent, per year"
dataflow,BIS:WS_CBPOL(1.0),I,D,US,2026-12-11,4.125,"Per cent, per year"
dataflow,BIS:WS_CBPOL(1.0),I,D,XM,2026-12-11,2.5,"Per cent, per year"
dataflow,BIS:WS_CBPOL(1.0),I,D,XM,2026-12-12,,"Per cent, per year"`;

describe("BIS", () => {
  it("lê o CSV por nome de coluna, ordena e ignora vazios", () => {
    const s = parseBisCsv(CSV);
    expect(s.US.map((x) => x.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(s.XM).toHaveLength(1);
  });
  it("deteta a última alteração", () => {
    expect(summarizeRate(parseBisCsv(CSV).US)).toEqual({ rate: 4.125, asOf: "2026-12-11", changedOn: "2026-12-10", previous: 3.875 });
    expect(summarizeRate(parseBisCsv(CSV).XM)).toEqual({ rate: 2.5, asOf: "2026-12-11", changedOn: null, previous: null });
  });
  it("etiquetas: intervalo da Fed e depósito do BCE", () => {
    expect(rateLabel("USD", 4.125)).toBe("4,00–4,25%");
    expect(rateLabel("EUR", 2.5)).toBe("2,50% (depósito)");
    expect(rateLabel("JPY", 1.25)).toBe("1,25%");
  });
  it("aplica a taxa do BIS e atualiza a última decisão quando a taxa mudou depois dela", () => {
    const s = parseBisCsv(CSV);
    const banks = applyRates(BANKS, { USD: summarizeRate(s.US)!, EUR: summarizeRate(s.XM)! }, "2026-11-06");
    const usd = banks.find((b) => b.code === "USD")!;
    expect(usd.rate).toBe(4.125);
    expect(usd.lastDecision).toEqual({ date: "2026-12-10", text: "Subiu de 3,75–4,00% para 4,00–4,25%" });
    expect(usd.rateSource.kind).toBe("bis");
    expect(banks.find((b) => b.code === "GBP")!.rateSource.kind).toBe("manual");
  });
  it("ficha já atualizada: mantém o texto da decisão (o BIS usa a data de entrada em vigor)", () => {
    const known = BANKS.map((b) => (b.code === "USD" ? { ...b, rate: 4.125, lastDecision: { date: "2026-12-09", text: "Subiu 0,25 (12–0)" } } : b));
    const usd = applyRates(known, { USD: summarizeRate(parseBisCsv(CSV).US)! }, "2026-11-06").find((b) => b.code === "USD")!;
    expect(usd.lastDecision.text).toBe("Subiu 0,25 (12–0)");
  });
  it("dados do BIS anteriores à revisão manual não substituem a ficha", () => {
    const old = applyRates(BANKS, { USD: { rate: 5, asOf: "2026-10-01", changedOn: null, previous: null } }, "2026-11-06");
    expect(old.find((b) => b.code === "USD")!.rate).toBe(3.875);
  });
});
