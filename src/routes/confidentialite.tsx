import { createFileRoute } from "@tanstack/react-router";
import { Shell, SITE_NAME } from "@/components/Shell";
import { CookieSettingsLink } from "@/components/CookieConsent";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({ meta: [
    { title: `Confidentialité et cookies — ${SITE_NAME}` },
    { name: "description", content: "Données collectées, mesure d’audience et cookies du site Fiches de révision." },
    { property: "og:title", content: `Confidentialité et cookies — ${SITE_NAME}` },
    { property: "og:description", content: "Comment le site traite les visites, les messages et les choix de cookies." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Privacy,
});

function Privacy() {
  return <Shell><article className="max-w-3xl space-y-6 leading-7">
    <h1 className="text-4xl font-semibold">Confidentialité et cookies</h1>
    <p className="text-muted-foreground">Dernière mise à jour : 10 décembre 2026</p>
    <section><h2 className="text-2xl font-semibold">Responsable</h2><p>Les données sont gérées par [Nom de l’éditeur], joignable à [adresse email de contact].</p></section>
    <section><h2 className="text-2xl font-semibold">Mesure d’audience</h2><p>Lovable’s analytics uses no cookies, stores nothing on your device, doesn’t keep IP addresses and doesn’t identify visitors. Lovable collects this data for us. <a className="underline" href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">Lovable's privacy policy</a> explains how it handles it.</p>
      <p>Elle enregistre les pages visitées, la provenance des visiteurs, leur pays, leur navigateur, leur système d’exploitation, leur type d’appareil, la durée de visite, la vitesse des pages, les erreurs et les clics. Les données détaillées sont conservées 90 jours et les résumés quotidiens un an.</p>
      <p>Where we ask first, we record clicks only after you accept. Elsewhere, we record them until you say no. If your browser sends a Global Privacy Control signal, we never record them. Your choice is saved in your browser for 6 months after you reject and 12 months after you accept.</p>
      <p>We count basic visit statistics for every visitor, whatever you choose on our cookie banner: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p></section>
    <section><h2 className="text-2xl font-semibold">Cookies et stockage du navigateur</h2><p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p><p>Le site enregistre ton choix sur la mesure des clics dans le stockage de ton navigateur. Si l’éditeur se connecte pour modifier le site, sa session de connexion y est aussi enregistrée.</p><p><CookieSettingsLink className="underline" /></p></section>
    <section><h2 className="text-2xl font-semibold">Polices et fichiers</h2><p>Les polices sont chargées depuis Google Fonts, ce qui transmet à Google les informations techniques nécessaires, comme l’adresse IP. Les fiches et les messages sont hébergés par Lovable Cloud ; les fichiers sont fournis via des liens temporaires.</p></section>
    <section><h2 className="text-2xl font-semibold">Signalements et suggestions</h2><p>Quand tu utilises ces formulaires, nous recevons ton message, la page concernée et, si tu la donnes, ton adresse email. Ces données servent uniquement à traiter ta demande et à te répondre ; elles sont conservées jusqu’à leur traitement puis supprimées dans un délai d’un an.</p></section>
    <section><h2 className="text-2xl font-semibold">Entraînements et intelligence artificielle</h2><p>Quand tu demandes un entraînement, le cours sélectionné est transmis à l’IA via Lovable pour préparer des questions. Ces questions sont enregistrées et proposées aux autres visiteurs. Tes réponses sont transmises à l’IA pour leur correction ; elles ne sont pas publiées. Les tentatives et leurs corrections sont enregistrées séparément, sans nom ni adresse email. N’inscris pas de données personnelles dans tes réponses. Le bilan est indicatif et peut contenir des erreurs.</p></section>
    <section><h2 className="text-2xl font-semibold">Tes droits</h2><p>Tu peux demander l’accès, la rectification ou la suppression de tes données en contactant l’éditeur. Tu peux aussi saisir la CNIL.</p></section>
  </article></Shell>;
}
