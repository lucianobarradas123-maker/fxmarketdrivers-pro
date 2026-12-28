/**
 * Fichas dos bancos centrais — dados INSERIDOS MANUALMENTE (D11, D24).
 * Rever após cada reunião. Leituras confirmadas pelo utilizador em 06/11/2026.
 * Ver docs/BANCOS-CENTRAIS.md para o histórico e a justificação.
 */
import type { BankStance, Currency } from "@/lib/data/types";

export interface CentralBank {
  code: Currency;
  bank: string;
  bankName: string;
  /** Taxa de referência em % (ponto médio no caso de um intervalo). */
  rate: number;
  rateLabel: string;
  /** Meta de inflação em % (ponto médio no caso de um intervalo). */
  inflationTarget: number;
  targetLabel: string;
  lastDecision: { date: string; text: string };
  nextMeeting: string;
  /** Revisão desta leitura, se posterior a BANKS_REVIEWED_AT. */
  reviewedAt?: string;
  stance: BankStance;
  reasoning: string;
  sources: { label: string; url: string }[];
}

/** Revisão das LEITURAS (postura e justificação), confirmada pelo utilizador. */
export const BANKS_REVIEWED_AT = "2026-11-06";
/** Revisão dos FACTOS (taxa, última decisão, próxima reunião), confirmados nas fontes de cada ficha. */
export const RATES_REVIEWED_AT = "2026-12-28";

export const CENTRAL_BANKS: CentralBank[] = [
  {
    code: "USD",
    bank: "Fed",
    bankName: "Reserva Federal dos EUA",
    rate: 4.125,
    rateLabel: "4,00–4,25%",
    inflationTarget: 2,
    targetLabel: "2%",
    lastDecision: { date: "2026-12-09", text: "Subiu 0,25 (12–0)" },
    nextMeeting: "2027-01-27",
    stance: "Restritivo",
    reasoning: "Subiu em setembro; os dissidentes querem subir mais e o mercado espera nova subida.",
    sources: [{ label: "Advisor Perspectives, 09/12/2026", url: "https://www.advisorperspectives.com/dshort/updates/2026/12/09/feds-interest-rate-decision-december-9-2026" }],
  },
  {
    code: "EUR",
    bank: "BCE",
    bankName: "Banco Central Europeu",
    rate: 2.75,
    rateLabel: "2,75% (depósito)",
    inflationTarget: 2,
    targetLabel: "2%",
    lastDecision: { date: "2026-12-17", text: "Subiu 0,25" },
    nextMeeting: "2027-02-04",
    stance: "Lig. restritivo",
    reasoning: "Subiu em setembro; inflação de 3,8%; pausa sem fechar a porta a novas subidas.",
    sources: [{ label: "Babypips, 17/12/2026", url: "https://www.babypips.com/news/headline-ecb-rate-decision-december-2026-rate-hike-lagarde" }],
  },
  {
    code: "GBP",
    bank: "BoE",
    bankName: "Banco de Inglaterra",
    rate: 4,
    rateLabel: "4,00%",
    inflationTarget: 2,
    targetLabel: "2%",
    lastDecision: { date: "2026-12-17", text: "Manteve (5–4; quatro votos por subir), contra o esperado" },
    nextMeeting: "2027-02-04",
    reviewedAt: "2026-12-28",
    stance: "Lig. restritivo",
    reasoning: "Manteve por 5–4 quando se esperava uma subida; quatro membros queriam subir e fevereiro continua em aberto.",
    sources: [{ label: "Bank of England, dez. 2026", url: "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026/december-2026" }],
  },
  {
    code: "JPY",
    bank: "BoJ",
    bankName: "Banco do Japão",
    rate: 1.5,
    rateLabel: "1,50%",
    inflationTarget: 2,
    targetLabel: "2%",
    lastDecision: { date: "2026-12-18", text: "Subiu 0,25 (7–2; dois votos por manter)" },
    nextMeeting: "2027-01-22",
    stance: "Lig. restritivo",
    reasoning: "Duas subidas em 2026 e indica que continuará a subir a taxa.",
    sources: [{ label: "Babypips, 18/12/2026", url: "https://www.babypips.com/news/headline-boj-hiked-150-ueda-mum-future-tightening-2026-12-18" }],
  },
  {
    code: "CHF",
    bank: "SNB",
    bankName: "Banco Nacional Suíço",
    rate: 0,
    rateLabel: "0,00%",
    inflationTarget: 1,
    targetLabel: "0–2%",
    lastDecision: { date: "2026-12-10", text: "Manteve" },
    nextMeeting: "2027-03-18",
    stance: "Lig. expansionista",
    reasoning: "Prevê 0% em todo o horizonte e admite intervir no câmbio; o mais brando face aos pares.",
    sources: [{ label: "SNB, boletim 4/2026", url: "https://www.snb.ch/en/publications/quarterly-bulletin/2026/quartbul_2026_4_komplett" }],
  },
  {
    code: "CAD",
    bank: "BoC",
    bankName: "Banco do Canadá",
    rate: 2.75,
    rateLabel: "2,75%",
    inflationTarget: 2,
    targetLabel: "2% (1–3%)",
    lastDecision: { date: "2026-12-09", text: "Subiu 0,25" },
    nextMeeting: "2027-01-27",
    stance: "Lig. restritivo",
    reasoning: "Primeira subida desde 2023; admite subir mais, mas “com cautela”.",
    sources: [{ label: "Bank of Canada, 09/12/2026", url: "https://www.bankofcanada.ca/2026/12/fad-press-release-2026-12-09/" }],
  },
  {
    code: "AUD",
    bank: "RBA",
    bankName: "Banco da Reserva da Austrália",
    rate: 4.85,
    rateLabel: "4,85%",
    inflationTarget: 2.5,
    targetLabel: "2–3%",
    lastDecision: { date: "2026-12-08", text: "Manteve (unanimidade)" },
    nextMeeting: "2027-02-09",
    reviewedAt: "2026-12-28",
    stance: "Neutro",
    reasoning: "Manteve por unanimidade: a política já é restritiva e o desemprego subiu mais do que o esperado.",
    sources: [{ label: "RBA, 08/12/2026", url: "https://www.rba.gov.au/media-releases/2026/mr-26-33.html" }],
  },
  {
    code: "NZD",
    bank: "RBNZ",
    bankName: "Banco da Reserva da Nova Zelândia",
    rate: 3,
    rateLabel: "3,00%",
    inflationTarget: 2,
    targetLabel: "2% (1–3%)",
    lastDecision: { date: "2026-12-09", text: "Subiu 0,25 (consenso)" },
    nextMeeting: "2027-02-10",
    reviewedAt: "2026-12-28",
    stance: "Lig. restritivo",
    reasoning: "Subiu para 3% e diz que serão provavelmente precisas mais subidas, embora não em todas as reuniões.",
    sources: [{ label: "RBNZ, 09/12/2026", url: "https://www.rbnz.govt.nz/news-and-events/news/2026/12/ocr-increased-by-25-basis-points-to-3-percent" }],
  },
];
