import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, Send, Mic, MicOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useVoiceInput } from "@/hooks/use-voice-input";
import { toast } from "sonner";
import { format } from "date-fns";
import { getCategory } from "@/lib/categories";
import { cn } from "@/lib/utils";

interface QuickAddBarProps {
  onAdded: () => void;
}

export function QuickAddBar({ onAdded }: QuickAddBarProps) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  const submitText = async (input: string) => {
    if (!user) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("parse-expense", {
        body: { text: trimmed },
      });
      if (error) {
        const msg = error.message || "Couldn't parse";
        if (msg.includes("429")) toast.error("Too many requests, try in a sec");
        else if (msg.includes("402")) toast.error("AI credits exhausted");
        else toast.error(msg);
        return;
      }
      if (data?.error) {
        toast.error(data.error);
        return;
      }

      const { error: insertError } = await supabase.from("expenses").insert({
        user_id: user.id,
        amount: data.amount,
        category: data.category,
        description: data.description?.trim() || null,
        expense_date: format(new Date(), "yyyy-MM-dd"),
      });
      if (insertError) {
        toast.error(insertError.message);
        return;
      }
      const cat = getCategory(data.category);
      toast.success(`Added ₹${data.amount} · ${cat.label}`);
      setText("");
      onAdded();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setLoading(false);
    }
  };

  const voice = useVoiceInput({
    onResult: (transcript) => {
      setText(transcript);
      // Auto-submit voice input
      submitText(transcript);
    },
    onError: (msg) => toast.error(`Mic: ${msg}`),
  });

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    submitText(text);
  };

  return (
    <Card className="p-3 border-border/60">
      <form onSubmit={submit} className="flex items-center gap-2">
        <div className="size-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--gradient-primary)" }}>
          <Sparkles className="size-4 text-primary-foreground" />
        </div>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={voice.listening ? "Listening…" : 'Try: "lunch 250" or tap the mic'}
          className="border-0 bg-transparent focus-visible:ring-0 shadow-none px-1 text-sm"
          disabled={loading}
        />
        {voice.supported && (
          <Button
            type="button"
            size="icon"
            variant={voice.listening ? "destructive" : "ghost"}
            onClick={voice.listening ? voice.stop : voice.start}
            disabled={loading}
            aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
            className={cn("size-8 shrink-0", voice.listening && "animate-pulse")}
          >
            {voice.listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
          </Button>
        )}
        <Button type="submit" size="sm" disabled={loading || !text.trim()} style={{ background: "var(--gradient-primary)" }}>
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
          <span className="ml-1 hidden sm:inline">Add</span>
        </Button>
      </form>
    </Card>
  );
}
