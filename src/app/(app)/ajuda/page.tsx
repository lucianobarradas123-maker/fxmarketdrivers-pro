import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Disclaimer, PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Ajuda" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="flex flex-col gap-3 text-[14px] leading-relaxed text-ink-2">{children}</div>
    </Card>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr className="text-left text-xs text-faint">
            {head.map((h) => (
              <th key={h} className="py-1.5 pr-3 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line-soft align-top">
              {r.map((c, j) => (
                <td key={j} className={`py-2 pr-3 ${j === 0 ? "font-semibold text-ink" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const L = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-up-soft hover:text-ink">
    {children}
  </Link>
);

export default function AjudaPage() {
  return (
    <>
      <PageHeader title="Ajuda" subtitle="Perceber o contexto, controlar o risco, registar e aprender." />
      <nav aria-label="Secções da ajuda" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {[
          ["rotina", "Rotina sugerida"],
          ["indicadores", "Como ler os indicadores"],
          ["dados", "De onde vêm os dados"],
          ["custos", "Custos e limites"],
          ["seguranca", "Segurança e cópias"],
          ["problemas", "Se algo falhar"],
        ].map(([id, t]) => (
          <a key={id} href={`#${id}`} className="text-up-soft hover:text-ink">
            {t}
          </a>
        ))}
      </nav>

      <Section id="rotina" title="Rotina sugerida">
        <p>
          <strong className="text-ink">Ao domingo (10–15 min)</strong>
        </p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            <L href="/calendario">Calendário</L>: regista os eventos de alto impacto da semana (e os de médio impacto das moedas que vais operar).
          </li>
          <li>
            <L href="/macro">Macro</L>: revê a força das moedas. Depois de cada reunião de banco central, analisa o comunicado ou o discurso com IA e decide se
            atualizas a tua leitura (botão &quot;Editar leitura&quot; ou &quot;Aplicar sugestão&quot;).
          </li>
          <li>Painel: vê os pares em destaque — são o ponto de partida para a semana.</li>
          <li>
            <L href="/alertas">Alertas</L> (o sino no topo): COT em extremo, retalho ≥ 70% e mudanças de 1 ponto ou mais na força macro. Marca-os como vistos
            depois de os leres.
          </li>
        </ol>
        <p>
          <strong className="text-ink">Antes de cada operação</strong>
        </p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            <L href="/pares">Pares</L>: direção no H4, entrada no H1 (EMA 8/21, suportes e resistências).
          </li>
          <li>
            <L href="/pre-operacao">Pré-operação</L>: stop (≥ 0,5× ATR), alvo, lotes e a checklist do teu plano. Atenção aos avisos de notícias e de sentimento.
          </li>
          <li>Entra no MetaTrader e carrega em &quot;Registar no diário&quot; com o preço real de entrada (e a captura do gráfico, se quiseres).</li>
        </ol>
        <p>
          <strong className="text-ink">Depois de sair</strong>: no <L href="/diario">Diário</L>, &quot;Fechar operação&quot; com o preço de saída, se seguiste o plano e o
          que aprendeste.
        </p>
        <p>
          <strong className="text-ink">Ao fim de semana</strong>: no <L href="/diario">Diário</L>, &quot;Rever semana com IA&quot; — o que correu bem, o que
          melhorar, padrões, disciplina (1 a 5) e um foco para a semana seguinte.
        </p>
        <p>
          <strong className="text-ink">Uma vez por mês</strong>: atualiza o saldo da conta (Diário → Definições), exporta uma cópia de segurança (
          <L href="/conta">Conta</L>) e, a partir de ~50 operações, estuda as estatísticas do diário.
        </p>
      </Section>

      <Section id="indicadores" title="Como ler os indicadores">
        <Table
          head={["Indicador", "O que mede", "Como usar"]}
          rows={[
            ["Força macro (−3 a +3)", "Dados oficiais (inflação vs. meta, emprego) + a tua leitura do banco central.", "Conta a diferença entre as duas moedas do par: quanto maior, mais forte o viés."],
            ["Swap estimado", "Diferença entre as taxas dos dois bancos centrais, a favor ou contra a tua operação.", "Conta sobretudo em operações de vários dias. Não inclui a margem da corretora: confirma o valor real no MT5."],
            ["Leitura por rever", "Houve reunião do banco central depois da tua última revisão da leitura.", "No Macro, carrega em “Mantém-se” ou edita a leitura, a taxa e a data da próxima reunião. Até lá, não te fies no viés dessa moeda."],
            ["Surpresa", "Valor real menos a previsão, e se isso costuma favorecer a moeda. Aparece no Calendário e no Macro (últimos 45 dias).", "É a novidade que costuma mover o preço no curto prazo. Ainda não entra na pontuação: primeiro juntamos dados para testar se ajuda."],
            ["Viés do par", "Altista / baixista / neutro, a partir da diferença de força (≥ 1 ponto).", "Contexto de fundo, não um sinal de entrada."],
            ["Alinhamento", "Viés macro vs. tendência técnica.", "“Alinhado” = macro e técnica no mesmo sentido; “Conflito” = cuidado."],
            ["Tendência (EMA 8/21)", "Preço > EMA 8 > EMA 21 = ascendente (e o inverso).", "H4 para a direção, H1 para a entrada."],
            ["ATR", "Amplitude média de 14 velas, em pips.", "Stop abaixo de 0,5× ATR (diário) costuma ser apanhado pelo ruído."],
            ["Sentimento de risco (0–100)", "VIX, S&P 500, AUD/JPY e ouro face à média de 50 dias.", "Medo favorece JPY, CHF e USD; ganância favorece AUD, NZD e CAD. Explica o dia, não antecipa o seguinte: não conta na pontuação."],
            ["Retalho", "% de traders de retalho comprados/vendidos (Myfxbook).", "Útil em extremos (≥ 70%): estar do lado contrário costuma ser melhor."],
            ["COT (índice 0–100)", "Posição líquida dos especuladores nos futuros, face ao mínimo (0) e máximo (100) dos últimos 3 anos.", "Fora dos extremos acompanha a tendência; ≤ 10 ou ≥ 90 = lado cheio (sozinho, raramente antecipou viragens). Mais útil: a variação em 4 semanas. Dados semanais (3 dias de atraso): contexto de swing."],
            ["COT: compras vs vendas", "Decompõe a variação semanal da posição líquida em compras abertas/fechadas e vendas abertas/fechadas.", "Subida por compras novas = convicção; subida por fecho de vendas (short covering) = mais frágil. O mesmo, ao contrário, nas descidas."],
            ["Sazonalidade", "Desempenho médio de cada moeda (face às outras 7) ou de um par em cada mês, nos últimos 10, 15 ou 20 anos completos.", "Vale mais a consistência (★ = ≥ 70% dos anos na mesma direção) do que a média, que pode vir de um só ano. É contexto, não sinal: confirma com macro e técnica."],
            ["Sazonalidade na pré-operação", "O padrão do par no mês atual e no seguinte (15 anos); aviso quando vais contra (ou a favor) de um padrão ★.", "Contexto: um padrão sazonal nunca justifica sozinho uma entrada. O diário mostra se o respeitar te ajuda."],
            ["Movimento esticado", "O que o par já andou em 4 semanas, face ao habitual do último ano, e se os especuladores entraram depressa do mesmo lado.", "O aviso aparece quando vais seguir um movimento que já andou muito. No teste 2004–2026, segui-lo acertou 36 a 42% das vezes nas 2 semanas seguintes. Não é um sinal para inverter."],
            ["R", "Resultado em múltiplos do risco.", "+1R = ganhaste o que arriscaste. Permite comparar operações de tamanhos diferentes."],
          ]}
        />
      </Section>

      <Section id="dados" title="De onde vêm os dados">
        <Table
          head={["Dado", "Fonte", "Atualização", "Nota"]}
          rows={[
            ["Inflação e desemprego", "OCDE", "Automática, segundas e quintas", "Publicados com 1–3 meses de atraso; a app marca “ANTIGO” se > 4 meses."],
            ["Taxas de juro", "Tu, em “Editar leitura” no Macro", "Após cada reunião", "O cartão de cada moeda mostra a origem e a data."],
            ["Leitura dos bancos centrais", "Tu (manual)", "Após cada reunião", "Podes usar a análise de IA como apoio."],
            ["Preços (D1, H4, H1)", "Twelve Data", "D1 diária; H4/H1 a cada ~15 min", "Não são os preços da IC Markets (diferenças pequenas)."],
            ["Conversão do pip para EUR", "BCE (taxas de referência)", "Diária (~16h CET)", "Diferença tipicamente < 0,2% no valor do pip."],
            ["VIX", "CBOE", "Diária", "Parte do sentimento de risco."],
            ["Retalho", "Myfxbook", "Cache de 1 hora", "Contas de retalho ligadas ao Myfxbook."],
            ["COT", "CFTC (Legacy e TFF)", "Semanal: dados de terça, publicados à sexta ~20h30 (Lisboa)", "Futuros CME; o USD usa o índice do dólar (ICE)."],
            ["Sazonalidade", "Twelve Data (fechos mensais)", "Recalculada uma vez por dia", "1 pedido (7 pares vs USD); o mês em curso fica de fora."],
            ["Eventos", "Tu (manual)", "Semanal", "Lista pré-definida por moeda."],
          ]}
        />
      </Section>

      <Section id="custos" title="Custos e limites">
        <Table
          head={["Serviço", "Para quê", "Custo", "Limites a conhecer"]}
          rows={[
            ["Vercel (Hobby)", "Alojamento da app", "Grátis", "Só para uso pessoal e não comercial."],
            ["Supabase (Free)", "Base de dados, login, capturas", "Grátis", "500 MB de dados, 1 GB de imagens; sem cópias recuperáveis (exporta tu); pausa após 7 dias sem uso (evitado por uma tarefa automática)."],
            ["Twelve Data (Basic)", "Preços", "Grátis", "8 pedidos/min e 800/dia (a app usa cache; se o limite for atingido, tenta de novo sozinha)."],
            ["OCDE, BCE, CBOE, CFTC", "Macro, conversão, VIX, COT", "Grátis", "—"],
            ["Myfxbook", "Sentimento do retalho", "Grátis", "Usa as credenciais da tua conta Myfxbook (guardadas só na Vercel)."],
            ["Anthropic (Claude)", "Análise de discursos e revisão semanal", "Pago por uso: ~0,05–0,30 $ por análise ou revisão", "Respeita o limite mensal que definiste na consola da Anthropic."],
            ["GitHub", "Código e tarefas automáticas", "Grátis", "—"],
          ]}
        />
        <p>Custo mensal típico: só a IA — com 10 a 20 análises e 4 revisões semanais por mês, menos de 4 €.</p>
      </Section>

      <Section id="seguranca" title="Segurança e cópias de segurança">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>A tua conta tem verificação em dois passos (2FA). Guarda o acesso à app de autenticação num sítio seguro.</li>
          <li>A app nunca guarda credenciais da IC Markets nem do MetaTrader.</li>
          <li>
            Exporta os teus dados uma vez por mês (<L href="/conta">Conta → Cópias de segurança</L>). O painel lembra-te se passar mais de um mês.
          </li>
          <li>Nunca partilhes chaves (Anthropic, Twelve Data, Myfxbook) em mensagens — estão guardadas como segredos na Vercel.</li>
        </ul>
      </Section>

      <Section id="problemas" title="Se algo falhar">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>“Limite de pedidos por minuto”: espera 1 minuto — a app tenta de novo sozinha.</li>
          <li>Um bloco aparece como “indisponível”: a fonte externa falhou; a app continua a funcionar sem esse componente e volta a tentar em minutos.</li>
          <li>Página de erro com código: carrega em “Tentar de novo”; se persistir, guarda o código para diagnóstico.</li>
          <li>Dados macro com etiqueta “ANTIGO”: a OCDE ainda não publicou dados recentes dessa economia (é normal no desemprego suíço).</li>
        </ul>
      </Section>

      <Disclaimer source="FX Market Drivers Pro — aplicação pessoal" />
    </>
  );
}
