/** Histórico COT semanal (~3 anos) das 8 moedas. Exige sessão. */
import { NextResponse } from "next/server";
import { getCot } from "@/lib/cot-data";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return NextResponse.json({ error: "Sessão expirada. Entra novamente." }, { status: 401 });
  const r = await getCot();
  if ("error" in r) return NextResponse.json({ error: `Dados COT indisponíveis: ${r.error}` }, { status: 502 });
  return NextResponse.json({
    weeks: r.weeks,
    lastDate: r.lastDate,
    source: "CFTC — Commitments of Traders (relatórios Legacy e TFF, futuros CME; USD = índice do dólar ICE). Semanal: dados de terça, publicados à sexta.",
  });
}
