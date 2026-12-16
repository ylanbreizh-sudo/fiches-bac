import { createFileRoute } from "@tanstack/react-router";
import { Shell, SITE_NAME } from "@/components/Shell";

const CONTACT_EMAIL = "ylanbreizh@gmail.com";

export const Route = createFileRoute("/cgu")({
  head: () => ({ meta: [
    { title: `Conditions d’utilisation — ${SITE_NAME}` },
    { name: "description", content: "Conditions générales d’utilisation du site Fiches de révision." },
    { property: "og:title", content: `Conditions d’utilisation — ${SITE_NAME}` },
    { property: "og:description", content: "Les règles d’utilisation des fiches de révision publiées." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Terms,
});

function Terms() {
  return <Shell><article className="max-w-3xl space-y-6 leading-7">
    <h1 className="text-3xl font-semibold sm:text-4xl">Conditions générales d’utilisation</h1>
    <p className="text-muted-foreground">Dernière mise à jour : 16 décembre 2026</p>
    <section>
      <h2 className="text-xl font-semibold sm:text-2xl">Projet étudiant et contact</h2>
      <p>
        Le site « {SITE_NAME} » est un projet étudiant à but non lucratif. Pour toute question ou demande, tu peux écrire à{" "}
        <a className="underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Objet</h2><p>Le site met gratuitement à disposition des fiches de révision classées par matière et par chapitre. Sa consultation implique l’acceptation de ces conditions.</p></section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Usage des fiches</h2><p>Les fiches peuvent être consultées et téléchargées pour un usage personnel de révision. Toute revente, republication ou diffusion massive sans autorisation préalable est interdite, sauf droit contraire prévu par la loi.</p></section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Contenu et responsabilité</h2><p>Les fiches sont fournies pour aider à réviser et peuvent contenir des erreurs ou des omissions. Elles ne remplacent pas les cours, les manuels ni les consignes officielles. Tu peux signaler une erreur avec le lien « Signaler un problème ».</p></section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Messages envoyés</h2><p>Les signalements et suggestions doivent rester respectueux et ne pas contenir d’informations sensibles. L’équipe du site « {SITE_NAME} » peut ne pas donner suite à un message ou le supprimer.</p></section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Disponibilité</h2><p>Les fiches peuvent être modifiées, retirées ou réorganisées, et le site peut être interrompu à tout moment, notamment pour maintenance.</p></section>
    <section><h2 className="text-xl font-semibold sm:text-2xl">Droit applicable</h2><p>Ces conditions sont soumises au droit français, sous réserve des règles impératives applicables.</p></section>
  </article></Shell>;
}
