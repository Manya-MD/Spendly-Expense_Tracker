import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Wallet, Target, Calendar, BarChart3, ArrowRight, Check } from "lucide-react";

const STORAGE_KEY = "spendly:onboarded:v1";

const STEPS = [
  {
    icon: Wallet,
    title: "Welcome to Spendly 💸",
    body: "Track your daily expenses, set monthly budgets, and discover where your money goes — all in one beautiful place.",
  },
  {
    icon: Sparkles,
    title: "AI-powered quick add",
    body: 'Type something like "lunch 250" or "uber 480" in the quick-add bar and Spendly will categorize it for you.',
  },
  {
    icon: Target,
    title: "Set your monthly budget",
    body: "Tap the Budget card to set a monthly limit. The ring fills up as you spend — and we'll warn you at 80% and 100%.",
  },
  {
    icon: BarChart3,
    title: "Insights & trends",
    body: "Get personalized AI insights, see your 6-month trend, and spot recurring expenses like subscriptions automatically.",
  },
  {
    icon: Calendar,
    title: "Calendar or table view",
    body: "Toggle between a calendar (color-coded by category) and a sortable transactions table. Use whichever you prefer.",
  },
];

export function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem(STORAGE_KEY)) {
      // Slight delay so the dashboard renders first
      const t = setTimeout(() => setOpen(true), 600);
      return () => clearTimeout(t);
    }
  }, []);

  const finish = () => {
    if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  };

  const next = () => {
    if (step < STEPS.length - 1) setStep(step + 1);
    else finish();
  };

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) finish(); }}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-border/60">
        <div className="p-6 sm:p-8" style={{ background: "var(--gradient-card)" }}>
          <div
            className="size-16 rounded-2xl flex items-center justify-center mb-5 mx-auto"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-glow)" }}
          >
            <Icon className="size-8 text-primary-foreground" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-center tracking-tight">{current.title}</h2>
          <p className="text-sm text-muted-foreground text-center mt-3 leading-relaxed">{current.body}</p>

          {/* Progress dots */}
          <div className="flex items-center justify-center gap-1.5 mt-6">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === step ? "w-8 bg-primary" : "w-1.5 bg-muted"}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 mt-6">
            <Button variant="ghost" size="sm" onClick={finish}>
              Skip
            </Button>
            <Button onClick={next} size="sm" style={{ background: "var(--gradient-primary)" }} className="shadow-[var(--shadow-glow)]">
              {isLast ? (
                <>
                  <Check className="size-4 mr-1" /> Get started
                </>
              ) : (
                <>
                  Next <ArrowRight className="size-4 ml-1" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
