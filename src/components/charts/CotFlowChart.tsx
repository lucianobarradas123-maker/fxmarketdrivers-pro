"use client";

import { createChart, HistogramSeries, LineSeries, type Time } from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { WeekFlow } from "@/lib/cot";

const UP = "#5aa9ff";
const DOWN = "#f5a04a";

/**
 * Três painéis com a mesma escala de tempo:
 *  1) variação da posição líquida; 2) compras abertas (+) / fechadas (−); 3) vendas abertas (+) / fechadas (−).
 */
export function CotFlowChart({ flows, ariaLabel }: { flows: WeekFlow[]; ariaLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: { background: { color: "#121820" }, textColor: "#93a0af", fontFamily: "var(--font-plex-mono), monospace", attributionLogo: true },
      grid: { vertLines: { color: "#1a222c" }, horzLines: { color: "#1a222c" } },
      rightPriceScale: { borderColor: "#1a222c" },
      timeScale: { borderColor: "#1a222c" },
      localization: { locale: "pt-PT", priceFormatter: (p: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 }).format(p) },
      crosshair: { mode: 0 },
    });
    const t = (d: string) => d as Time;
    const net = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false, title: "Δ líquida" }, 0);
    net.setData(flows.map((f) => ({ time: t(f.date), value: f.dNet, color: f.dNet >= 0 ? UP : DOWN })));
    const longs = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false, title: "Compras: abertas + / fechadas −" }, 1);
    longs.setData(flows.map((f) => ({ time: t(f.date), value: f.dLong, color: f.dLong >= 0 ? UP : "#2b4a6e" })));
    const shorts = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false, title: "Vendas: abertas + / fechadas −" }, 2);
    shorts.setData(flows.map((f) => ({ time: t(f.date), value: f.dShort, color: f.dShort >= 0 ? DOWN : "#6b4a24" })));
    // Linha de zero em cada painel, para ler o sinal das barras.
    for (const pane of [0, 1, 2]) {
      const z = chart.addSeries(LineSeries, { color: "#3a4654", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pane);
      z.setData(flows.map((f) => ({ time: t(f.date), value: 0 })));
    }
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [flows]);

  return <div ref={ref} style={{ height: 480 }} className="w-full" role="img" aria-label={ariaLabel} />;
}
