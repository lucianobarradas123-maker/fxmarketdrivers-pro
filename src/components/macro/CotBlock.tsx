import Link from "next/link";
import { Tag } from "@/components/ui/Card";
import { COT_RUSH } from "@/lib/stretch";
import type { CotSummary } from "@/lib/cot";

const n = (x: number) => new Intl.NumberFormat("pt-PT", { signDisplay: "exceptZero" }).format(x);
const zoneStyle = (z: CotSummary["zone"]) => (z === "extremo comprador" ? "text-up-soft border-up-line bg-up/10" : z === "extremo vendedor" ? "text-down-soft border-down-line bg-down/10" : "text-ink-2 border-line-strong");

function Bar({ index }: { index: number | null }) {
  if (index === null) return null;
  return (
    <div className="relative h-1.5 w-full rounded-full bg-line-strong" aria-hidden="true">
      <div className="absolute inset-y-0 left-0 w-[10%] rounded-l-full bg-down/40" />
      <div className="absolute inset-y-0 right-0 w-[10%] rounded-r-full bg-up/40" />
      <div className="absolute -top-0.5 h-2.5 w-1 -translate-x-1/2 rounded-sm bg-ink" style={{ left: `${index}%` }} />
    </div>
  );
}

const dateFmt = (d: string) => new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)).replace(".", "");

/** Posicionamento COT de uma moeda (para o cartão do ecrã Macro). */
export function CotBlock({ s }: { s: CotSummary | null }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="self-start">
          <Tag kind="informacao" />
        </span>
        <span className="text-xs font-semibold text-ink-2">Posicionamento COT{s ? ` · ${dateFmt(s.date)}` : ""}</span>
      </div>
      {!s ? (
        <p className="text-xs text-muted">Dados da CFTC indisponíveis de momento.</p>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg bg-inset p-3">
          <div className="flex items-baseline justify-between gap-2 text-[13px]">
            <span className="text-xs text-muted">Especuladores (líquido)</span>
            <span className="num">
              {n(s.spec)} <span className="text-xs text-muted">({n(s.specChange)} na semana)</span>
            </span>
          </div>
          {s.flow && s.flow.kind !== "sem alteração" && (
            <p className="text-xs text-muted">
              Na semana: compras <span className="num text-ink-2">{n(s.flow.dLong)}</span> · vendas <span className="num text-ink-2">{n(s.flow.dShort)}</span> →{" "}
              <span className="font-semibold text-ink">{s.flow.kind}</span>
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">Índice COT (3 anos)</span>
            <span className="num text-[13px] font-semibold">{s.specIndex ?? "—"}</span>
          </div>
          <Bar index={s.specIndex} />
          {s.indexChange4w !== null && (
            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <span>Variação em 4 semanas</span>
              <span className={`num ${Math.abs(s.indexChange4w) >= COT_RUSH ? "font-semibold text-ink" : ""}`}>{n(s.indexChange4w)} pontos</span>
            </div>
          )}
          {s.zone !== "normal" && (
            <span className={`self-start rounded border px-2 py-px text-xs ${zoneStyle(s.zone)}`}>
              {s.zone}: lado cheio
            </span>
          )}
          <Link href={`/historico?vista=cot&moedas=${s.code}`} className="text-xs text-up-soft hover:text-ink">
            Ver histórico COT →
          </Link>
          <details className="text-xs text-muted">
            <summary className="cursor-pointer text-up-soft">Detalhe por tipo de participante</summary>
            <dl className="num mt-2 grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1">
              <dt className="font-sans">Fundos alavancados</dt>
              <dd className="text-right">{s.lev ? n(s.lev.net) : "—"}</dd>
              <dd className="text-right">índice {s.lev?.index ?? "—"}</dd>
              <dt className="font-sans">Gestores de ativos</dt>
              <dd className="text-right">{s.am ? n(s.am.net) : "—"}</dd>
              <dd className="text-right">índice {s.am?.index ?? "—"}</dd>
            </dl>
            <p className="mt-1 font-sans text-faint">Fundos alavancados: especulativos e rápidos. Gestores de ativos: fundos de longo prazo. Contratos de futuros{s.code === "USD" ? " do índice do dólar (ICE)" : " na CME"}.</p>
          </details>
        </div>
      )}
    </section>
  );
}
