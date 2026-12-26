/**
 * Atualiza as taxas de juro de referência dos 8 bancos centrais a partir do BIS (D83).
 * Escreve src/data/policy-rates.json. Uso: npm run data:rates
 *
 * Fonte: BIS Data Portal — "Central bank policy rates" (WS_CBPOL), série diária, API SDMX pública (sem chave).
 * Se o BIS falhar, mantém o ficheiro anterior (a app continua a usar as últimas taxas conhecidas).
 */
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { BIS_AREA, parseBisCsv, summarizeRate, type PolicyRate } from "../src/lib/macro/rates.ts";

const run = promisify(execFile);
const FILE = new URL("../src/data/policy-rates.json", import.meta.url);

async function main() {
  const start = new Date(Date.now() - 730 * 86_400_000).toISOString().slice(0, 10);
  const areas = Object.values(BIS_AREA).join("+");
  const url = `https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.${areas}?startPeriod=${start}&format=csv`;
  let body = "";
  for (let attempt = 1; ; attempt++) {
    const { stdout } = await run("curl", ["-sS", "-m", "90", "-w", "\n%{http_code}", url], { maxBuffer: 50 * 1024 * 1024 }).catch((e) => ({
      stdout: `\n000 ${e.message}`,
    }));
    const cut = stdout.lastIndexOf("\n");
    const status = Number(stdout.slice(cut + 1, cut + 4));
    if (status === 200) {
      body = stdout.slice(0, cut);
      break;
    }
    if (attempt >= 4) throw new Error(`BIS respondeu ${status}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }

  const series = parseBisCsv(body);
  const previous = JSON.parse(readFileSync(FILE, "utf8")) as { rates: Record<string, PolicyRate> };
  const rates: Record<string, PolicyRate> = {};
  const missing: string[] = [];
  for (const [code, area] of Object.entries(BIS_AREA)) {
    const r = summarizeRate(series[area] ?? []);
    if (r) rates[code] = r;
    else if (previous.rates[code]) {
      rates[code] = previous.rates[code];
      missing.push(code);
    } else missing.push(code);
  }
  if (Object.keys(rates).length === 0) throw new Error("O BIS não devolveu nenhuma taxa.");
  writeFileSync(FILE, JSON.stringify({ source: "BIS (Central bank policy rates, stats.bis.org)", fetchedAt: new Date().toISOString(), rates }, null, 2) + "\n");
  if (missing.length) console.warn(`Sem dados novos do BIS para: ${missing.join(", ")} (mantidos os anteriores)`);
  console.log("Taxas de juro atualizadas:");
  for (const [c, r] of Object.entries(rates)) console.log(`  ${c}  ${r.rate}%  (dados até ${r.asOf}${r.changedOn ? `; alterada a ${r.changedOn}, antes ${r.previous}%` : ""})`);
}

main().catch((e) => {
  console.error("Falhou a atualização das taxas de juro:", e.message);
  process.exit(1);
});
