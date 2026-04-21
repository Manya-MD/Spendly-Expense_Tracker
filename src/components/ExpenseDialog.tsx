import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Expense } from "@/lib/types";
import { toast } from "sonner";
import { format } from "date-fns";
import { Loader2, Sparkles } from "lucide-react";

interface ExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense?: Expense | null;
  onSaved: () => void;
  defaultDate?: Date;
}

export function ExpenseDialog({ open, onOpenChange, expense, onSaved, defaultDate }: ExpenseDialogProps) {
  const { user } = useAuth();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("food");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [saving, setSaving] = useState(false);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartSuggestion, setSmartSuggestion] = useState<string | null>(null);
  const userTouchedCategory = useRef(false);
  const lastSmartInput = useRef<string>("");

  useEffect(() => {
    if (open) {
      if (expense) {
        setAmount(String(expense.amount));
        setCategory(expense.category);
        setDescription(expense.description ?? "");
        setDate(expense.expense_date);
      } else {
        setAmount("");
        setCategory("food");
        setDescription("");
        setDate(format(defaultDate ?? new Date(), "yyyy-MM-dd"));
      }
      userTouchedCategory.current = false;
      setSmartSuggestion(null);
      lastSmartInput.current = "";
    }
  }, [open, expense, defaultDate]);

  // Smart categorization: debounced AI suggestion based on description
  useEffect(() => {
    if (!open) return;
    const desc = description.trim();
    if (desc.length < 3) return;
    if (userTouchedCategory.current) return;
    if (desc === lastSmartInput.current) return;

    const handle = setTimeout(async () => {
      lastSmartInput.current = desc;
      setSmartLoading(true);
      try {
        // Reuse parse-expense; pass amount=1 in text so AI focuses on category
        const probe = `${desc} 1`;
        const { data, error } = await supabase.functions.invoke("parse-expense", {
          body: { text: probe },
        });
        if (error || data?.error) return;
        const cat = data?.category;
        if (cat && CATEGORIES.some((c) => c.id === cat) && !userTouchedCategory.current) {
          setCategory(cat);
          setSmartSuggestion(getCategory(cat).label);
        }
      } catch {
        /* silent */
      } finally {
        setSmartLoading(false);
      }
    }, 700);

    return () => clearTimeout(handle);
  }, [description, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    if (description.length > 500) {
      toast.error("Description too long");
      return;
    }
    setSaving(true);
    if (expense) {
      const { error } = await supabase
        .from("expenses")
        .update({ amount: amt, category, description: description.trim() || null, expense_date: date })
        .eq("id", expense.id);
      setSaving(false);
      if (error) return toast.error(error.message);
      toast.success("Expense updated");
    } else {
      const { error } = await supabase
        .from("expenses")
        .insert({ user_id: user.id, amount: amt, category, description: description.trim() || null, expense_date: date });
      setSaving(false);
      if (error) return toast.error(error.message);
      toast.success("Expense added");
    }
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="amount">Amount (₹)</Label>
            <Input id="amount" type="number" step="0.01" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category" className="flex items-center gap-2">
              Category
              {smartLoading && <Loader2 className="size-3 animate-spin text-muted-foreground" />}
              {smartSuggestion && !smartLoading && !userTouchedCategory.current && (
                <span className="inline-flex items-center gap-1 text-[10px] text-primary">
                  <Sparkles className="size-3" /> AI picked
                </span>
              )}
            </Label>
            <Select
              value={category}
              onValueChange={(v) => {
                userTouchedCategory.current = true;
                setSmartSuggestion(null);
                setCategory(v);
              }}
            >
              <SelectTrigger id="category"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => {
                  const Icon = c.icon;
                  return (
                    <SelectItem key={c.id} value={c.id}>
                      <div className="flex items-center gap-2">
                        <Icon className="size-4" style={{ color: c.hex }} />
                        <span>{c.label}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">Note (optional) — AI auto-picks the category</Label>
            <Textarea id="desc" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Lunch with friends..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} style={{ background: "var(--gradient-primary)" }}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : expense ? "Save changes" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
