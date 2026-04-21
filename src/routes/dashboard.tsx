import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/Dashboard";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Spendly" },
      { name: "description", content: "Your expenses, budgets and monthly insights at a glance." },
    ],
  }),
  component: Dashboard,
});
