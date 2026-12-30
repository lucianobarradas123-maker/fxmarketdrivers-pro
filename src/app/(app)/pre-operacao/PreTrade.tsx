"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Card, CardHeader, Label } from "@/components/ui/Card";
import { decimal, euros, signed } from "@/lib/format";
import { PAIRS } from "@/lib/pairs";
import { positionSize, type PositionResult } from "@/lib/risk";
import { RegisterTrade } from "./RegisterTrade";
import { carryOf } from "@/lib/carry";
import { stretchTradeRead, type Stretch } from "@/lib/stretch";
import { cotTradeRead, type CotZone } from "@/lib/cot";
import { MONTHS_PT, seasonalTradeRead, type MonthStat } from "@/lib/seasonality";

type SeasonStat = MonthStat & { consistent: "alta" | "baixa" | null };
const MONTH_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2).replace(".", ",")}%`;

interface Market {
  pair: string;
  price: number;
  lastBar: string;
  pipValue: number;
  eurSource: string;
  atr: number;
  atrAvg: number;
  vol: "baixa" | "normal" | "elevada";
  trend: "ascendente" | "descendente" | "lateral";
  macro: { base: number; quote: number; divergence: number; bias: "altista" | "baixista" | "neutro"; alignment: string };
  stretch: Stretch | null;
  rates: { base: number; quote: number };
  pendingReadings: { currency: string; bank: string; meeting: string; resultKnown: boolean }[];
  risk: { index: number; label: string; pairBeta: number } | null;
  cot: { date: string; base: { index: number | null; zone: CotZone }; quote: { index: number | null; zone: CotZone } } | null;
  seasonal: { current: SeasonStat; next: SeasonStat } | null;
  retail: {
    longPct: number;
    shortPct: number;
    read: { extreme: boolean; majority: string; pct: number; contrarian?: "compra" | "venda" };
  } | null;
  events: { time: string; currency: string; name: string }[];
  now: number;
  source: { prices: string; fetchedAt: string; macro: string };
}

type Status = "ok" | "alerta" | "falha" | "pendente" | "info";
const STORAGE = "fxmd-pre-operacao";

// Regras do plano (D40)
const MIN_STOP_ATR = 0.5;
const MIN_RR = 1.5;
const EVENT_WINDOW_H = 2;

const input =
  "num min-h-11 w-full rounded-lg border border-line-strong bg-bg px-3 text-[15px] text-ink outline-none transition-colors focus:border-up";

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE) ?? "{}") as { balance?: string; riskPct?: string; pair?: string };
  } catch {
    return {};
  }
}

function hoursUntil(iso: string, now: number) {
  return (new Date(iso).getTime() - now) / 3_600_000;
}

function fmtWhen(iso: string) {
  return new Intl.DateTimeFormat("pt-PT", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" }).format(new Date(iso));
}

const STATUS_STYLE: Record<Status, string> = {
  ok: "bg-up text-bg",
  alerta: "border border-down text-down",
  falha: "bg-down text-bg",
  pendente: "border border-line-strong text-faint",
  info: "border border-line-strong text-ink-2",
};
const STATUS_ICON: Record<Status, string> = { ok: "✓", alerta: "!", falha: "✕", pendente: "·", info: "–" };
const STATUS_LABEL: Record<Status, string> = { ok: "cumprido", alerta: "atenção", falha: "não cumprido", pendente: "por avaliar", info: "não se aplica" };

export function PreTrade({ settings }: { settings: { saldo: number; risco_pct: number } | null }) {
  const [pair, setPair] = useState("EUR/USD");
  const [side, setSide] = useState<"compra" | "venda">("compra");
  // Saldo e risco: os guardados na tua conta (Diário → Definições); podes ajustar aqui só para esta simulação.
  const [balance, setBalance] = useState(settings ? String(settings.saldo) : "10000");
  const [riskPct, setRiskPct] = useState(settings ? String(settings.risco_pct) : "1");
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");
  const [market, setMarket] = useState<Market | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Quando o limite de pedidos por minuto é atingido, volta a tentar sozinho.
  const [retry, setRetry] = useState(0);

  // Preferências guardadas neste dispositivo (saldo, risco, último par).
  useEffect(() => {
    const p = loadPrefs();
    /* eslint-disable react-hooks/set-state-in-effect -- leitura única de preferências locais */
    if (!settings && p.balance) setBalance(p.balance);
    if (!settings && p.riskPct) setRiskPct(p.riskPct);
    // Um par indicado no endereço (ex.: vindo do painel) tem prioridade sobre o último usado.
    const fromUrl = new URLSearchParams(window.location.search).get("par");
    if (fromUrl && PAIRS.includes(fromUrl)) setPair(fromUrl);
    else if (p.pair && PAIRS.includes(p.pair)) setPair(p.pair);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [settings]);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE, JSON.stringify({ balance, riskPct, pair }));
    } catch {
      /* armazenamento indisponível: ignora */
    }
  }, [balance, riskPct, pair]);

  useEffect(() => {
    let cancelled = false;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- início de pedido de rede */
    setLoading(true);
    setError(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    fetch(`/api/mercado?par=${encodeURIComponent(pair)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (r.status === 429 && body.retryAfter) timer = setTimeout(() => setRetry((n) => n + 1), body.retryAfter * 1000);
        if (!r.ok) throw new Error(body.error ?? "Erro ao obter dados de mercado.");
        return body as Market;
      })
      .then((m) => !cancelled && setMarket(m))
      .catch((e: Error) => !cancelled && (setError(e.message), setMarket(null)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pair, retry]);

  const num = (v: string) => Number(v.replace(",", "."));
  const result: PositionResult | null = useMemo(() => {
    if (!market) return null;
    try {
      return positionSize({
        balance: num(balance),
        riskPct: num(riskPct),
        stopPips: num(stop),
        targetPips: target ? num(target) : null,
        pipValue: market.pipValue,
      });
    } catch {
      return null;
    }
  }, [market, balance, riskPct, stop, target]);

  const stopAtr = market && num(stop) > 0 ? num(stop) / market.atr : null;
  const soonEvents = market ? market.events.filter((e) => hoursUntil(e.time, market.now) <= EVENT_WINDOW_H && hoursUntil(e.time, market.now) >= 0) : [];
  const riskTooHigh = num(riskPct) > 2;

  const checks: { label: string; status: Status; detail: string }[] = market
    ? [
        (() => {
          const want = side === "compra" ? "altista" : "baixista";
          const s: Status = market.macro.bias === "neutro" ? "alerta" : market.macro.bias === want ? "ok" : "falha";
          return { label: "A favor do viés macro", status: s, detail: `Viés ${market.macro.bias} (divergência ${signed(market.macro.divergence)})` };
        })(),
        (() => {
          const want = side === "compra" ? "ascendente" : "descendente";
          const s: Status = market.trend === "lateral" ? "alerta" : market.trend === want ? "ok" : "falha";
          return { label: "Tendência técnica confirma", status: s, detail: `Tendência diária ${market.trend}` };
        })(),
        {
          label: `Stop fora do ruído (≥ ${decimal(MIN_STOP_ATR)}× ATR)`,
          status: stopAtr === null ? "pendente" : stopAtr >= MIN_STOP_ATR ? "ok" : "falha",
          detail: stopAtr === null ? `Mínimo sugerido: ${Math.ceil(market.atr * MIN_STOP_ATR)} pips` : `Stop = ${decimal(stopAtr, 2)}× ATR (${decimal(market.atr, 0)} pips)`,
        },
        {
          label: `Sem evento de alto impacto nas próximas ${EVENT_WINDOW_H}h`,
          status: soonEvents.length ? "falha" : "ok",
          detail: soonEvents.length ? soonEvents.map((e) => `${e.currency} ${e.name}`).join(" · ") : "Nenhum no teu calendário",
        },
        {
          label: `Risco/retorno ≥ 1:${decimal(MIN_RR)}`,
          status: !result?.rr ? "pendente" : result.rr >= MIN_RR ? "ok" : "falha",
          detail: result?.rr ? `1:${decimal(result.rr, 2)}` : "Indica o alvo em pips",
        },
      ]
    : [];
  // 6.º critério (opcional, D48): só conta quando o retalho está num extremo.
  if (market) {
    const r = market.retail;
    checks.push(
      !r
        ? { label: "Não estás com a maioria do retalho (extremos)", status: "info", detail: "Sentimento do retalho indisponível" }
        : !r.read.extreme
          ? { label: "Não estás com a maioria do retalho (extremos)", status: "info", detail: `Sem extremo: ${r.longPct}% compradores / ${r.shortPct}% vendedores` }
          : {
              label: "Não estás com a maioria do retalho (extremos)",
              status: r.read.contrarian === side ? "ok" : "falha",
              detail: `${r.read.pct}% do retalho em ${r.read.majority} · contrário: ${r.read.contrarian}`,
            },
    );
  }
  const applicable = checks.filter((c) => c.status !== "info");
  const passed = applicable.filter((c) => c.status === "ok").length;

  // COT: estás a juntar-te ao lado já cheio (extremo) ou a ir contra ele?
  const cotRead = market?.cot ? cotTradeRead(side, market.cot.base.zone, market.cot.quote.zone) : null;
  const [baseCur, quoteCur] = pair.split("/");

  // Movimento esticado (D93): estás a entrar tarde num movimento que já andou muito?
  const stretch = market?.stretch ?? null;
  const stretchRead = stretch ? stretchTradeRead(side, stretch) : null;

  // Swap estimado (D86): o juro não entra na direção, mas conta no custo de manter a operação.
  const carry = market ? carryOf({ pair: market.pair, side, price: market.price, baseRate: market.rates.base, quoteRate: market.rates.quote }) : null;
  const carryEur = carry && market && result && !result.tooSmall ? carry.pipsNight * market.pipValue * result.lots : null;

  // Sazonalidade (D80): a operação vai a favor ou contra o padrão consistente deste mês?
  const season = market?.seasonal ?? null;
  const seasonRead = season ? seasonalTradeRead(side, season.current) : null;

  // Exposição ao sentimento: comprar o par = comprar a base e vender a cotada.
  const riskExposure = market?.risk ? (side === "compra" ? 1 : -1) * market.risk.pairBeta : 0;
  const riskWarning =
    market?.risk && riskExposure > 0 && market.risk.index < 45
      ? `Estás do lado das moedas de risco num ambiente de ${market.risk.label.toLowerCase()} (${market.risk.index}/100).`
      : market?.risk && riskExposure < 0 && market.risk.index > 55
        ? `Estás do lado das moedas-refúgio num ambiente de ${market.risk.label.toLowerCase()} (${market.risk.index}/100).`
        : null;

  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
        <Card className="flex flex-col gap-4">
          <CardHeader id="op" title="A operação" />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Par
              <select value={pair} onChange={(e) => setPair(e.target.value)} className={input}>
                {PAIRS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <fieldset className="flex flex-col gap-1.5 text-xs text-muted">
              <legend className="mb-1.5">Direção</legend>
              <div className="grid min-h-11 grid-cols-2 overflow-hidden rounded-lg border border-line-strong">
                {(["compra", "venda"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={side === s}
                    onClick={() => setSide(s)}
                    className={`cursor-pointer text-sm font-semibold capitalize transition-colors ${
                      side === s ? (s === "compra" ? "bg-up text-bg" : "bg-down text-bg") : "text-ink-2 hover:text-ink"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Saldo da conta (€)
              <input inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Risco (%)
              <input inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Stop (pips)
              <input inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} placeholder={market ? `≥ ${Math.ceil(market.atr * MIN_STOP_ATR)}` : ""} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Alvo (pips)
              <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="opcional" className={input} />
            </label>
          </div>
          {riskTooHigh && (
            <p role="alert" className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              Risco acima de 2% por operação. A tua regra é 1%.
            </p>
          )}
        </Card>

        <Card className={`flex flex-col gap-3 ${result && !result.tooSmall ? "border-up-line" : ""}`}>
          <Label>Tamanho de posição</Label>
          {!market ? (
            <p className="text-muted">{loading ? "A obter dados do par…" : "Sem dados de mercado."}</p>
          ) : !result ? (
            <p className="text-muted">Indica o saldo, o risco e o stop.</p>
          ) : result.tooSmall ? (
            <p className="text-down-soft">O risco permitido não chega para o lote mínimo (0,01). Reduz o stop (sem ficar abaixo do mínimo do teu plano) ou não abras esta operação.</p>
          ) : (
            <>
              <p className="flex items-baseline gap-2">
                <span className="num text-[34px] font-semibold tracking-tight">{decimal(result.lots, 2)}</span>
                <span className="text-muted">lotes</span>
              </p>
              <dl className="grid grid-cols-3 gap-2 text-xs text-muted">
                <div className="flex flex-col-reverse">
                  <dt>Perda máx.</dt>
                  <dd className="num text-sm text-down">−{euros(result.riskActual)}</dd>
                </div>
                <div className="flex flex-col-reverse">
                  <dt>Ganho alvo</dt>
                  <dd className="num text-sm text-up">{result.gainTarget ? `+${euros(result.gainTarget)}` : "—"}</dd>
                </div>
                <div className="flex flex-col-reverse">
                  <dt>Risco/retorno</dt>
                  <dd className="num text-sm text-ink">{result.rr ? `1 : ${decimal(result.rr, 2)}` : "—"}</dd>
                </div>
              </dl>
              <p className="text-xs text-faint">
                Arredondado para baixo ao passo de 0,01 lotes · valor do pip: {decimal(market.pipValue, 2)} €/lote
                {market.eurSource !== "—" ? ` (conversão: ${market.eurSource})` : ""}
              </p>
            </>
          )}
        </Card>
      </div>

      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
        {error && (
          <p role="alert" className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
            {error}
          </p>
        )}
        {soonEvents.length > 0 && (
          <div role="alert" className="flex flex-col gap-1 rounded-xl border border-down-line bg-down/10 p-4">
            <span className="font-semibold text-down-soft">Evento de alto impacto em menos de {EVENT_WINDOW_H}h</span>
            {soonEvents.map((e) => (
              <span key={e.time + e.name} className="text-[13px] text-down-soft">
                {fmtWhen(e.time)} · {e.currency} · {e.name}
              </span>
            ))}
            <span className="text-xs text-[#c9b49a]">Spreads e volatilidade podem disparar.</span>
          </div>
        )}

        <Card className="flex flex-col gap-3">
          <CardHeader id="plano" title="O teu plano" tag="analise" aside={market ? `${passed} de ${applicable.length} cumpridos` : undefined} />
          {market ? (
            <ul className="flex flex-col gap-2.5">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 grid size-5 flex-none place-items-center rounded-md text-xs font-bold ${STATUS_STYLE[c.status]}`}
                    aria-label={STATUS_LABEL[c.status]}
                  >
                    {STATUS_ICON[c.status]}
                  </span>
                  <span className="flex flex-col">
                    <span className={c.status === "falha" ? "text-down-soft" : ""}>{c.label}</span>
                    <span className="text-xs text-muted">{c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{loading ? "A avaliar…" : "—"}</p>
          )}
          {market && market.pendingReadings.length > 0 && (
            <p className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              <span className="font-semibold">Leitura por rever: </span>
              {market.pendingReadings.map((p) => `${p.currency} (${p.bank} reuniu a ${p.meeting.slice(8, 10)}/${p.meeting.slice(5, 7)})`).join(" · ")}. O viés macro
              pode estar desatualizado.{" "}
              <Link href="/macro" className="font-semibold underline-offset-2 hover:underline">
                Rever no Macro →
              </Link>
            </p>
          )}
          {stretch && stretchRead === "a seguir" && (
            <p className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              <span className="font-semibold">Movimento esticado{stretch.level === "forte" ? " (forte)" : ""}: </span>o {pair} já fez uma {stretch.direction} de{" "}
              {decimal(Math.abs(stretch.pct), 1)}% em 4 semanas, {decimal(Math.abs(stretch.size), 1)}× o habitual
              {stretch.level === "forte" ? ", e os especuladores entraram depressa do mesmo lado" : ""}. No passado, seguir movimentos assim falhou mais do que acertou
              nas 2 semanas seguintes. Estás a entrar por plano ou por medo de ficar de fora?
            </p>
          )}
          {cotRead === "a favor de um extremo" && (
            <p className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              <span className="font-semibold">COT: </span>
              estás do mesmo lado de um posicionamento extremo dos especuladores: o lado já está cheio e há menos quem possa entrar.
            </p>
          )}
          {cotRead === "contra um extremo" && (
            <p className="rounded-md border border-line-strong px-3 py-2 text-[13px] text-ink-2">
              <span className="font-semibold">COT: </span>
              vais contra um posicionamento extremo dos especuladores. Sozinho, isto raramente antecipou uma viragem: confirma com a técnica.
            </p>
          )}
          {season && seasonRead === "contra" && (
            <p className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              <span className="font-semibold">Sazonalidade: </span>
              vais contra o padrão de {MONTH_FULL[season.current.month]} — o {pair} {season.current.consistent === "alta" ? "subiu" : "desceu"} em{" "}
              {season.current.consistent === "alta" ? season.current.positivePct : 100 - season.current.positivePct}% dos últimos {season.current.years} anos.
            </p>
          )}
          {season && seasonRead === "a favor" && (
            <p className="rounded-md border border-up-line bg-up/10 px-3 py-2 text-[13px] text-up-soft">
              <span className="font-semibold">Sazonalidade: </span>
              estás a favor do padrão de {MONTH_FULL[season.current.month]} ({pair} {season.current.consistent === "alta" ? "subiu" : "desceu"} em{" "}
              {season.current.consistent === "alta" ? season.current.positivePct : 100 - season.current.positivePct}% dos últimos {season.current.years} anos). É contexto, não sinal.
            </p>
          )}
          {riskWarning && (
            <p className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
              <span className="font-semibold">Sentimento de risco: </span>
              {riskWarning}
            </p>
          )}
          <p className="text-xs text-faint">Verificação do teu plano, não um sinal. A decisão de entrar é sempre tua.</p>
        </Card>

        {market && (
          <Card className="flex flex-col gap-3">
            <CardHeader id="contexto" title={`Contexto ${market.pair}`} tag="informacao" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Último fecho diário</dt>
                <dd className="num">{market.price}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Volatilidade (ATR 14 dias)</dt>
                <dd className="num">
                  {decimal(market.atr, 0)} pips <span className={market.vol === "elevada" ? "text-down-soft" : "text-muted"}>· {market.vol}</span>
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Tendência diária</dt>
                <dd>{market.trend}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">COT especuladores (índice 3 anos)</dt>
                <dd className="num">
                  {market.cot ? `${baseCur} ${market.cot.base.index ?? "—"} · ${quoteCur} ${market.cot.quote.index ?? "—"}` : "indisponível"}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Retalho (Myfxbook)</dt>
                <dd>{market.retail ? `${market.retail.longPct}% compra · ${market.retail.shortPct}% venda` : "indisponível"}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Sentimento de risco</dt>
                <dd>{market.risk ? `${market.risk.label} (${market.risk.index}/100)` : "indisponível"}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Movimento de 4 semanas</dt>
                <dd className="num">
                  {stretch ? (
                    <>
                      {signed(stretch.pct)}% · {decimal(Math.abs(stretch.size), 1)}× o habitual
                      <span className={`block text-xs ${stretch.level ? "text-down-soft" : "text-muted"}`}>{stretch.level ? `esticado (${stretch.level})` : "não está esticado"}</span>
                    </>
                  ) : (
                    "indisponível"
                  )}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Swap estimado ({side})</dt>
                <dd className="num">
                  {carry && (
                    <>
                      {signed(carry.pctYear, 2)}%/ano{" "}
                      <span className={carry.read === "contra" ? "text-down-soft" : carry.read === "a favor" ? "text-up-soft" : "text-muted"}>· {carry.read}</span>
                      <span className="block text-xs text-muted">
                        ≈ {signed(carry.pipsNight, 2)} pips/noite{carryEur !== null ? ` (${signed(carryEur, 2)} €)` : ""}, sem a margem da corretora
                      </span>
                    </>
                  )}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Sazonalidade (15 anos)</dt>
                <dd className="num">
                  {season ? (
                    <>
                      {MONTHS_PT[season.current.month]} {pct(season.current.avg)} · {season.current.positivePct}%↑{season.current.consistent ? " ★" : ""}
                      <span className="block text-xs text-muted">
                        {MONTHS_PT[season.next.month]} {pct(season.next.avg)} · {season.next.positivePct}%↑{season.next.consistent ? " ★" : ""}
                      </span>
                    </>
                  ) : (
                    "indisponível"
                  )}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted">Macro vs. técnica</dt>
                <dd>
                  {market.macro.bias} · {market.macro.alignment.toLowerCase()}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-faint">
              Preços: {market.source.prices}, último dia {market.lastBar}. Não são os preços da tua corretora. Macro: {market.source.macro}. Retalho: Myfxbook (1 h de cache).
            </p>
          </Card>
        )}

        {market && result && !result.tooSmall ? (
          <RegisterTrade
            key={`${pair}-${side}-${stop}-${target}-${result.lots}`}
            pair={pair}
            side={side}
            stopPips={num(stop)}
            targetPips={target ? num(target) : null}
            lots={result.lots}
            pipValue={market.pipValue}
            balance={num(balance)}
            lastPrice={market.price}
            context={{
              bias: market.macro.bias,
              trend: market.trend,
              alignment: market.macro.alignment as "Alinhado" | "Conflito" | "Neutro",
              divergence: market.macro.divergence,
              atr: market.atr,
              vol: market.vol,
              risk: market.risk ? { index: market.risk.index, label: market.risk.label } : null,
              retail: market.retail
                ? { longPct: market.retail.longPct, shortPct: market.retail.shortPct, extreme: market.retail.read.extreme, contrarian: market.retail.read.contrarian }
                : null,
              eventsSoon: soonEvents.length,
              cot: market.cot ? { base: market.cot.base.index, quote: market.cot.quote.index, read: cotTradeRead(side, market.cot.base.zone, market.cot.quote.zone) } : null,
              price: market.price,
              stretch: stretch && stretchRead ? { size: stretch.size, level: stretch.level, read: stretchRead } : null,
              seasonal: season ? { avg: season.current.avg, positivePct: season.current.positivePct, years: season.current.years, read: seasonalTradeRead(side, season.current) } : null,
            }}
            checklist={checks.map((c) => ({ label: c.label, status: c.status }))}
          />
        ) : (
          <p className="rounded-lg border border-line px-4 py-3 text-[13px] text-muted">Preenche o stop para poderes registar a operação no diário.</p>
        )}
      </div>
    </div>
  );
}
