"use client";

import { useActionState, useState } from "react";
import { saveReading } from "@/app/(app)/macro/actions";
import type { BankStance, Currency } from "@/lib/data/types";
import { STANCE_LABEL } from "@/lib/macro/score";
import { STANCES } from "@/lib/speech/schema";

const input = "w-full rounded-lg border border-line-strong bg-bg px-3 text-[14px] text-ink outline-none focus:border-up";

export function ReadingEditor({ code, bank, stance, reasoning, pending: toReview, rate, nextMeeting }: { code: Currency; bank: string; stance: BankStance; reasoning: string; pending: boolean; rate: number; nextMeeting: string }) {
  const [state, action, pending] = useActionState(saveReading, undefined);
  // O formulário fecha-se sozinho quando a gravação mais recente é posterior à abertura.
  const [openedAt, setOpenedAt] = useState(0);
  const rateText = rate.toFixed(2).replace(".", ",");
  const open = openedAt > (state?.ok ?? 0);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {toReview && (
          <form action={action}>
            <input type="hidden" name="moeda" value={code} />
            <input type="hidden" name="postura" value={stance} />
            <input type="hidden" name="justificacao" value={reasoning} />
            <button type="submit" disabled={pending} className="min-h-9 cursor-pointer rounded-md bg-up px-3 text-xs font-semibold text-bg disabled:opacity-60">
              {pending ? "A guardar…" : "Mantém-se"}
            </button>
          </form>
        )}
        <button type="button" onClick={() => setOpenedAt(Date.now())} className="min-h-9 cursor-pointer self-start rounded-md border border-line-strong px-3 text-xs font-semibold text-ink-2 hover:text-ink">
          Editar leitura
        </button>
        {state?.ok && <span className="text-xs text-up-soft">Leitura guardada.</span>}
        {state?.error && <p role="alert" className="text-xs text-down-soft">{state.error}</p>}
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="moeda" value={code} />
      <label className="flex flex-col gap-1 text-xs text-muted">
        Postura do {bank}
        <select name="postura" defaultValue={stance} className={`${input} min-h-10`}>
          {STANCES.map((s) => (
            <option key={s} value={s}>
              {STANCE_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="taxa_antes" value={rateText} />
      <input type="hidden" name="proxima_antes" value={nextMeeting} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {code === "USD" ? "Taxa: limite superior (%)" : code === "EUR" ? "Taxa de depósito (%)" : "Taxa de juro (%)"}
          <input name="taxa" inputMode="decimal" defaultValue={rateText} maxLength={7} required className={`${input} num min-h-10`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Próxima reunião
          <input name="proxima_reuniao" type="date" defaultValue={nextMeeting} required className={`${input} num min-h-10`} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-xs text-muted">
        Justificação
        <textarea name="justificacao" defaultValue={reasoning} rows={3} maxLength={500} required className={`${input} py-2`} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="min-h-9 cursor-pointer rounded-md bg-up px-3 text-xs font-semibold text-bg disabled:opacity-60">
          {pending ? "A guardar…" : "Guardar"}
        </button>
        <button type="button" onClick={() => setOpenedAt(0)} className="min-h-9 cursor-pointer rounded-md px-3 text-xs text-muted hover:text-ink">
          Cancelar
        </button>
      </div>
      {state?.error && <p role="alert" className="text-xs text-down-soft">{state.error}</p>}
    </form>
  );
}
