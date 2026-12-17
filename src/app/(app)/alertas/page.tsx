import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/ui/Card";
import { Disclaimer, PageHeader } from "@/components/ui/PageHeader";
import type { AlertKind } from "@/lib/alerts";
import { getAlerts } from "@/lib/alerts-data";
import { markSeen } from "./actions";

export const metadata: Metadata = { title: "Alertas" };

const KIND_LABEL: Record<AlertKind, string> = { macro: "Força macro", cot: "COT", retalho: "Retalho" };
const TONE: Record<"up" | "down" | "neutral", string> = { up: "bg-up", down: "bg-down", neutral: "bg-ink-2" };

async function List() {
  const { alerts, unseen } = await getAlerts();
  if (alerts.length === 0) {
    return (
      <Card>
        <p className="text-muted">Sem alertas ativos. Aparecem aqui quando o COT de uma moeda chega a um extremo, o retalho passa os 70% num par ou a força macro muda.</p>
      </Card>
    );
  }
  const groups = (["macro", "cot", "retalho"] as AlertKind[]).map((k) => ({ k, items: alerts.filter((a) => a.kind === k) })).filter((g) => g.items.length);
  return (
    <>
      {unseen > 0 && (
        <form action={markSeen} className="flex flex-wrap items-center gap-3">
          {alerts.filter((a) => !a.seen).map((a) => (
            <input key={a.key} type="hidden" name="chave" value={a.key} />
          ))}
          <span className="text-[13px] text-ink-2">
            <span className="num font-semibold text-ink">{unseen}</span> alerta(s) novo(s)
          </span>
          <button type="submit" className="min-h-11 cursor-pointer rounded-lg border border-line-strong px-4 text-[13px] font-semibold text-ink-2 hover:text-ink">
            Marcar todos como vistos
          </button>
        </form>
      )}
      {groups.map(({ k, items }) => (
        <Card key={k} className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            {KIND_LABEL[k]} <span className="num text-muted">({items.length})</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {items.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-surface-2 ${a.seen ? "border-line-soft" : "border-line-strong"}`}>
                  <span className={`mt-1.5 size-2 flex-none rounded-full ${TONE[a.tone]}`} aria-hidden="true" />
                  <span className="flex min-w-0 flex-col">
                    <span className={`text-[14px] ${a.seen ? "text-ink-2" : "font-semibold text-ink"}`}>
                      {a.title}
                      {!a.seen && <span className="ml-2 rounded bg-up px-1.5 text-[10px] font-bold text-bg">NOVO</span>}
                    </span>
                    <span className="text-xs text-muted">{a.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

export default function AlertasPage() {
  return (
    <>
      <PageHeader title="Alertas" subtitle="COT em extremo, retalho ≥ 70% e mudanças na força macro" />
      <Suspense fallback={<Card><p className="text-muted">A carregar…</p></Card>}>
        <List />
      </Suspense>
      <Disclaimer source="COT: CFTC (semanal) · Retalho: Myfxbook (1 h de cache) · Força macro: o teu histórico diário (registado quando abres o painel ou o Macro)" />
    </>
  );
}
