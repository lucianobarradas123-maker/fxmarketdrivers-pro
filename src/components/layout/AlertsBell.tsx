import Link from "next/link";
import { getAlerts } from "@/lib/alerts-data";

/** Sino com o número de alertas novos (servidor). */
export async function AlertsBell() {
  const { unseen } = await getAlerts();
  return <BellView unseen={unseen} />;
}

export function BellView({ unseen }: { unseen: number }) {
  return (
    <Link
      href="/alertas"
      aria-label={unseen ? `Alertas: ${unseen} novo(s)` : "Alertas"}
      className="relative grid size-11 place-items-center rounded-full border border-line text-ink-2 transition-colors hover:text-ink"
    >
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M5 8a5 5 0 0 1 10 0v3.5l1.5 2.5h-13L5 11.5V8Z" strokeLinejoin="round" />
        <path d="M8.2 16.5a2 2 0 0 0 3.6 0" strokeLinecap="round" />
      </svg>
      {unseen > 0 && (
        <span className="num absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-down px-1 text-[11px] font-bold text-bg">
          {unseen > 99 ? "99+" : unseen}
        </span>
      )}
    </Link>
  );
}
