import * as React from "react";
import { type Intervals } from "./chart-intervals.js";
import { type BarListProps, type FunnelProps, type HeatmapProps, type HistogramProps } from "./chart-plots.js";
type Sample = number | null | undefined;
type Domain = readonly [number, number];
export type RingProps = {
    value: number | null;
    max: number;
    color: string;
    size?: number;
    label?: string;
    className?: string;
};
export type AreaProps = {
    label: string;
    values: readonly Sample[];
    color?: string;
    domain?: Domain;
    className?: string;
    height?: number;
    connectNulls?: boolean;
};
export type ChartSeries = {
    label: string;
    values: readonly Sample[];
    color?: string;
    side?: "left" | "right";
    opacity?: number;
    connectNulls?: boolean;
    /** Columns only: write each value above 0 over its column. */
    print?: boolean;
};
export type PlotProps = {
    label: string;
    labels: readonly string[];
    series: readonly ChartSeries[];
    height?: number;
    domain?: Domain;
    rightDomain?: Domain;
    unit?: string;
    rightUnit?: string;
    smooth?: boolean;
    partialIndex?: number;
    legend?: boolean;
    connectNulls?: boolean;
    className?: string;
    empty?: string;
};
export type ColumnsProps = PlotProps & Intervals & {
    /** "all" names every group in full. Where the columns have no room for that, the groups become rows of bars. */
    names?: "all";
};
export declare function Ring({ value, max, color, label, size, className }: RingProps): React.JSX.Element;
export declare function Area({ label, values, color, height, className, domain, connectNulls }: AreaProps): React.JSX.Element;
export declare function AreaChart(props: PlotProps): React.JSX.Element;
export declare function GroupedColumns(props: ColumnsProps): React.JSX.Element;
type ResourceSample = {
    label: string;
    mem: Sample;
    cpu: Sample;
};
export declare function ResourceAreas({ series }: {
    series: readonly ResourceSample[];
}): React.JSX.Element;
type Workload = {
    name: string;
    jobs: Sample;
    images: Sample;
    gpuMin: Sample;
    errors: Sample;
};
export declare function WorkloadBars({ perMac }: {
    perMac: readonly Workload[];
}): React.JSX.Element;
export type { BarListProps, FunnelProps, HeatmapProps, HistogramProps };
export declare const BarList: (props: BarListProps & {
    ref?: React.Ref<HTMLElement>;
}) => React.JSX.Element;
export declare const Heatmap: (props: HeatmapProps & {
    ref?: React.Ref<HTMLElement>;
}) => React.JSX.Element;
export declare const Funnel: (props: FunnelProps & {
    ref?: React.Ref<HTMLElement>;
}) => React.JSX.Element;
export declare const Histogram: (props: HistogramProps & {
    ref?: React.Ref<HTMLElement>;
}) => React.JSX.Element;
