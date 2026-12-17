"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const keys = z.array(z.string().min(3).max(120)).min(1).max(100);

/** Marca os alertas indicados como vistos. */
export async function markSeen(form: FormData): Promise<void> {
  const parsed = keys.safeParse(form.getAll("chave"));
  if (!parsed.success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("alertas_vistos").upsert(
    parsed.data.map((chave) => ({ chave })),
    { onConflict: "user_id,chave", ignoreDuplicates: true },
  );
  if (error) console.error("Não foi possível marcar os alertas como vistos:", error.message);
  revalidatePath("/", "layout");
}
