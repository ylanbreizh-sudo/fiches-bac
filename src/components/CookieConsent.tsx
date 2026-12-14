import { Link, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { needsAnswer, onConsentChange, readChoice, saveChoices } from "@/lib/consent";

const OPEN_EVENT = "open-cookie-settings";
export const POLICY_PATH = "/confidentialite";

export function CookieSettingsLink({ className }: { className?: string }) {
  return <button type="button" className={className ?? "underline-offset-4 hover:underline"} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>Réglages des cookies</button>;
}

export function CookieConsent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onPolicy = pathname === POLICY_PATH;
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [gpc, setGpc] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  const openSettings = useCallback(() => {
    setAnalytics(readChoice("analytics") === "granted");
    setGpc((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
    setSettings(true); setOpen(true);
  }, []);
  useEffect(() => {
    void needsAnswer(["analytics"]).then((needed) => { if (needed) { setSettings(false); setOpen(true); } });
    window.addEventListener(OPEN_EVENT, openSettings);
    const stop = onConsentChange(() => setAnalytics(readChoice("analytics") === "granted"));
    return () => { window.removeEventListener(OPEN_EVENT, openSettings); stop(); };
  }, [openSettings]);

  const modal = open && !onPolicy;
  useEffect(() => {
    const app = document.getElementById("app-content");
    if (!open) return;
    if (modal) {
      app?.setAttribute("inert", "");
      document.body.style.overflow = "hidden";
      panel.current?.querySelector<HTMLElement>("button,a,[role=switch]")?.focus();
    } else if (panel.current) {
      document.body.style.paddingBottom = `${panel.current.offsetHeight}px`;
    }
    return () => { app?.removeAttribute("inert"); document.body.style.overflow = ""; document.body.style.paddingBottom = ""; };
  }, [open, modal, settings]);

  if (!open) return null;
  const finish = (choice: "granted" | "denied") => { saveChoices({ analytics: choice }); setOpen(false); };
  const keepFocus = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") event.preventDefault();
    if (!modal || event.key !== "Tab") return;
    const items = [...(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled),a,[role=switch]:not(:disabled)") ?? [])];
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  const box = <div ref={panel} role="dialog" aria-modal={modal ? "true" : undefined} aria-labelledby="cookie-title" onKeyDown={keepFocus}
    className={`cookie-dialog w-full border bg-card p-5 text-card-foreground shadow-lg ${modal ? "max-w-lg rounded-lg" : "fixed inset-x-0 bottom-0 z-50 border-x-0 border-b-0"}`}>
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 id="cookie-title" className="text-xl font-semibold">{settings ? "Réglages des cookies" : "Mesure d’audience"}</h2>
      {!settings && <p className="text-sm text-muted-foreground">Nous comptons les visites sans t’identifier. Si tu acceptes, nous mesurons aussi les clics afin d’améliorer le site. <Link to="/confidentialite" className="underline">Politique de confidentialité</Link></p>}
      {settings && <div className="space-y-4 text-sm">
        {gpc && <p className="rounded bg-muted p-3">Le signal de confidentialité de ton navigateur s’applique : la mesure des clics reste désactivée.</p>}
        <div className="flex items-center justify-between gap-4 rounded border p-3"><div><p className="font-medium">Nécessaires</p><p className="text-muted-foreground">Toujours actifs, nécessaires au fonctionnement du site.</p></div><span className="text-muted-foreground">Toujours actifs</span></div>
        <label className="flex items-center justify-between gap-4 rounded border p-3"><span><span className="block font-medium">Mesure d’audience par Lovable</span><span className="block text-muted-foreground">Les visites sont comptées sans t’identifier. Si tu acceptes, les clics sont aussi mesurés.</span></span><Switch checked={!gpc && analytics} disabled={gpc} onCheckedChange={setAnalytics} aria-label="Mesure d’audience par Lovable" /></label>
        <Link to="/confidentialite" className="inline-block underline">Politique de confidentialité</Link>
      </div>}
      <div className="flex flex-wrap gap-2">
        <Button className="flex-1" onClick={() => finish("denied")}>Tout refuser</Button>
        <Button className="flex-1" onClick={() => finish("granted")}>Tout accepter</Button>
        {settings ? <Button variant="ghost" onClick={() => finish(!gpc && analytics ? "granted" : "denied")}>Enregistrer</Button>
          : <Button variant="ghost" onClick={openSettings}>Réglages des cookies</Button>}
      </div>
    </div>
  </div>;
  return modal ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4">{box}</div> : box;
}
