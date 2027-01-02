"use client";
import { createElement, type ReactElement, type SVGProps } from "react";
import * as ui from "./index.js";
import { distribution } from "./chart-samples.js";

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
  const {name, bars} = distribution(label, segments, tone);
  return <div className="rd-control-host"><div className="rd-stacked-meter" data-component="StackedMeter" role="img"
    aria-label={name} style={{ height: height + "px" }}>
    {bars.map(({title,...style}, i) => <span key={i} title={title} style={style} />)}
  </div></div>;
}
