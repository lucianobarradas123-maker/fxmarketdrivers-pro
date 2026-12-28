import type { Surprise } from "@/lib/surprise";

const STYLE: Record<Surprise["read"], string> = {
  "a favor": "border-up-line bg-up/10 text-up-soft",
  contra: "border-down-line bg-down/10 text-down-soft",
  "em linha": "border-line-strong text-muted",
  "sem leitura": "border-line-strong text-muted",
};

/** Surpresa de um dado: diferença face à previsão e se favorece a moeda (nomeada só fora do cartão dessa moeda). */
export function SurpriseBadge({ s, currency }: { s: Surprise; currency?: string }) {
  const read = !currency ? s.read : s.read === "a favor" ? `a favor do ${currency}` : `contra o ${currency}`;
  const text = s.read === "em linha" ? "Em linha com a previsão" : s.read === "sem leitura" ? `Surpresa ${s.diff}` : `${s.diff} · ${read}`;
  return (
    <span className={`num rounded border px-1.5 py-px text-[11px] font-semibold ${STYLE[s.read]}`}>
      {text}
      {s.level && <span className="font-normal"> ({s.level})</span>}
    </span>
  );
}
