"use client";

import { useActionState } from "react";
import { setValues } from "./actions";

const input = "num h-9 w-18 rounded-md border bg-bg px-2 text-[13px] text-ink outline-none focus:border-up";

/** Previsão e valor real de um evento: a diferença entre os dois é a surpresa. */
export function ValuesForm({ id, forecast, actual, missing, label }: { id: string; forecast: string | null; actual: string | null; missing: boolean; label: string }) {
  const [state, formAction, pending] = useActionState(setValues, undefined);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-1.5">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-0.5 text-[11px] text-faint">
        Previsão
        {/* key: depois de guardar, o campo volta a mostrar o valor da base de dados */}
        <input key={`p${forecast}`} name="previsao" defaultValue={forecast ?? ""} maxLength={30} aria-label={`Previsão: ${label}`} className={`${input} border-line-strong`} />
      </label>
      <label className={`flex flex-col gap-0.5 text-[11px] ${missing ? "font-semibold text-down-soft" : "text-faint"}`}>
        {missing ? "Falta o real" : "Real"}
        <input key={`a${actual}`} name="atual" defaultValue={actual ?? ""} maxLength={30} aria-label={`Valor real: ${label}`} className={`${input} ${missing ? "border-down-line" : "border-line-strong"}`} />
      </label>
      <button
        type="submit"
        disabled={pending}
        aria-label={`Guardar valores: ${label}`}
        className="grid size-9 cursor-pointer place-items-center rounded-md border border-line-strong text-ink-2 hover:text-ink disabled:opacity-50"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M2 7.5l3 3 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {state?.error && <span role="alert" className="text-[11px] text-down-soft">{state.error}</span>}
    </form>
  );
}
