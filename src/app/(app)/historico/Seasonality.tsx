"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader } from "@/components/ui/Card";
import type { Currency } from "@/lib/data/types";
import { CURRENCIES_ORDER } from "@/lib/history";
import { PAIRS } from "@/lib/pairs";
import {
  currencyMonthlyReturns,
  currencySeasonality,
  isConsistent,
  lastFullYears,
  MONTHS_PT,
  pairSeasonality,
  type MonthlyPoint,
  type MonthStat,
} from "@/lib/seasonality";

const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const pctTxt = (v: number, d = 1) => {
  const t = Math.abs(v).toFixed(d);
  return `${Number(t) === 0 ? "" : v > 0 ? "+" : "−"}${t.replace(".", ",")}%`;
};

/** Cor da célula: azul (positivo) ou laranja (negativo), mais intensa quanto maior o efeito. */
function cellStyle(v: number, maxAbs: number): React.CSSProperties {
  const a = Math.min(1, Math.abs(v) / (maxAbs || 1)) * 0.55 + 0.05;
  return { background: v >= 0 ? `rgba(90,169,255,${a})` : `rgba(245,160,74,${a})` };
}

function useLegs() {
  const [data, setData] = useState<{ legs: Record<string, MonthlyPoint[]>; source: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    fetch("/api/sazonalidade")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (body.retryAfter) timer = setTimeout(() => setRetry((n) => n + 1), body.retryAfter * 1000);
        if (!r.ok) throw new Error(body.error ?? "Erro ao obter a sazonalidade.");
        return body;
      })
      .then((d) => !cancelled && (setData(d), setError(null)))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [retry]);
  return { data, error };
}

