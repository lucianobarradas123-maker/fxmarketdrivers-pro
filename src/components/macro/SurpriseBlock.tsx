import Link from "next/link";
import { Tag } from "@/components/ui/Card";
import { SURPRISE_DAYS, type SurpriseSummary } from "@/lib/surprise";
import { SurpriseBadge } from "./SurpriseBadge";

const SHOWN = 4;
const day = (iso: string) => new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" }).format(new Date(iso));

/** Surpresas recentes de uma moeda (cartão do ecrã Macro). Informação: não entra na pontuação. */
export function SurpriseBlock({ s }: { s: SurpriseSummary | null }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Tag kind="informacao" />
        <span className="text-xs font-semibold text-ink-2">Surpresas · {SURPRISE_DAYS} dias</span>
      </div>
      {!s ? (
        <p className="text-xs text-muted">
          Sem dados com previsão e valor real.{" "}
          <Link href="/calendario" className="text-up-soft hover:text-ink">
            Registar no Calendário →
          </Link>
        </p>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg bg-inset p-3">
          <p className="num text-xs text-muted">
            <span className="text-up-soft">{s.favor} a favor</span> · <span className="text-down-soft">{s.against} contra</span> · {s.inline} em linha
          </p>
          <ul className="flex flex-col gap-1.5">
            {s.items.slice(0, SHOWN).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="num text-faint">{day(i.date)}</span>
                <span className="min-w-0 flex-[1_1_120px] text-ink-2">{i.name}</span>
                <SurpriseBadge s={i.surprise} />
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-faint">Não entra na pontuação.</p>
        </div>
      )}
    </section>
  );
}
