import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { setClassPasswordsFn } from "@/lib/class.functions";
import { CLASS_META_QUERY_KEY, useClassMeta } from "@/lib/use-class-meta";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ClassSettingsDialog() {
  const qc = useQueryClient();
  const { meta } = useClassMeta();
  const [open, setOpen] = useState(false);
  const [uploadPassword, setUploadPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!uploadPassword.trim()) {
      toast.error("Renseigne un mot de passe de dépôt.");
      return;
    }
    setBusy(true);
    try {
      const updated = await setClassPasswordsFn({
        data: {
          uploadPassword: uploadPassword.trim(),
        },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      setUploadPassword("");
      toast.success("Mot de passe de dépôt 1B enregistré !");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <KeyRound className="size-3.5" />
          <span>Réglages 1B</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mot de passe classe 1B</DialogTitle>
          <DialogDescription>
            Définis le mot de passe permettant à la classe 1B de suggérer des fiches (en attente de ta validation dans Messages) et créer des groupes. Le téléchargement reste libre.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border bg-secondary/40 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span>Mot de passe 1B (suggestions) :</span>
            {meta.hasUploadPassword ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3.5" /> Configuré
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                <ShieldAlert className="size-3.5" /> Non configuré
              </span>
            )}
          </div>
        </div>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="upload-pw">Nouveau mot de passe 1B pour suggérer des fiches (min. 2 caractères)</Label>
            <PasswordInput
              id="upload-pw"
              placeholder={meta.hasUploadPassword ? "Nouveau mot de passe…" : "Ex : 1B"}
              value={uploadPassword}
              onChange={(e) => setUploadPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
            <Button type="submit" disabled={busy || !uploadPassword.trim()}>
              {busy ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
