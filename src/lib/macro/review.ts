/** Leituras por rever (D87) — função pura, testada em review.test.ts. */
export interface PendingReview {
  /** Data da reunião posterior à última revisão da leitura (AAAA-MM-DD). */
  meeting: string;
  /** false = a ficha ainda não tem o resultado dessa reunião (a taxa mostrada também pode estar desatualizada). */
  resultKnown: boolean;
}

/** Houve reunião do banco central depois da última revisão da leitura? Rever no próprio dia conta como revisto. */
export function pendingReview(b: { reviewedAt: string; lastDecision: { date: string }; nextMeeting: string }, today: string): PendingReview | null {
  if (b.nextMeeting <= today) return b.reviewedAt < b.nextMeeting ? { meeting: b.nextMeeting, resultKnown: false } : null;
  return b.reviewedAt < b.lastDecision.date ? { meeting: b.lastDecision.date, resultKnown: true } : null;
}
