import { useServerFn } from "@tanstack/react-start";
import { useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/feedback.functions";
import { feedbackSchema } from "@/lib/feedback-schema";

export function FeedbackButton({ kind }: { kind: "problem" | "suggestion" }) {
  const pagePath = useRouterState({ select: (s) => s.location.pathname });
  const send = useServerFn(submitFeedback);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const label = kind === "problem" ? "Signaler un problème" : "Suggérer une fiche";
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = feedbackSchema.safeParse({ kind, message, email, pagePath, website });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Vérifie le formulaire."); return; }
    setBusy(true); setError("");
    try {
      await send({ data: parsed.data });
      toast.success("Merci, ton message a été envoyé.");
      setMessage(""); setEmail(""); setOpen(false);
    } catch { setError("L’envoi a échoué. Réessaie dans un instant."); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <button type="button" className="underline-offset-4 hover:underline" onClick={() => setOpen(true)}>{label}</button>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-card">
      <DialogHeader><DialogTitle>{label}</DialogTitle><DialogDescription>{kind === "problem" ? "Décris ce qui ne fonctionne pas ou l’erreur repérée." : "Indique la matière, le chapitre ou la notion souhaitée."}</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        <Textarea required minLength={10} maxLength={3000} rows={6} value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Message" placeholder="Ton message" />
        <Input type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email (facultatif)" placeholder="Email pour une réponse (facultatif)" />
        <input tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Envoi…" : "Envoyer"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
