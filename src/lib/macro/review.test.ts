import { describe, expect, it } from "vitest";
import { pendingReview } from "./review";

const b = { reviewedAt: "2026-11-06", lastDecision: { date: "2026-12-09" }, nextMeeting: "2027-01-27" };

describe("pendingReview", () => {
  it("decisão conhecida depois da revisão → por rever", () => expect(pendingReview(b, "2026-12-28")).toEqual({ meeting: "2026-12-09", resultKnown: true }));
  it("revista no dia da decisão ou depois → em dia", () => {
    expect(pendingReview({ ...b, reviewedAt: "2026-12-09" }, "2026-12-28")).toBeNull();
    expect(pendingReview({ ...b, reviewedAt: "2026-12-28" }, "2027-01-26")).toBeNull();
  });
  it("chegou o dia da reunião seguinte → por rever, resultado por confirmar", () =>
    expect(pendingReview({ ...b, reviewedAt: "2026-12-28" }, "2027-01-27")).toEqual({ meeting: "2027-01-27", resultKnown: false }));
  it("revista depois dessa reunião → em dia, mesmo com a ficha por atualizar", () => expect(pendingReview({ ...b, reviewedAt: "2027-01-28" }, "2027-02-01")).toBeNull());
});
