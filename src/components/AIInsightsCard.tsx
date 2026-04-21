import { useEffect, useState, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, RefreshCw, TrendingUp, AlertTriangle, Lightbulb, Trophy, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Expense } from "@/lib/types";
import { startOfMonth, endOfMonth, subMonths, parseISO, isWithinInterval, format } from "date-fns";
import { toast } from "sonner";

interface AIInsightsCardProps {
  expenses: Expense[];
  monthDate: Date;
  budget: number;
}

interface Insight {
  type: "trend" | "warning" | "tip" | "win";
  title: string;
  message: string;
}

const ICONS = {
  trend: TrendingUp,
  warning: AlertTriangle,
  tip: Lightbulb,
  win: Trophy,
};

const COLORS = {
  trend: "var(--chart-2)",
  warning: "var(--warning)",
  tip: "var(--chart-4)",
  win: "var(--success)",
};

export function AIInsightsCard({ expenses, monthDate, budget }: AIInsightsCardProps) {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  const generate = useCallback(async () => {
    const monthStart = startOfMonth(monthDate);
    const monthEnd = endOfMonth(monthDate);
    const prevDate = subMonths(monthDate, 1);
    const prevStart = startOfMonth(prevDate);
    const prevEnd = endOfMonth(prevDate);

    const monthExp = expenses.filter((e) =>
      isWithinInterval(parseISO(e.expense_date), { start: monthStart, end: monthEnd })
    );
    const prevExp = expenses.filter((e) =>
      isWithinInterval(parseISO(e.expense_date), { start: prevStart, end: prevEnd })
    );

    if (monthExp.length === 0) {
      toast.info("Add some expenses first to get AI insights");
      return;
    }

    const summarize = (list: Expense[]) => {
      const map = new Map<string, { total: number; count: number }>();
      for (const e of list) {
        const cur = map.get(e.category) ?? { total: 0, count: 0 };
        map.set(e.category, { total: cur.total + Number(e.amount), count: cur.count + 1 });
      }
      return Array.from(map.entries()).map(([category, v]) => ({ category, ...v }));
    };

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-insights", {
        body: {
          currentMonth: {
            label: format(monthDate, "MMMM yyyy"),
            total: monthExp.reduce((s, e) => s + Number(e.amount), 0),
            byCategory: summarize(monthExp),
          },
          previousMonth: {
            label: format(prevDate, "MMMM yyyy"),
            total: prevExp.reduce((s, e) => s + Number(e.amount), 0),
            byCategory: summarize(prevExp),
          },
          budget,
          topExpenses: [...monthExp]
            .sort((a, b) => Number(b.amount) - Number(a.amount))
            .slice(0, 5)
            .map((e) => ({
              category: e.category,
              amount: Number(e.amount),
              description: e.description,
              date: e.expense_date,
            })),
        },
      });

      if (error) {
        const msg = error.message || "Failed to generate insights";
        if (msg.includes("429")) toast.error("Too many requests, try in a minute");
        else if (msg.includes("402")) toast.error("AI credits exhausted");
        else toast.error(msg);
        return;
      }
      if (data?.error) {
        toast.error(data.error);
        return;
      }
      setInsights(data?.insights ?? []);
      setHasGenerated(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate insights");
    } finally {
      setLoading(false);
    }
  }, [expenses, monthDate, budget]);

  // Auto-generate once when there's enough data
  useEffect(() => {
    if (!hasGenerated && expenses.length >= 3 && !loading) {
      generate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses.length]);

  return (
    <Card className="p-5 border-border/60 overflow-hidden relative" style={{ background: "var(--gradient-card)" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-xl flex items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
            <Sparkles className="size-4 text-primary-foreground" />
          </div>
          <h3 className="font-semibold">AI Insights</h3>
        </div>
        <Button variant="ghost" size="sm" onClick={generate} disabled={loading} aria-label="Regenerate insights">
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
        </Button>
      </div>

      {loading && insights.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3 animate-pulse">
              <div className="size-9 rounded-xl bg-accent/40 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/3 bg-accent/40 rounded" />
                <div className="h-3 w-full bg-accent/30 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : insights.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-muted-foreground mb-3">
            {expenses.length < 3 ? "Add a few expenses to unlock personalized insights" : "Tap refresh to generate insights"}
          </p>
          {expenses.length >= 3 && (
            <Button size="sm" onClick={generate} disabled={loading} style={{ background: "var(--gradient-primary)" }}>
              <Sparkles className="size-3.5 mr-1" /> Generate
            </Button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {insights.map((ins, i) => {
            const type = (["trend", "warning", "tip", "win"] as const).includes(ins.type as never) ? ins.type : "tip";
            const Icon = ICONS[type as keyof typeof ICONS];
            const color = COLORS[type as keyof typeof COLORS];
            return (
              <li key={i} className="flex gap-3 items-start">
                <div
                  className="size-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: `color-mix(in oklab, ${color} 18%, transparent)` }}
                >
                  <Icon className="size-4" style={{ color }} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm leading-tight">{ins.title}</div>
                  <div className="text-xs sm:text-sm text-muted-foreground mt-0.5">{ins.message}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
