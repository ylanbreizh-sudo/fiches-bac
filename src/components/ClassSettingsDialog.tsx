import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { setClassPasswordsFn } from "@/lib/class.functions";
import { CLASS_META_QUERY_KEY, useClassMeta } from "@/lib/use-class-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [downloadPassword, setDownloadPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!uploadPassword.trim() && !downloadPassword.trim()) {
      toast.error("Renseigne au moins un mot de passe.");
      return;
    }
    setBusy(true);
    try {
      const updated = await setClassPasswordsFn({
        data: {
          uploadPassword: uploadPassword.trim() || undefined,
          downloadPassword: downloadPassword.trim() || undefined,
        },
      });
      qc.setQueryData(CLASS_META_QUERY_KEY, updated);
      setUploadPassword("");
      setDownloadPassword("");
      toast.success("Mots de passe 1B enregistrés !");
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
          <DialogTitle>Mots de passe de la classe 1B</DialogTitle>
          <DialogDescription>
            Définis les deux mots de passe séparés (dépôt et téléchargement). Ils sont stockés chiffrés côté serveur : en changer déconnecte immédiatement les anciens accès.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 rounded-md border bg-secondary/40 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span>Mot de passe de dépôt :</span>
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
          <div className="flex items-center justify-between gap-2">
            <span>Mot de passe de téléchargement :</span>
            {meta.hasDownloadPassword ? (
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
            <Label htmlFor="upload-pw">Nouveau mot de passe pour déposer des fiches (min. 2 caractères)</Label>
            <Input
              id="upload-pw"
              type="password"
              placeholder={meta.hasUploadPassword ? "Laisser vide pour ne pas changer" : "Ex : 1B"}
              value={uploadPassword}
              onChange={(e) => setUploadPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="download-pw">Nouveau mot de passe pour télécharger les fiches (min. 2 caractères)</Label>
            <Input
              id="download-pw"
              type="password"
              placeholder={meta.hasDownloadPassword ? "Laisser vide pour ne pas changer" : "Ex : 1B"}
              value={downloadPassword}
              onChange={(e) => setDownloadPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
