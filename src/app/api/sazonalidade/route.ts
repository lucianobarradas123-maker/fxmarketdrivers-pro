/** Dados para a sazonalidade: fechos mensais dos 7 pares contra o USD. Exige sessão. */
import { NextResponse } from "next/server";
import { getMonthlyLegs } from "@/lib/history-data";
import { RATE_LIMITED } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return NextResponse.json({ error: "Sessão expirada. Entra novamente." }, { status: 401 });
  const r = await getMonthlyLegs();
  if ("error" in r) {
    const limited = r.error === RATE_LIMITED;
    return NextResponse.json(
      { error: limited ? "Limite de pedidos de preços por minuto atingido. A tentar de novo dentro de 1 minuto…" : `Sazonalidade indisponível: ${r.error}`, retryAfter: limited ? 60 : null },
      { status: limited ? 429 : 502 },
    );
  }
  return NextResponse.json({ legs: r.legs, source: "Twelve Data — fechos mensais de 7 pares contra o USD; os restantes pares e a força das moedas derivam deles." });
}
