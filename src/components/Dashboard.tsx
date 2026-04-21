import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import type { Expense, Budget } from "@/lib/types";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BudgetRing } from "@/components/BudgetRing";
import { ExpenseCalendar } from "@/components/ExpenseCalendar";
import { ExpenseDialog } from "@/components/ExpenseDialog";
import { BudgetDialog } from "@/components/BudgetDialog";
import { AIInsightsCard } from "@/components/AIInsightsCard";
import { QuickAddBar } from "@/components/QuickAddBar";
import { TrendsChart } from "@/components/TrendsChart";
import { RecurringExpenses } from "@/components/RecurringExpenses";
import { OnboardingTour } from "@/components/OnboardingTour";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { Plus, Wallet, TrendingUp, TrendingDown, Receipt, Pencil, Trash2, LogOut, Sun, Moon, Target, AlertTriangle, Calendar as CalendarIcon, Table as TableIcon, Wifi } from "lucide-react";
import { format, parseISO, startOfMonth, endOfMonth, subMonths, isWithinInterval } from "date-fns";
import { toast } from "sonner";
import { useCurrency } from "@/hooks/use-currency";
import { CurrencySelect } from "@/components/CurrencySelect";

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function Dashboard() {
  const { user, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { format: fmt } = useCurrency();
  const [realtimeOn, setRealtimeOn] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState<string>("");

  // Filters
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [compareMonth, setCompareMonth] = useState<string>("none"); // "prev" | "none"
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  // View toggle: false=calendar, true=table (per spec: off=month/calendar, on=table)
  const [showTable, setShowTable] = useState(false);
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<Date | null>(null);

  // Dialogs
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false);

  // Redirect if not authed
  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [authLoading, user, navigate]);

  const fetchAll = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: exp, error: e1 }, { data: bud, error: e2 }, { data: prof }] = await Promise.all([
      supabase.from("expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("budgets").select("*"),
      supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle(),
    ]);
    if (e1) toast.error(e1.message);
    if (e2) toast.error(e2.message);
    setExpenses((exp ?? []) as Expense[]);
    setBudgets((bud ?? []) as Budget[]);
    setDisplayName(prof?.display_name ?? user.email?.split("@")[0] ?? "");
    setLoading(false);
  };

  useEffect(() => {
    if (user) fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Realtime sync — listen to inserts/updates/deletes on this user's expenses & budgets
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`user-data-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "expenses", filter: `user_id=eq.${user.id}` },
        () => fetchAll()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "budgets", filter: `user_id=eq.${user.id}` },
        () => fetchAll()
      )
      .subscribe((status) => {
        setRealtimeOn(status === "SUBSCRIBED");
      });
    return () => {
      supabase.removeChannel(channel);
      setRealtimeOn(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Selected month range
  const monthDate = useMemo(() => new Date(selectedYear, selectedMonth - 1, 1), [selectedYear, selectedMonth]);
  const monthStart = useMemo(() => startOfMonth(monthDate), [monthDate]);
  const monthEnd = useMemo(() => endOfMonth(monthDate), [monthDate]);

  // Apply filters
  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const d = parseISO(e.expense_date);
      if (!isWithinInterval(d, { start: monthStart, end: monthEnd })) return false;
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (dateFrom && d < parseISO(dateFrom)) return false;
      if (dateTo && d > parseISO(dateTo)) return false;
      return true;
    });
  }, [expenses, monthStart, monthEnd, categoryFilter, dateFrom, dateTo]);

  // Selected month total (raw, before secondary filters — used for budget ring)
  const monthExpenses = useMemo(
    () => expenses.filter((e) => isWithinInterval(parseISO(e.expense_date), { start: monthStart, end: monthEnd })),
    [expenses, monthStart, monthEnd]
  );
  const monthTotal = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const filteredTotal = filtered.reduce((s, e) => s + Number(e.amount), 0);

  // Budget for selected month
  const currentBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth && b.year === selectedYear)?.amount ?? 0,
    [budgets, selectedMonth, selectedYear]
  );

  // Previous month totals (for compare + cards)
  const prevMonthDate = subMonths(monthDate, 1);
  const prevMonthExpenses = expenses.filter((e) =>
    isWithinInterval(parseISO(e.expense_date), { start: startOfMonth(prevMonthDate), end: endOfMonth(prevMonthDate) })
  );
  const prevMonthTotal = prevMonthExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const monthOverMonth = prevMonthTotal > 0 ? ((monthTotal - prevMonthTotal) / prevMonthTotal) * 100 : 0;

  // Pie data — by category for current filtered set
  const pieData = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filtered) map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount));
    return Array.from(map.entries()).map(([cat, value]) => ({
      name: getCategory(cat).label,
      value,
      hex: getCategory(cat).hex,
    }));
  }, [filtered]);

  // Bar data — last 6 months (or compare mode shows current vs prev side by side per category)
  const barData = useMemo(() => {
    if (compareMonth === "prev") {
      // Per-category: current vs previous
      const cats = new Set<string>([...monthExpenses.map((e) => e.category), ...prevMonthExpenses.map((e) => e.category)]);
      return Array.from(cats).map((cat) => {
        const cur = monthExpenses.filter((e) => e.category === cat).reduce((s, e) => s + Number(e.amount), 0);
        const prev = prevMonthExpenses.filter((e) => e.category === cat).reduce((s, e) => s + Number(e.amount), 0);
        return { label: getCategory(cat).label, current: cur, previous: prev };
      });
    }
    // Last 6 months totals
    const arr: { label: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(monthDate, i);
      const total = expenses
        .filter((e) => isWithinInterval(parseISO(e.expense_date), { start: startOfMonth(d), end: endOfMonth(d) }))
        .reduce((s, e) => s + Number(e.amount), 0);
      arr.push({ label: format(d, "MMM"), total });
    }
    return arr;
  }, [expenses, monthExpenses, prevMonthExpenses, monthDate, compareMonth]);

  // Highest category
  const topCategory = pieData.length > 0 ? [...pieData].sort((a, b) => b.value - a.value)[0] : null;

  // Budget warning (>= 80%)
  const budgetPct = currentBudget > 0 ? monthTotal / currentBudget : 0;
  const showWarning = currentBudget > 0 && budgetPct >= 0.8;
  const overBudget = currentBudget > 0 && monthTotal > currentBudget;

  // Budget threshold toast alerts (dedup per month/threshold via localStorage)
  useEffect(() => {
    if (currentBudget <= 0 || monthTotal <= 0) return;
    if (typeof window === "undefined") return;
    const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
    const checkAndAlert = (threshold: number, label: string, isError: boolean) => {
      if (budgetPct < threshold) return;
      const key = `spendly:alert:${monthKey}:${threshold}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
      const fn = isError ? toast.error : toast.warning;
      fn(label, {
        description: `${fmt(monthTotal, { decimals: 0 })} of ${fmt(currentBudget, { decimals: 0 })} budget used`,
      });
    };
    checkAndAlert(1, `Over budget for ${format(monthDate, "MMMM")}!`, true);
    checkAndAlert(0.8, `80% of your ${format(monthDate, "MMMM")} budget used`, false);
  }, [budgetPct, currentBudget, monthTotal, selectedMonth, selectedYear, monthDate]);

  const handleEdit = (e: Expense) => {
    setEditingExpense(e);
    setExpenseDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Expense deleted");
    fetchAll();
  };

  const handleAdd = () => {
    setEditingExpense(null);
    setExpenseDialogOpen(true);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth" });
  };

  const yearOptions = useMemo(() => {
    const years = new Set<number>([today.getFullYear()]);
    expenses.forEach((e) => years.add(parseISO(e.expense_date).getFullYear()));
    return Array.from(years).sort((a, b) => b - a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses]);

  // Filter table by selected calendar date when in calendar view
  const calendarFilteredList = calendarSelectedDate
    ? monthExpenses.filter((e) => e.expense_date === format(calendarSelectedDate, "yyyy-MM-dd"))
    : [];

  if (authLoading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-background/80 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--gradient-primary)" }}>
              <Wallet className="size-5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base sm:text-lg leading-none">Spendly</div>
              <div className="text-[11px] text-muted-foreground truncate">Hi, {displayName} 👋</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md border border-border/60 text-[10px] uppercase tracking-wider"
              title={realtimeOn ? "Realtime sync active — changes appear instantly across devices" : "Connecting realtime sync…"}
            >
              <span className={`size-1.5 rounded-full ${realtimeOn ? "bg-success animate-pulse" : "bg-muted-foreground/40"}`} />
              <Wifi className={`size-3 ${realtimeOn ? "text-success" : "text-muted-foreground"}`} />
              <span className="text-muted-foreground">{realtimeOn ? "Live" : "…"}</span>
            </div>
            <CurrencySelect />
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Budget warning */}
        {showWarning && (
          <Alert variant={overBudget ? "destructive" : "default"} className={overBudget ? "" : "border-warning/50 bg-warning/10"}>
            <AlertTriangle className="size-4" />
            <AlertTitle>{overBudget ? "Over budget!" : "Budget warning"}</AlertTitle>
            <AlertDescription>
              You've used {Math.round(budgetPct * 100)}% of your {fmt(currentBudget, { decimals: 0 })} budget for {format(monthDate, "MMMM")}.
            </AlertDescription>
          </Alert>
        )}

        {/* Quick AI add */}
        <QuickAddBar onAdded={fetchAll} />


        <Card className="p-4 border-border/60">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Month</Label>
              <Select value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((m, i) => (
                    <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Year</Label>
              <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Compare</Label>
              <Select value={compareMonth} onValueChange={setCompareMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Last 6 months</SelectItem>
                  <SelectItem value="prev">vs Previous month</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">From</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>
        </Card>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard icon={Receipt} label="This month" value={fmt(monthTotal, { decimals: 0 })} accent="var(--chart-1)" />
          <StatCard
            icon={monthOverMonth >= 0 ? TrendingUp : TrendingDown}
            label="vs last month"
            value={prevMonthTotal === 0 ? "—" : `${monthOverMonth >= 0 ? "+" : ""}${monthOverMonth.toFixed(0)}%`}
            accent={monthOverMonth >= 0 ? "var(--destructive)" : "var(--success)"}
          />
          <StatCard icon={Receipt} label="Transactions" value={String(monthExpenses.length)} accent="var(--chart-2)" />
          <StatCard
            icon={Target}
            label="Budget"
            value={currentBudget > 0 ? fmt(currentBudget, { decimals: 0 }) : "Set"}
            accent="var(--chart-4)"
            onClick={() => setBudgetDialogOpen(true)}
          />
        </div>

        {/* Hero: total + budget ring (image 1 inspired) */}
        <Card className="p-6 sm:p-8 border-border/60 overflow-hidden relative" style={{ background: "var(--gradient-card)" }}>
          <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10">
            <BudgetRing spent={monthTotal} budget={currentBudget} size={220} />
            <div className="flex-1 text-center sm:text-left">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">Total spent · {format(monthDate, "MMMM yyyy")}</div>
              <div className="text-4xl sm:text-5xl font-bold tracking-tight mt-2">{fmt(monthTotal)}</div>
              {currentBudget > 0 ? (
                <div className="text-sm text-muted-foreground mt-2">
                  of {fmt(currentBudget, { decimals: 0 })} budget · {fmt(Math.max(currentBudget - monthTotal, 0), { decimals: 0 })} left
                </div>
              ) : (
                <div className="text-sm text-muted-foreground mt-2">No budget set for this month</div>
              )}
              <div className="flex flex-wrap gap-2 mt-4 justify-center sm:justify-start">
                <Button onClick={handleAdd} style={{ background: "var(--gradient-primary)" }} className="shadow-[var(--shadow-glow)]">
                  <Plus className="size-4 mr-1" /> Add expense
                </Button>
                <Button variant="outline" onClick={() => setBudgetDialogOpen(true)}>
                  <Target className="size-4 mr-1" /> {currentBudget > 0 ? "Edit budget" : "Set budget"}
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Charts: pie + bar side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <Card className="p-5 border-border/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">By category</h3>
              {topCategory && <Badge variant="secondary" className="text-xs">Top: {topCategory.name}</Badge>}
            </div>
            {pieData.length === 0 ? (
              <EmptyChart label="No expenses for the selected filters" />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={2}>
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.hex} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)" }}
                      formatter={(v) => fmt(Number(v))}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5 border-border/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">{compareMonth === "prev" ? "Current vs previous month" : "Last 6 months"}</h3>
            </div>
            {barData.length === 0 ? (
              <EmptyChart label="No data yet" />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData as Array<Record<string, string | number>>}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                    <Tooltip
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)" }}
                      formatter={(v) => fmt(Number(v))}
                    />
                    {compareMonth === "prev" ? (
                      <>
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="previous" fill="var(--chart-2)" radius={[8, 8, 0, 0]} name="Previous" />
                        <Bar dataKey="current" fill="var(--chart-1)" radius={[8, 8, 0, 0]} name="Current" />
                      </>
                    ) : (
                      <Bar dataKey="total" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* AI insights + recurring */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <AIInsightsCard expenses={expenses} monthDate={monthDate} budget={currentBudget} />
          <RecurringExpenses expenses={expenses} />
        </div>

        {/* 6-month trend line */}
        <TrendsChart expenses={expenses} monthDate={monthDate} budget={currentBudget} />

        {/* View toggle */}
        <Card className="p-4 border-border/60">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarIcon className={`size-4 ${!showTable ? "text-primary" : "text-muted-foreground"}`} />
              <span className={`text-sm font-medium ${!showTable ? "" : "text-muted-foreground"}`}>Calendar</span>
            </div>
            <Switch checked={showTable} onCheckedChange={setShowTable} aria-label="Toggle calendar/table view" />
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${showTable ? "" : "text-muted-foreground"}`}>Table</span>
              <TableIcon className={`size-4 ${showTable ? "text-primary" : "text-muted-foreground"}`} />
            </div>
          </div>
        </Card>

        {/* Calendar OR Table */}
        {!showTable ? (
          <Card className="p-5 border-border/60">
            <ExpenseCalendar
              monthDate={monthDate}
              expenses={monthExpenses}
              selectedDate={calendarSelectedDate}
              onSelectDate={(d) => setCalendarSelectedDate((prev) => (prev && prev.getTime() === d.getTime() ? null : d))}
            />
            {calendarSelectedDate && (
              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold">{format(calendarSelectedDate, "EEEE, MMM d")}</h4>
                  <Button size="sm" variant="outline" onClick={() => { setEditingExpense(null); setExpenseDialogOpen(true); }}>
                    <Plus className="size-3 mr-1" /> Add
                  </Button>
                </div>
                {calendarFilteredList.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No expenses on this day.</p>
                ) : (
                  <ExpenseList expenses={calendarFilteredList} onEdit={handleEdit} onDelete={handleDelete} />
                )}
              </div>
            )}
          </Card>
        ) : (
          <Card className="p-0 border-border/60 overflow-hidden">
            <div className="p-5 flex items-center justify-between border-b border-border">
              <div>
                <h3 className="font-semibold">Transactions</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {filtered.length} expenses · {fmt(filteredTotal)}
                </p>
              </div>
              <Button onClick={handleAdd} size="sm" style={{ background: "var(--gradient-primary)" }}>
                <Plus className="size-3 mr-1" /> Add
              </Button>
            </div>
            {loading ? (
              <div className="p-12 text-center text-muted-foreground">Loading...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">No expenses match your filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-24"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((e) => {
                      const cat = getCategory(e.category);
                      const Icon = cat.icon;
                      return (
                        <TableRow key={e.id} className="group">
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="size-8 rounded-lg flex items-center justify-center" style={{ background: `color-mix(in oklab, ${cat.hex} 18%, transparent)` }}>
                                <Icon className="size-4" style={{ color: cat.hex }} />
                              </div>
                              <span className="font-medium text-sm">{cat.label}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{e.description ?? "—"}</TableCell>
                          <TableCell className="text-sm">{format(parseISO(e.expense_date), "MMM d, yyyy")}</TableCell>
                          <TableCell className="text-right font-semibold">{fmt(Number(e.amount))}</TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(e)} aria-label="Edit"><Pencil className="size-3.5" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(e.id)} aria-label="Delete"><Trash2 className="size-3.5 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        )}
      </main>

      <ExpenseDialog
        open={expenseDialogOpen}
        onOpenChange={setExpenseDialogOpen}
        expense={editingExpense}
        defaultDate={calendarSelectedDate ?? undefined}
        onSaved={fetchAll}
      />
      <BudgetDialog
        open={budgetDialogOpen}
        onOpenChange={setBudgetDialogOpen}
        month={selectedMonth}
        year={selectedYear}
        currentAmount={currentBudget}
        onSaved={fetchAll}
      />
      <OnboardingTour />
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent, onClick }: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; value: string; accent: string; onClick?: () => void }) {
  return (
    <Card
      className={`p-4 border-border/60 transition-all hover:shadow-[var(--shadow-card)] hover:-translate-y-0.5 ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
          <div className="text-xl sm:text-2xl font-bold mt-1 truncate">{value}</div>
        </div>
        <div className="size-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${accent} 18%, transparent)` }}>
          <Icon className="size-4" style={{ color: accent } as React.CSSProperties} />
        </div>
      </div>
    </Card>
  );
}

function EmptyChart({ label }: { label: string }) {
  return <div className="h-72 flex items-center justify-center text-sm text-muted-foreground">{label}</div>;
}

function ExpenseList({ expenses, onEdit, onDelete }: { expenses: Expense[]; onEdit: (e: Expense) => void; onDelete: (id: string) => void }) {
  const { format: fmt } = useCurrency();
  return (
    <ul className="space-y-2">
      {expenses.map((e) => {
        const cat = getCategory(e.category);
        const Icon = cat.icon;
        return (
          <li key={e.id} className="flex items-center gap-3 p-3 rounded-xl bg-accent/30 hover:bg-accent/50 transition-colors group">
            <div className="size-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${cat.hex} 22%, transparent)` }}>
              <Icon className="size-5" style={{ color: cat.hex }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm truncate">{cat.label}</div>
              <div className="text-xs text-muted-foreground truncate">{e.description ?? "—"}</div>
            </div>
            <div className="font-semibold text-sm">{fmt(Number(e.amount))}</div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="icon" onClick={() => onEdit(e)} aria-label="Edit"><Pencil className="size-3.5" /></Button>
              <Button variant="ghost" size="icon" onClick={() => onDelete(e.id)} aria-label="Delete"><Trash2 className="size-3.5 text-destructive" /></Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
