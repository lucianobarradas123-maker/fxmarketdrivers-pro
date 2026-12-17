/** Formato da revisão semanal (resposta estruturada da IA, validada com zod). */
import { z } from "zod";

export const ReviewSchema = z.object({
  resumo: z.string().describe("2 a 3 frases sobre a semana, em português de Portugal, tratando o utilizador por tu."),
  correu_bem: z.array(z.string()).describe("1 a 3 pontos concretos que correram bem, com referência às operações."),
  a_melhorar: z.array(z.string()).describe("1 a 3 pontos concretos a melhorar, com referência às operações."),
  padroes: z
    .array(
      z.object({
        padrao: z.string().describe("Padrão observado (ex.: emoção, plano, contexto macro/COT/retalho/sazonalidade, horário, par)."),
        evidencia: z.string().describe("Que operações ou números o sustentam."),
        confianca: z.enum(["baixa", "média", "alta"]).describe("Baixa com poucas operações."),
      }),
    )
    .describe("0 a 4 padrões. Com amostras pequenas diz explicitamente que é cedo para conclusões."),
  disciplina: z.object({
    nota: z.number().int().min(1).max(5).describe("1 a 5: cumprimento do plano (checklist, risco, stops, eventos)."),
    porque: z.string(),
  }),
  foco_proxima_semana: z.string().describe("Uma única regra ou foco prático para a próxima semana."),
});

export type Review = z.infer<typeof ReviewSchema>;

export interface StoredReview extends Review {
  custo_tokens: { entrada: number; saida: number };
  via_reserva: boolean;
}