function PairBars({ stats, current }: { stats: MonthStat[]; current: number }) {
  const maxAbs = Math.max(...stats.map((s) => Math.abs(s.avg)), 0.1);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid h-48 grid-cols-12 items-stretch gap-1" role="img" aria-label="Retorno médio por mês">
        {stats.map((s) => {
          const h = (Math.abs(s.avg) / maxAbs) * 50;
          const c = isConsistent(s);
          return (
            <div key={s.month} className={`relative flex flex-col ${s.month === current ? "rounded bg-surface-2" : ""}`}>
              <div className="flex flex-1 items-end justify-center">{s.avg > 0 && <div className="w-3/5 rounded-t bg-up" style={{ height: `${h * 2}%` }} />}</div>
              <div className="h-px bg-line-strong" />
              <div className="flex flex-1 items-start justify-center">{s.avg < 0 && <div className="w-3/5 rounded-b bg-down" style={{ height: `${h * 2}%` }} />}</div>
              {c && <span className="absolute top-0 left-1/2 -translate-x-1/2 text-[10px] text-ink">★</span>}
            </div>
          );
        })}
      </div>
      <div className="num grid grid-cols-12 gap-1 text-center text-[11px]">
        {stats.map((s) => (
          <div key={s.month} className={`flex flex-col ${s.month === current ? "font-semibold text-ink" : "text-muted"}`}>
            <span>{MONTHS_PT[s.month]}</span>
            <span className={s.avg >= 0 ? "text-up-soft" : "text-down-soft"}>{pctTxt(s.avg, 2)}</span>
            <span className="text-faint">{s.positivePct}%↑</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Seasonality() {
  const { data, error } = useLegs();
  const [years, setYears] = useState(15);
  const [view, setView] = useState<"moedas" | "par">("moedas");
  const [pair, setPair] = useState("EUR/USD");
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const cur = now.getUTCMonth();
  const next = (cur + 1) % 12;

  const rows = data ? lastFullYears(currencyMonthlyReturns(data.legs), years, currentYear) : [];
  const cs = rows.length ? currencySeasonality(rows) : null;
  const ps = rows.length ? pairSeasonality(rows, pair) : null;
  const maxAbs = cs ? Math.max(...CURRENCIES_ORDER.flatMap((c) => cs[c].map((s) => Math.abs(s.avg)))) : 1;
  const nYears = cs ? cs.USD[0].years : 0;

  const ranking = (m: number) =>
    cs ? [...CURRENCIES_ORDER].map((c) => ({ c, s: cs[c][m] })).sort((a, b) => b.s.avg - a.s.avg) : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Vista" className="flex min-h-11 overflow-hidden rounded-lg border border-line-strong">
          {(
            [
              ["moedas", "Moedas"],
              ["par", "Par"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`cursor-pointer px-4 text-sm font-semibold ${view === k ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"}`}>
              {l}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Anos" className="flex min-h-11 overflow-hidden rounded-lg border border-line-strong">
          {[10, 15, 20].map((y) => (
            <button key={y} role="radio" aria-checked={years === y} onClick={() => setYears(y)} className={`num cursor-pointer px-3 text-sm font-semibold ${years === y ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"}`}>
              {y} anos
            </button>
          ))}
        </div>
        {view === "par" && (
          <select value={pair} onChange={(e) => setPair(e.target.value)} aria-label="Par" className="num min-h-11 rounded-lg border border-line-strong bg-bg px-3 text-[15px] text-ink">
            {PAIRS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
      </div>
      {error && <p role="alert" className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">{error}</p>}
      {!cs && !error && <Card><p className="text-muted">A carregar…</p></Card>}

      {cs && view === "moedas" && (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
            {[
              [cur, "Este mês"],
              [next, "Próximo mês"],
            ].map(([m, label]) => {
              const r = ranking(m as number);
              return (
                <Card key={label as string} className="flex flex-col gap-2">
                  <span className="text-xs tracking-wider text-muted uppercase">
                    {label} · {MONTHS_FULL[m as number]}
                  </span>
                  <p className="text-[13px] text-ink-2">
                    Historicamente mais fortes:{" "}
                    {r.slice(0, 2).map(({ c, s }) => (
                      <span key={c} className="num mr-2 text-up-soft">
                        {c} {pctTxt(s.avg, 2)} ({s.positivePct}%↑)
                      </span>
                    ))}
                  </p>
                  <p className="text-[13px] text-ink-2">
                    Mais fracas:{" "}
                    {r.slice(-2).reverse().map(({ c, s }) => (
                      <span key={c} className="num mr-2 text-down-soft">
                        {c} {pctTxt(s.avg, 2)} ({s.positivePct}%↑)
                      </span>
                    ))}
                  </p>
                </Card>
              );
            })}
          </div>
          <Card className="flex flex-col gap-3">
            <CardHeader
              id="saz-moedas"
              title={`Sazonalidade das moedas · últimos ${years} anos (${currentYear - years}–${currentYear - 1})`}
              tag="analise"
              help="Desempenho médio de cada moeda face à média das 8, em cada mês do ano. Azul = historicamente mais forte; laranja = mais fraca; quanto mais intensa a cor, maior o efeito. ★ = padrão consistente (≥ 70% dos anos na mesma direção, com pelo menos 8 anos). A média sozinha pode vir de um ano excecional — olha também para a consistência."
            />
            <div className="overflow-x-auto">
              <table className="num w-full min-w-[760px] border-separate border-spacing-1 text-[12px]">
                <thead>
                  <tr className="text-xs text-faint">
                    <th className="w-12 text-left font-normal">Moeda</th>
                    {MONTHS_PT.map((m, i) => (
                      <th key={m} className={`font-normal ${i === cur ? "text-ink" : ""}`}>
                        {m}
                        {i === cur ? " ●" : ""}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CURRENCIES_ORDER.map((c: Currency) => (
                    <tr key={c}>
                      <th className="text-left font-semibold">{c}</th>
                      {cs[c].map((s) => {
                        const k = isConsistent(s);
                        return (
                          <td
                            key={s.month}
                            title={`${c} em ${MONTHS_FULL[s.month]}: média ${pctTxt(s.avg, 2)} · ${s.positivePct}% dos anos acima da média · melhor ${pctTxt(s.best, 1)} · pior ${pctTxt(s.worst, 1)}`}
                            className={`rounded px-1 py-1.5 text-center text-ink ${s.month === cur ? "outline outline-1 outline-ink-2" : ""}`}
                            style={cellStyle(s.avg, maxAbs)}
                          >
                            {pctTxt(s.avg, 1)}
                            {k && <span className="ml-0.5 text-[10px]">★</span>}
                            <span className="block text-[10px] text-ink-2">{s.positivePct}%</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-faint">
              Em cada célula: média mensal face às outras moedas e, por baixo, a % de anos em que a moeda ficou acima da média. ● = mês atual. Passa o rato
              (ou toca) numa célula para ver o melhor e o pior ano.
            </p>
          </Card>
        </>
      )}

      {ps && view === "par" && (
        <Card className="flex flex-col gap-3">
          <CardHeader
            id="saz-par"
            title={`${pair} · retorno médio por mês · últimos ${years} anos`}
            tag="analise"
            help="Barras: variação média do par em cada mês (azul = subiu, laranja = desceu). Por baixo: a média e a % de anos em que o par subiu nesse mês. ★ = padrão consistente (≥ 70% ou ≤ 30% dos anos na mesma direção)."
          />
          <PairBars stats={ps} current={cur} />
          <p className="text-[13px] text-ink-2">
            Em {MONTHS_FULL[cur]}, o {pair} subiu em <span className="num font-semibold text-ink">{ps[cur].positivePct}%</span> dos últimos {ps[cur].years} anos (média{" "}
            <span className="num">{pctTxt(ps[cur].avg, 2)}</span>; melhor {pctTxt(ps[cur].best, 1)}, pior {pctTxt(ps[cur].worst, 1)}).
          </p>
        </Card>
      )}

      {cs && (
        <p className="text-[11px] text-faint">
          {data?.source} {nYears} anos completos por mês. A sazonalidade é uma tendência histórica média: não é uma previsão nem um sinal — usa-a como
          contexto, juntamente com a macro, a técnica e o posicionamento.
        </p>
      )}
    </div>
  );
}
