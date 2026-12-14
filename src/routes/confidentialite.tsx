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
    <section><h2 className="text-2xl font-semibold">Mesure d’audience</h2><p>La mesure d’audience de Lovable n’utilise pas de cookies, n’enregistre rien sur ton appareil, ne conserve pas les adresses IP et n’identifie pas les visiteurs. Lovable collecte ces données pour nous. Sa <a className="underline" href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">politique de confidentialité</a> explique leur traitement.</p>
      <p>Elle enregistre les pages visitées, la provenance des visiteurs, leur pays, leur navigateur, leur système d’exploitation, leur type d’appareil, la durée de visite, la vitesse des pages, les erreurs et les clics. Les données détaillées sont conservées 90 jours et les résumés quotidiens un an.</p>
      <p>Lorsque ton accord est requis, les clics ne sont mesurés qu’après ton acceptation. Ailleurs, ils le sont jusqu’à ton refus. Si ton navigateur envoie un signal Global Privacy Control, les clics ne sont jamais mesurés. Ton choix est conservé dans ton navigateur pendant 6 mois après un refus et 12 mois après une acceptation.</p>
      <p>Des statistiques de visite simples sont comptabilisées pour chaque visiteur, quel que soit ton choix : pages visitées, temps passé, vitesse des pages et erreurs. Elles n’utilisent pas de cookies et ne t’identifient pas.</p></section>
    <section><h2 className="text-2xl font-semibold">Cookies et stockage du navigateur</h2><p>Notre hébergeur dépose un cookie strictement nécessaire qui garantit que les pages chargées proviennent de la même version du site. Il ne contient aucune information personnelle et expire dans un délai de 7 jours.</p><p>Le site enregistre ton choix sur la mesure des clics dans le stockage de ton navigateur. Si un administrateur se connecte pour modifier le site, sa session de connexion y est aussi enregistrée.</p><p><CookieSettingsLink className="underline" /></p></section>
    <section><h2 className="text-2xl font-semibold">Polices et fichiers</h2><p>Les polices sont chargées depuis Google Fonts, ce qui transmet à Google les informations techniques nécessaires, comme l’adresse IP. Les fiches et les messages sont hébergés par Lovable Cloud ; les fichiers sont fournis via des liens temporaires.</p></section>
    <section><h2 className="text-2xl font-semibold">Signalements et suggestions</h2><p>Quand tu utilises ces formulaires, nous recevons ton message, la page concernée et, si tu la donnes, ton adresse email. Ces données servent uniquement à traiter ta demande et à te répondre ; elles sont conservées jusqu’à leur traitement puis supprimées dans un délai d’un an.</p></section>
    <section><h2 className="text-2xl font-semibold">Entraînements et intelligence artificielle</h2><p>Quand tu demandes un entraînement, le cours sélectionné est transmis à l’IA via Lovable pour préparer des questions. Ces questions sont enregistrées et proposées aux autres visiteurs. Tes réponses sont transmises à l’IA pour leur correction ; elles ne sont pas publiées. Les tentatives et leurs corrections sont enregistrées séparément, sans nom ni adresse email. N’inscris pas de données personnelles dans tes réponses. Le bilan est indicatif et peut contenir des erreurs.</p></section>
    <section><h2 className="text-2xl font-semibold">Tes droits</h2><p>Tu peux demander l’accès, la rectification ou la suppression de tes données en contactant l’éditeur. Tu peux aussi saisir la CNIL.</p></section>
  </article></Shell>;
}
