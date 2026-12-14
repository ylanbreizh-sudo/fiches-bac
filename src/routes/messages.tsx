import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shell, SITE_NAME } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/messages")({
  head: () => ({ meta: [
    { title: `Messages reçus — ${SITE_NAME}` }, { name: "description", content: "Signalements et suggestions reçus." },
    { property: "og:title", content: `Messages reçus — ${SITE_NAME}` }, { property: "og:description", content: "Signalements et suggestions reçus." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: Messages,
});

function Messages() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["site_feedback"], enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("site_feedback").select("id,kind,message,email,page_path,created_at").order("created_at", { ascending: false }).limit(200);
      if (error) throw error; return data;
    },
  });
  async function remove(id: string) {
    if (!confirm("Supprimer ce message ?")) return;
    const { error } = await supabase.from("site_feedback").delete().eq("id", id);
    if (error) toast.error("Suppression impossible");
    await qc.invalidateQueries({ queryKey: ["site_feedback"] });
  }
  return <Shell><h1 className="mb-6 text-4xl font-semibold">Messages reçus</h1>
    {!isAdmin ? <p className="text-muted-foreground">Cette page est réservée aux administrateurs.</p> : isPending ? <p>Chargement…</p> : isError ? <p role="alert" className="text-destructive">Impossible de charger les messages.</p> : data.length === 0 ? <p className="text-muted-foreground">Aucun message.</p> :
    <ul className="space-y-4">{data.map((m) => <li key={m.id} className="rounded-lg border bg-card p-4 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span className="rounded bg-accent px-2 py-0.5 text-accent-foreground">{m.kind === "problem" ? "Problème" : "Suggestion"}</span><span>{new Date(m.created_at).toLocaleString("fr-FR")}</span><Link to={m.page_path} className="underline">{m.page_path}</Link><Button className="ml-auto" size="icon" variant="ghost" aria-label="Supprimer le message" onClick={() => remove(m.id)}><Trash2 className="text-destructive" /></Button></div>
      <p className="whitespace-pre-wrap break-words">{m.message}</p>{m.email && <a href={`mailto:${m.email}`} className="mt-2 inline-block break-all text-sm underline">{m.email}</a>}
    </li>)}</ul>}
  </Shell>;
}
