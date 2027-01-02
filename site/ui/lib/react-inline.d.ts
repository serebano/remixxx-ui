import * as ui from "./index.js";
type TrendProps = {
    label: string;
    values: readonly (number | null)[];
    smooth?: false;
    partialIndex?: number;
    color?: string;
    className?: string;
};
export declare function Trend({ label, values, color, className, bars, height, partialIndex, smooth }: TrendProps & {
    bars?: boolean;
    height?: number;
}): import("react").JSX.Element;
export declare function TrendBars(props: TrendProps): import("react").JSX.Element;
export declare function Distribution({ label, segments, tone, height }: {
    label: string;
    segments: Parameters<typeof ui.stackedMeter>[1];
    height?: number;
    tone?: "neutral";
}): import("react").JSX.Element;
export {};
