/**
 * Surpresas dos dados económicos (D89) — funções puras, testadas em surprise.test.ts.
 * Surpresa = valor real − previsão. A leitura (a favor/contra a moeda) é a habitual: inflação, juros, emprego e
 * atividade acima do esperado favorecem a moeda; mais desemprego prejudica-a. NÃO entra na pontuação macro.
 */
import type { Currency } from "@/lib/data/types";

export interface Parsed {
  value: number;
  unit: "%" | "K" | "M" | "B" | "T" | "";
}

const SCALE = { "%": 1, "": 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 } as const;

/** "25.5k", "0,3%", "−36.4K", "48.1" → número e unidade; null se não for um número simples. */
export function parseValue(raw: string | null | undefined): Parsed | null {
  const m = (raw ?? "").replace(/[−–]/g, "-").replace(/\s+/g, "").match(/^([+-]?\d+(?:[.,]\d+)?)(%|[kmbt])?$/i);
  if (!m) return null;
  return { value: Number(m[1].replace(",", ".")), unit: (m[2] ?? "").toUpperCase() as Parsed["unit"] };
}

interface Rule {
  sign: 1 | -1;
  /** Dimensão habitual de uma surpresa neste dado (aproximação: serve só para distinguir ligeira/clara/forte). */
  typical: number;
}

const UNEMPLOYMENT: Rule = { sign: -1, typical: 0.1 };

/** Que tipo de dado é e como se lê. Aceita nomes em português e em inglês; null = tipo desconhecido ou ambíguo. */
export function ruleFor(name: string, currency: Currency, actual: Parsed): Rule | null {
  const n = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const count = actual.unit === "K" || actual.unit === "M";
  const jobs: Rule = { sign: 1, typical: currency === "USD" ? 60_000 : 20_000 };
  if (/discurso|speak|speech|elei|election|testemunh|testimony|conferenc|press conf|minutes|\batas?\b|statement|comunicado/.test(n)) return null;
  if (/infla.*expect|expect.*infla/.test(n)) return { sign: 1, typical: 0.2 };
  if (/decisao de juro|rate decision|cash rate|bank rate|interest rate|federal funds|overnight rate|policy rate|refinancing|\bocr\b/.test(n)) return { sign: 1, typical: 0.25 };
  if (/subsidio de desemprego|claims|claimant/.test(n)) return count ? { sign: -1, typical: 8_000 } : null;
  if (/jolts|ofertas de emprego|job openings/.test(n)) return { sign: 1, typical: 250_000 };
  if (/payroll|nfp|non-?farm|employment change|variacao do emprego|\badp\b/.test(n) && count) return jobs;
  // Evento que junta duas medidas: em milhares são empregos; em % a partir de 2 só pode ser a taxa de desemprego.
  if (/^emprego (\(variacao|trimestral)/.test(n)) {
    if (count) return jobs;
    return Math.abs(actual.value) >= 2 ? UNEMPLOYMENT : { sign: 1, typical: 0.2 };
  }
  if (/desemprego|unemployment/.test(n)) return count ? null : UNEMPLOYMENT;
  if (/wage|earnings|salari/.test(n)) return { sign: 1, typical: 0.1 };
  if (/\bipp\b|\bppi\b/.test(n)) return { sign: 1, typical: 0.2 };
  if (/\bipc\b|\bihpc\b|\bcpi\b|\bhicp\b|\bpce\b|infla/.test(n)) return { sign: 1, typical: 0.1 };
  if (/\bpib\b|\bgdp\b/.test(n)) return { sign: 1, typical: 0.2 };
  if (/vendas a retalho|retail sales/.test(n)) return { sign: 1, typical: 0.4 };
  if (/ivey/.test(n)) return { sign: 1, typical: 3 };
  if (/\bpmi\b|\bism\b/.test(n)) return { sign: 1, typical: 1 };
  if (/tankan/.test(n)) return { sign: 1, typical: 2 };
  if (/\bifo\b/.test(n)) return { sign: 1, typical: 1 };
  if (/philly|philadelphia|empire state|manufacturing index|\bzew\b/.test(n)) return { sign: 1, typical: 8 };
  if (/sentiment|confianca|confidence/.test(n)) return { sign: 1, typical: 3 };
  return null;
}

export interface Surprise {
  /** Diferença já formatada, com sinal: "+0,1 p.p.", "−69K". */
  diff: string;
  read: "a favor" | "contra" | "em linha" | "sem leitura";
  level: "ligeira" | "clara" | "forte" | null;
}

export interface SurpriseInput {
  nome: string;
  moeda: Currency;
  previsao: string | null;
  atual: string | null;
}

/** null se faltar a previsão ou o valor real, ou se as unidades não forem comparáveis. */
export function surpriseOf(e: SurpriseInput): Surprise | null {
  const f = parseValue(e.previsao);
  const a = parseValue(e.atual);
  if (!f || !a) return null;
  // "0%" e "0.2" são a mesma medida (percentagem esquecida); milhares contra outra coisa não são.
  const pct = (p: Parsed) => p.unit === "%" || p.unit === "";
  if (pct(f) !== pct(a)) return null;
  const raw = a.value * SCALE[a.unit] - f.value * SCALE[f.unit];
  const unit = a.unit === "%" || f.unit === "%" ? "%" : a.unit;
  const shown = Math.round((raw / SCALE[unit]) * 100) / 100;
  const diff = `${shown > 0 ? "+" : shown < 0 ? "−" : ""}${String(Math.abs(shown)).replace(".", ",")}${unit === "%" ? " p.p." : unit}`;
  if (shown === 0) return { diff, read: "em linha", level: null };
  const rule = ruleFor(e.nome, e.moeda, a);
  if (!rule) return { diff, read: "sem leitura", level: null };
  const size = Math.round((Math.abs(raw) / rule.typical) * 100) / 100;
  return { diff, read: raw * rule.sign > 0 ? "a favor" : "contra", level: size >= 2 ? "forte" : size >= 1 ? "clara" : "ligeira" };
}

/** Já saiu, tem previsão, mas falta o valor real. */
export function missingActual(e: { data_hora: string; previsao: string | null; atual: string | null }, now: number): boolean {
  return new Date(e.data_hora).getTime() < now && parseValue(e.previsao) !== null && !e.atual;
}

/** Janela das surpresas recentes: um ciclo mensal de publicações com folga. */
export const SURPRISE_DAYS = 45;

export interface SurpriseSummary {
  favor: number;
  against: number;
  inline: number;
  items: { id: string; date: string; name: string; surprise: Surprise }[]; // mais recentes primeiro
}

export function summarizeSurprises(events: (SurpriseInput & { id: string; data_hora: string })[]): Partial<Record<Currency, SurpriseSummary>> {
  const out: Partial<Record<Currency, SurpriseSummary>> = {};
  for (const e of [...events].sort((a, b) => b.data_hora.localeCompare(a.data_hora))) {
    const s = surpriseOf(e);
    if (!s || s.read === "sem leitura") continue;
    const c = (out[e.moeda] ??= { favor: 0, against: 0, inline: 0, items: [] });
    if (s.read === "a favor") c.favor++;
    else if (s.read === "contra") c.against++;
    else c.inline++;
    c.items.push({ id: e.id, date: e.data_hora, name: e.nome, surprise: s });
  }
  return out;
}
