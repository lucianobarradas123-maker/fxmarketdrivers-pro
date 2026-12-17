"use client";

import { useActionState } from "react";
import { reviewWeekAction } from "./review-actions";

const input = "num min-h-11 rounded-lg border border-line-strong bg-bg px-3 text-[15px] text-ink outline-none focus:border-up";

export function ReviewForm({ weeks }: { weeks: { value: string; label: string; done: boolean }[] }) {
  const [state, action, pending] = useActionState(reviewWeekAction, undefined);
  if (weeks.length === 0) return <p className="text-[13px] text-muted">Ainda não há semanas com operações para rever.</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-xs text-muted">
          Semana
          <select name="semana" defaultValue={weeks[0].value} className={input}>
            {weeks.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
                {w.done ? " · já revista" : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 cursor-pointer rounded-lg bg-up px-5 font-semibold text-bg transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "A rever… (até 1 minuto)" : "Rever semana com IA"}
        </button>
      </div>
      <p className="text-xs text-faint">Custo típico: 0,05 a 0,30 $ por revisão. Rever de novo a mesma semana substitui a revisão anterior.</p>
      {state?.error && (
        <p role="alert" className="rounded-md border border-down-line bg-down/10 px-3 py-2 text-[13px] text-down-soft">
          {state.error}
        </p>
      )}
      {state?.ok && <p className="text-[13px] text-up-soft">Revisão concluída e guardada.</p>}
    </form>
  );
}
