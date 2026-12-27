import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';

export interface ChartDatum {
  label: string;
  value: number;
}

const AXIS_TICK = { fill: 'var(--color-text-muted)', fontSize: 12 };
const ACCENT = 'var(--color-accent)';

/**
 * Bar chart for the statistics page (ADR-14: Recharts, loaded only there). It is decorative for
 * screen readers: every chart sits in a figure whose caption and table hold the same numbers.
 * Colours come from the design tokens, so light and dark mode need nothing extra.
 */
export default function StatsBarChart({
  data,
  colors,
}: {
  data: readonly ChartDatum[];
  /** One colour per bar (e.g. per learning state); defaults to the accent colour. */
  colors?: readonly string[];
}) {
  return (
    <div aria-hidden="true" className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...data]}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          // Recharts would make the chart focusable; the table is the accessible version.
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-border)' }}
            interval="preserveStartEnd"
          />
          <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
          <Bar
            dataKey="value"
            isAnimationActive={false}
            shape={(bar: BarShapeProps) => (
              <Rectangle
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                radius={[3, 3, 0, 0]}
                fill={colors?.[bar.index] ?? ACCENT}
              />
            )}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
