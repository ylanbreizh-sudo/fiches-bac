import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: `Connexion — ${SITE_NAME}` },
      { name: "description", content: "Connexion de l'administrateur." },
      { property: "og:title", content: `Connexion — ${SITE_NAME}` },
      { property: "og:description", content: "Connexion de l'administrateur." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { toast.error("Identifiants incorrects"); return; }
      nav({ to: "/" });
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) { toast.error(error.message); return; }
      toast.success("Vérifie ta boîte mail pour confirmer ton compte.");
    }
  }

  return (
    <Shell>
      <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 rounded-lg border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-semibold">{mode === "in" ? "Connexion" : "Créer le compte"}</h1>
        <Input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput placeholder="Mot de passe" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" className="w-full">{mode === "in" ? "Se connecter" : "Créer"}</Button>
        <button type="button" className="w-full text-sm text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Pas encore de compte ? Créer" : "Déjà un compte ? Se connecter"}
        </button>
      </form>
    </Shell>
  );
}
