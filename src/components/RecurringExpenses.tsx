import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Repeat } from "lucide-react";
import type { Expense } from "@/lib/types";
import { getCategory } from "@/lib/categories";
import { parseISO, differenceInDays } from "date-fns";
import { useCurrency } from "@/hooks/use-currency";

interface RecurringExpensesProps {
  expenses: Expense[];
}

interface RecurringItem {
  key: string;
  category: string;
  description: string;
  avgAmount: number;
  count: number;
  cadence: string;
  estimatedMonthly: number;
}

/** Detect repeating expenses by grouping on (category + lowercased description).
 * A group is "recurring" if it has 2+ entries spanning at least 25 days,
 * with reasonably consistent intervals (avg gap between 6 and 45 days). */
export function RecurringExpenses({ expenses }: RecurringExpensesProps) {
  const { format: fmt } = useCurrency();
  const items = useMemo<RecurringItem[]>(() => {
    const groups = new Map<string, Expense[]>();
    for (const e of expenses) {
      const desc = (e.description ?? "").trim().toLowerCase();
      if (!desc) continue;
      const key = `${e.category}::${desc}`;
      const arr = groups.get(key) ?? [];
      arr.push(e);
      groups.set(key, arr);
    }

    const result: RecurringItem[] = [];
    for (const [key, list] of groups) {
      if (list.length < 2) continue;
      const sorted = [...list].sort((a, b) => a.expense_date.localeCompare(b.expense_date));
      const span = differenceInDays(parseISO(sorted[sorted.length - 1].expense_date), parseISO(sorted[0].expense_date));
      if (span < 25) continue;
      const gaps: number[] = [];
      for (let i = 1; i < sorted.length; i++) {
        gaps.push(differenceInDays(parseISO(sorted[i].expense_date), parseISO(sorted[i - 1].expense_date)));
      }
      const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
      if (avgGap < 6 || avgGap > 45) continue;

      const avgAmount = list.reduce((s, e) => s + Number(e.amount), 0) / list.length;
      const cadence = avgGap <= 10 ? "Weekly" : avgGap <= 20 ? "Bi-weekly" : "Monthly";
      const estimatedMonthly = cadence === "Weekly" ? avgAmount * 4 : cadence === "Bi-weekly" ? avgAmount * 2 : avgAmount;
      const [, desc] = key.split("::");

      result.push({
        key,
        category: list[0].category,
        description: list[0].description ?? desc,
        avgAmount,
        count: list.length,
        cadence,
        estimatedMonthly,
      });
    }

    return result.sort((a, b) => b.estimatedMonthly - a.estimatedMonthly).slice(0, 5);
  }, [expenses]);

  const totalMonthly = items.reduce((s, i) => s + i.estimatedMonthly, 0);

  if (items.length === 0) {
    return (
      <Card className="p-5 border-border/60">
        <div className="flex items-center gap-2 mb-3">
          <Repeat className="size-4 text-primary" />
          <h3 className="font-semibold">Recurring expenses</h3>
        </div>
        <p className="text-sm text-muted-foreground py-4 text-center">
          No recurring expenses detected yet. Add similar expenses across months to spot patterns.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5 border-border/60">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Repeat className="size-4 text-primary" />
          <h3 className="font-semibold">Recurring expenses</h3>
        </div>
        <Badge variant="secondary" className="text-xs">~{fmt(totalMonthly, { decimals: 0 })}/mo</Badge>
      </div>
      <ul className="space-y-2">
        {items.map((item) => {
          const cat = getCategory(item.category);
          const Icon = cat.icon;
          return (
            <li key={item.key} className="flex items-center gap-3 p-3 rounded-xl bg-accent/30">
              <div
                className="size-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `color-mix(in oklab, ${cat.hex} 22%, transparent)` }}
              >
                <Icon className="size-5" style={{ color: cat.hex }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate capitalize">{item.description}</div>
                <div className="text-xs text-muted-foreground">
                  {item.cadence} · {item.count} times · avg {fmt(item.avgAmount, { decimals: 0 })}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold text-sm">{fmt(item.estimatedMonthly, { decimals: 0 })}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">per mo</div>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
