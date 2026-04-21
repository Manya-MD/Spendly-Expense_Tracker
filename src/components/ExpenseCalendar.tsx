import { useMemo } from "react";
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth } from "date-fns";
import type { Expense } from "@/lib/types";
import { getCategory } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/hooks/use-currency";

interface ExpenseCalendarProps {
  monthDate: Date;
  expenses: Expense[];
  onSelectDate?: (date: Date) => void;
  selectedDate?: Date | null;
}

export function ExpenseCalendar({ monthDate, expenses, onSelectDate, selectedDate }: ExpenseCalendarProps) {
  const { symbol, convert } = useCurrency();
  const days = useMemo(() => {
    const start = startOfMonth(monthDate);
    const end = endOfMonth(monthDate);
    return eachDayOfInterval({ start, end });
  }, [monthDate]);

  // Group expenses by date string
  const byDay = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of expenses) {
      const d = parseISO(e.expense_date);
      if (!isSameMonth(d, monthDate)) continue;
      const key = format(d, "yyyy-MM-dd");
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return map;
  }, [expenses, monthDate]);

  const firstDayOffset = startOfMonth(monthDate).getDay(); // Sun=0
  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="w-full">
      <h3 className="text-center text-lg sm:text-xl font-semibold mb-4">{format(monthDate, "MMMM yyyy")}</h3>
      <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs text-muted-foreground mb-2">
        {weekDays.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayExpenses = byDay.get(key) ?? [];
          const total = dayExpenses.reduce((s, e) => s + Number(e.amount), 0);
          const hasExpenses = dayExpenses.length > 0;
          // Pick the category with the highest spend that day for the dot color
          const dominantCat = hasExpenses
            ? Array.from(
                dayExpenses.reduce((m, e) => {
                  m.set(e.category, (m.get(e.category) ?? 0) + Number(e.amount));
                  return m;
                }, new Map<string, number>())
              ).sort((a, b) => b[1] - a[1])[0][0]
            : null;
          const isSelected = selectedDate && isSameDay(selectedDate, day);
          const isToday = isSameDay(day, new Date());

          return (
            <button
              type="button"
              key={key}
              onClick={() => onSelectDate?.(day)}
              className={cn(
                "relative aspect-square rounded-xl flex flex-col items-center justify-center transition-all",
                "hover:scale-105 hover:shadow-md",
                hasExpenses ? "bg-accent/40" : "bg-transparent",
                isSelected && "ring-2 ring-primary",
                isToday && !isSelected && "ring-1 ring-primary/40"
              )}
              style={
                hasExpenses && dominantCat
                  ? { background: `color-mix(in oklab, ${getCategory(dominantCat).hex} 18%, transparent)` }
                  : undefined
              }
            >
              <span className={cn("text-sm sm:text-base font-semibold", hasExpenses ? "text-foreground" : "text-muted-foreground")}>
                {format(day, "d")}
              </span>
              {hasExpenses && (
                <span className="text-[9px] sm:text-[10px] font-medium text-foreground/70 mt-0.5">
                  {symbol}{(() => {
                    const c = convert(total);
                    return c >= 1000 ? `${(c / 1000).toFixed(1)}k` : c.toFixed(0);
                  })()}
                </span>
              )}
              {hasExpenses && (
                <span
                  className="absolute bottom-1 size-1.5 rounded-full"
                  style={{ background: dominantCat ? getCategory(dominantCat).hex : "var(--primary)" }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
