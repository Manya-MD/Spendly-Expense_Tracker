import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth, isWithinInterval, parseISO } from "date-fns";
import type { Expense } from "@/lib/types";
import { TrendingUp } from "lucide-react";
import { useCurrency } from "@/hooks/use-currency";

interface TrendsChartProps {
  expenses: Expense[];
  monthDate: Date;
  budget: number;
}

export function TrendsChart({ expenses, monthDate, budget }: TrendsChartProps) {
  const { format: fmt } = useCurrency();
  const data = useMemo(() => {
    const arr: { label: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(monthDate, i);
      const total = expenses
        .filter((e) => isWithinInterval(parseISO(e.expense_date), { start: startOfMonth(d), end: endOfMonth(d) }))
        .reduce((s, e) => s + Number(e.amount), 0);
      arr.push({ label: format(d, "MMM"), total: Number(total.toFixed(2)) });
    }
    return arr;
  }, [expenses, monthDate]);

  const avg = data.reduce((s, d) => s + d.total, 0) / Math.max(data.filter((d) => d.total > 0).length, 1);

  return (
    <Card className="p-5 border-border/60">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-primary" />
          <h3 className="font-semibold">6-month trend</h3>
        </div>
        <div className="text-xs text-muted-foreground">
          Avg {fmt(avg, { decimals: 0 })}
        </div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="trendGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--primary)" />
                <stop offset="100%" stopColor="var(--primary-glow)" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
            <YAxis stroke="var(--muted-foreground)" fontSize={11} />
            <Tooltip
              contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)" }}
              formatter={(v) => fmt(Number(v))}
            />
            {budget > 0 && (
              <ReferenceLine y={budget} stroke="var(--warning)" strokeDasharray="4 4" label={{ value: "Budget", fill: "var(--warning)", fontSize: 10, position: "right" }} />
            )}
            <Line
              type="monotone"
              dataKey="total"
              stroke="url(#trendGradient)"
              strokeWidth={3}
              dot={{ fill: "var(--primary)", r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
