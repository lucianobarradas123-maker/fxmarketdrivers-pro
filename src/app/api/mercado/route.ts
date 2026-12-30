/** Dados de mercado de um par para a pré-operação. Protegido pelo proxy (exige sessão). */
import { NextResponse, type NextRequest } from "next/server";
import { getUpcoming } from "@/lib/events";
import { getMacro } from "@/lib/macro/build";
import { getReadings } from "@/lib/macro/readings";
import { alignment, biasFrom, volLevel } from "@/lib/macro/score";
import { dailyBars, eurRateFor, RATE_LIMITED } from "@/lib/market";
import { currenciesOf, isPair } from "@/lib/pairs";
import { atrAverage, atrPips, pipValueEur, trendOf } from "@/lib/risk";
import { createClient } from "@/lib/supabase/server";
import { RISK_BETA } from "@/lib/sentiment";
import { getRiskSentimentSafe } from "@/lib/sentiment-data";
import { getRetailSentimentSafe } from "@/lib/retail-data";
import { getCotSafe } from "@/lib/cot-data";
import { readRetail } from "@/lib/retail";
import { stretchOf } from "@/lib/stretch";
import { pendingReview } from "@/lib/macro/review";
import { getMonthlyLegs, todayLisbon } from "@/lib/history-data";
import { currencyMonthlyReturns, isConsistent, lastFullYears, pairSeasonality } from "@/lib/seasonality";

const SEASONAL_YEARS = 15;

export async function GET(request: NextRequest) {
  // Segunda barreira, além do proxy: exige sessão válida.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return NextResponse.json({ error: "Sessão expirada. Entra novamente." }, { status: 401 });

  const pair = request.nextUrl.searchParams.get("par") ?? "";
  if (!isPair(pair)) return NextResponse.json({ error: "Par inválido." }, { status: 400 });
  const [base, quote] = currenciesOf(pair);

  try {
    const [series, eur, upcoming, risk, retail, readings, cot, monthly] = await Promise.all([
      dailyBars(pair),
      eurRateFor(pair),
      getUpcoming(1, "alto"),
      getRiskSentimentSafe(),
      getRetailSentimentSafe(),
      getReadings(),
      getCotSafe(),
      getMonthlyLegs(),
    ]);
    const retailPair = retail?.pairs[pair] ?? null;
    // Limite de pedidos por minuto: 429 para a interface voltar a tentar sozinha.
    for (const r of [series, eur]) {
      if ("error" in r) {
        const limited = r.error === RATE_LIMITED;
        return NextResponse.json(
          { error: limited ? "Limite de pedidos de preços por minuto atingido. A tentar de novo dentro de 1 minuto…" : `Dados de mercado indisponíveis: ${r.error}`, retryAfter: limited ? 60 : null },
          { status: limited ? 429 : 502 },
        );
      }
    }
    const { bars, fetchedAt } = series as Exclude<typeof series, { error: string }>;
    const { rate: eurRate, source: eurSource } = eur as Exclude<typeof eur, { error: string }>;
    const macro = getMacro(readings);
    const b = macro.find((c) => c.code === base)!;
    const q = macro.find((c) => c.code === quote)!;
    const divergence = Math.round((b.total - q.total) * 10) / 10;
    const bias = biasFrom(divergence);
    const trend = trendOf(bars);
    const atr = atrPips(bars, pair);
    const atrAvg = atrAverage(bars, pair);
    const last = bars[bars.length - 1];

    // Sazonalidade (D80): o mês atual e o seguinte, nos últimos 15 anos completos. Opcional: se falhar, fica null.
    let seasonal = null;
    if (!("error" in monthly)) {
      const now = new Date();
      const stats = pairSeasonality(lastFullYears(currencyMonthlyReturns(monthly.legs), SEASONAL_YEARS, now.getUTCFullYear()), pair);
      const m = now.getUTCMonth();
      const pick = (i: number) => ({ ...stats[i], consistent: isConsistent(stats[i]) });
      seasonal = { current: pick(m), next: pick((m + 1) % 12) };
    }

    return NextResponse.json({
      pair,
      price: last.close,
      lastBar: last.date,
      pipValue: pipValueEur(pair, eurRate),
      eurRate,
      eurSource,
      atr: Math.round(atr * 10) / 10,
      atrAvg: Math.round(atrAvg * 10) / 10,
      vol: volLevel(atr, atrAvg),
      trend,
      macro: { base: b.total, quote: q.total, divergence, bias, alignment: alignment(bias, trend) },
      stretch: stretchOf(bars, cot?.summaries[base].indexChange4w ?? null, cot?.summaries[quote].indexChange4w ?? null),
      rates: { base: b.rate, quote: q.rate },
      pendingReadings: [b, q].flatMap((c) => {
        const p = pendingReview(c, todayLisbon());
        return p ? [{ currency: c.code, bank: c.bank, ...p }] : [];
      }),
      cot: cot
        ? {
            date: cot.lastDate,
            base: { index: cot.summaries[base].specIndex, zone: cot.summaries[base].zone },
            quote: { index: cot.summaries[quote].specIndex, zone: cot.summaries[quote].zone },
          }
        : null,
      seasonal,
      retail: retailPair ? { ...retailPair, read: readRetail(retailPair), fetchedAt: retail!.fetchedAt } : null,
      risk: risk ? { index: risk.index, label: risk.label, pairBeta: RISK_BETA[base] - RISK_BETA[quote] } : null,
      events: upcoming.events
        .filter((e) => e.moeda === base || e.moeda === quote)
        .map((e) => ({ time: e.data_hora, currency: e.moeda, name: e.nome })),
      now: upcoming.now,
      source: { prices: "Twelve Data (barras diárias, atrasadas)", fetchedAt, macro: "OCDE + as tuas leituras dos bancos centrais" },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro ao obter dados de mercado." }, { status: 502 });
  }
}
