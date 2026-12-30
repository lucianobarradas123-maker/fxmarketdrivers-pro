import { describe, expect, it } from "vitest";
import { applyFacts, decisionFrom, inputToRate, rateToInput } from "./facts";
import type { BankWithRate } from "./rates";

const boj: BankWithRate = {
  code: "JPY", bank: "BoJ", bankName: "", rate: 1.5, rateLabel: "1,50%", inflationTarget: 2, targetLabel: "",
  lastDecision: { date: "2026-12-18", text: "Subiu 0,25" }, nextMeeting: "2027-01-22", stance: "Neutro", reasoning: "", sources: [],
  rateSource: { kind: "manual", asOf: "2026-12-28" },
};
const FILE = "2026-12-28";

const up = { rate: 1.75, nextMeeting: "2027-03-19", editedOn: "2027-01-23", decision: { on: "2027-01-22", previousRate: 1.5 } };

describe("applyFacts", () => {
  it("sem edição, a ficha fica igual", () => expect(applyFacts(boj, null, FILE)).toBe(boj));
  it("taxa nova: etiqueta, decisão e próxima data", () => {
    const r = applyFacts(boj, up, FILE);
    expect(r).toMatchObject({ rate: 1.75, rateLabel: "1,75%", nextMeeting: "2027-03-19", rateSource: { kind: "app", asOf: "2027-01-23" } });
    expect(r.lastDecision).toEqual({ date: "2027-01-22", text: "Subiu 0,25 (registada por ti)" });
  });
  it("segunda edição compara com a taxa anterior registada, não com a da ficha", () =>
    expect(applyFacts(boj, { rate: 2, nextMeeting: "2027-04-30", editedOn: "2027-03-20", decision: { on: "2027-03-19", previousRate: 1.75 } }, FILE).lastDecision).toEqual({
      date: "2027-03-19",
      text: "Subiu 0,25 (registada por ti)",
    }));
  it("só a data mudou: taxa, origem e decisão ficam", () =>
    expect(applyFacts(boj, { rate: 1.5, nextMeeting: "2027-01-23", editedOn: "2026-12-30", decision: null }, FILE)).toMatchObject({
      nextMeeting: "2027-01-23",
      rateSource: { kind: "manual" },
      lastDecision: boj.lastDecision,
    }));
  it("reunião sem alteração de taxa = manteve", () =>
    expect(applyFacts(boj, { ...up, rate: 1.5 }, FILE)).toMatchObject({ rateSource: { kind: "manual" }, lastDecision: { date: "2027-01-22", text: "Manteve (registada por ti)" } }));
  it("BIS poucos dias depois ainda pode trazer a taxa antiga: vale a edição; passada uma semana vale o BIS", () => {
    const bis = (asOf: string) => ({ ...boj, rateSource: { kind: "bis" as const, asOf } });
    expect(applyFacts(bis("2027-01-26"), up, FILE).rate).toBe(1.75);
    expect(applyFacts(bis("2027-02-02"), up, FILE)).toMatchObject({ rate: 1.5, nextMeeting: "2027-03-19", lastDecision: boj.lastDecision });
  });
  it("ficha do código revista depois da edição prevalece", () => expect(applyFacts(boj, { ...up, editedOn: "2026-12-01" }, FILE)).toBe(boj));
});

describe("decisionFrom", () => {
  const i = { before: 1.5, after: 1.75, meetingBefore: "2027-01-22", today: "2027-01-23", sameDay: null };
  it("depois da reunião: data da reunião, com a taxa alterada ou mantida", () => {
    expect(decisionFrom(i)).toEqual({ on: "2027-01-22", previousRate: 1.5 });
    expect(decisionFrom({ ...i, after: 1.5 })).toEqual({ on: "2027-01-22", previousRate: 1.5 });
  });
  it("antes da reunião: taxa alterada = decisão hoje; taxa igual = só a data", () => {
    expect(decisionFrom({ ...i, today: "2027-01-10" })).toEqual({ on: "2027-01-10", previousRate: 1.5 });
    expect(decisionFrom({ ...i, today: "2027-01-10", after: 1.5 })).toBeNull();
  });
  it("corrigir um engano no mesmo dia mantém a decisão registada", () =>
    expect(decisionFrom({ ...i, before: 1.57, meetingBefore: "2027-03-19", sameDay: up.decision })).toEqual(up.decision));
});

describe("taxa no formulário", () => {
  it("Fed: escreve-se o limite superior, guarda-se o ponto médio", () => {
    expect(rateToInput("USD", 4.125)).toBe(4.25);
    expect(inputToRate("USD", 4.5)).toBe(4.375);
    expect(inputToRate("JPY", 1.75)).toBe(1.75);
  });
});
