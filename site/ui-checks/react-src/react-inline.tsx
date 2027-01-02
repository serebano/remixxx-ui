"use client";
import { createElement, type ReactElement, type SVGProps } from "react";
import * as ui from "./index.js";

type TrendProps = { label: string; values: readonly (number | null)[]; smooth?: false; partialIndex?: number; color?: string; className?: string };
export function Trend({ label, values, color, className, bars = false, height = 32, partialIndex, smooth }:
  TrendProps & { bars?: boolean; height?: number }) {
  const size = { width: "100%", height: height + "px" };
  return <span style={{ color }} className={className}>
    {values.length > 0 && <span className="rd-inline-host">{ui.sparkline<ReactElement>(label, values, bars ? "bars" : "line", (tag, props, ...children) =>
      createElement<SVGProps<SVGSVGElement>>(tag, tag === "svg" ? { ...props, preserveAspectRatio: "none", style: size } : props, ...children), { partialIndex, smooth })}</span>}
  </span>;
}

export function TrendBars(props: TrendProps) {
  return <Trend {...props} bars height={20} />;
}

export function Distribution({ label, segments, tone, height = 16 }: {
  label: string; segments: Parameters<typeof ui.stackedMeter>[1]; height?: number; tone?: "neutral";
}) {
  const visible = segments.filter(s => Number.isFinite(s.value) && s.value > 0), peak = Math.max(...visible.map(s => s.value));
  return <div className="rd-control-host"><div className="rd-stacked-meter" data-component="StackedMeter" role="img"
    aria-label={[label, ...visible.map(s => s.description)].join(", ")} style={{ height: height + "px" }}>
    {visible.map((s, i) => <span key={i} title={s.description} style={{ flex: s.value / peak + " 1 0%", backgroundColor: tone === "neutral" ? "var(--ui-tertiary)" : s.color }} />)}
  </div></div>;
}
