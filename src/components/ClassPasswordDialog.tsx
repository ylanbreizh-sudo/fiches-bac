import { useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { verifyClassPasswordFn } from "@/lib/class.functions";
import { setClassToken } from "@/lib/class-access";
import type { PasswordScope } from "@/lib/class-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ClassPasswordDialog({
  open,
  scope,
  onOpenChange,
  onUnlocked,
}: {
  open: boolean;
  scope: PasswordScope;
  onOpenChange: (open: boolean) => void;
  onUnlocked: (token: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUpload = scope === "upload";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await verifyClassPasswordFn({
        data: { scope, password: password.trim() },
      });
      setClassToken(scope, result.token, result.expiresInMs);
      setPassword("");
      onOpenChange(false);
      toast.success(isUpload ? "Accès dépôt 1B débloqué" : "Téléchargement 1B débloqué");
      onUnlocked(result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mot de passe incorrect.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setPassword("");
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="size-4 text-primary" />
            {isUpload ? "Mot de passe de dépôt — 1B" : "Mot de passe de téléchargement — 1B"}
          </DialogTitle>
          <DialogDescription>
            {isUpload
              ? "Entre le mot de passe de la classe 1B pour déposer des fiches (PDF, images, MP3…)."
              : "Entre le mot de passe de la classe 1B pour télécharger les fiches."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="password"
            placeholder="Mot de passe de la 1B"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            required
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={busy || !password.trim()}>
              {busy ? "Vérification…" : "Valider"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
