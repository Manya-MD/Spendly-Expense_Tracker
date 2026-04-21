import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/AuthCard";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Spendly" },
      { name: "description", content: "Sign in or create your Spendly account to start tracking expenses." },
    ],
  }),
  component: AuthCard,
});
