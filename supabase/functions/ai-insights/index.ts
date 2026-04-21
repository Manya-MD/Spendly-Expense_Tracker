// AI-powered spending insights using Lovable AI Gateway
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExpenseSummary {
  category: string;
  total: number;
  count: number;
}

interface RequestBody {
  currentMonth: { label: string; total: number; byCategory: ExpenseSummary[] };
  previousMonth: { label: string; total: number; byCategory: ExpenseSummary[] };
  budget: number;
  topExpenses: { category: string; amount: number; description: string | null; date: string }[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const body = (await req.json()) as RequestBody;

    const systemPrompt = `You are a friendly, concise personal finance coach analyzing a user's monthly expenses (currency is ₹ Indian Rupees). 
Generate 3 SHORT, actionable insights based on their data. Each insight must be:
- One sentence, max 18 words
- Specific (mention category names, % changes, or ₹ amounts when relevant)
- Conversational and encouraging — not preachy
- Mix observations, warnings, and practical tips

Return ONLY valid JSON in this exact format, no markdown, no extra text:
{"insights":[{"type":"trend|warning|tip|win","title":"3-5 word headline","message":"the insight"}]}`;

    const userPrompt = `Analyze my spending:

CURRENT MONTH (${body.currentMonth.label}): ₹${body.currentMonth.total.toFixed(0)} total
By category: ${body.currentMonth.byCategory.map((c) => `${c.category}: ₹${c.total.toFixed(0)} (${c.count} txns)`).join(", ") || "none"}

PREVIOUS MONTH (${body.previousMonth.label}): ₹${body.previousMonth.total.toFixed(0)} total
By category: ${body.previousMonth.byCategory.map((c) => `${c.category}: ₹${c.total.toFixed(0)}`).join(", ") || "none"}

Budget: ${body.budget > 0 ? `₹${body.budget.toFixed(0)}` : "not set"}

Top recent expenses: ${body.topExpenses.slice(0, 5).map((e) => `₹${e.amount} on ${e.category}${e.description ? ` (${e.description})` : ""}`).join("; ") || "none"}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit reached, try again in a minute." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in Workspace settings." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error", response.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? "{}";
    let parsed: { insights: Array<{ type: string; title: string; message: string }> };
    try {
      parsed = JSON.parse(content);
    } catch {
      parsed = { insights: [] };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-insights error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
