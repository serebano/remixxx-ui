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
    /** Width of the line in px. Default: 6, and a sixth of a ring under 36 px. */
    strokeWidth?: number;
    /** From the edge of the box to the middle of the line, in px. Default: half the line and 1, which is 4. */
    inset?: number;
    /** Size of the percentage in px. Default: 13, and less in a ring under 56 px. */
    labelSize?: number;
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
    /**
     * The words of the ticks on the value scales; the unit follows them. Default: on a plot of time slots the short
     * form (950, 2.5k, 200k, 1.2M), elsewhere the number as it is.
     */
    formatTick?: (value: number) => string;
    /** Moves the tick labels, in px: `x` those of the value scale sideways, `y` those under the plot downwards. */
    tickOffset?: {
        x?: number;
        y?: number;
    };
    /** Colour of the line the marks stand on. Default: firmer than the grid on a plot of time slots, the grid's elsewhere. */
    baselineColor?: string;
    /** Ends of the lines of an area. Default: round. */
    lineCap?: "round" | "butt";
    /**
     * Where the legend starts. true: under the left edge of the plot; a number: that many px from the start.
     * false: centred. Default: true on a plot with intervals (bands, a target, an overlaid line, a stack or a partial slot).
     */
    legendInset?: boolean | number;
};
export type ColumnsProps = PlotProps & Intervals & {
    /** "all" names every group in full. Where the columns have no room for that, the groups become rows of bars. */
    names?: "all";
};
export declare function Ring({ value, max, color, label, size, className, strokeWidth, inset, labelSize }: RingProps): React.JSX.Element;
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
