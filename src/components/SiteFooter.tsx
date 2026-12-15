import { Link } from "@tanstack/react-router";
import { CookieSettingsLink } from "@/components/CookieConsent";
import { FeedbackButton } from "@/components/FeedbackDialog";

export function SiteFooter() {
  return <footer className="border-t bg-card/80 pb-14 sm:pb-0">
    <nav aria-label="Pied de page" className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-6 lg:px-8">
      <FeedbackButton kind="problem" />
      <FeedbackButton kind="suggestion" />
      <Link to="/cgu" className="underline-offset-4 hover:underline">CGU</Link>
      <Link to="/confidentialite" className="underline-offset-4 hover:underline">Confidentialité et cookies</Link>
      <CookieSettingsLink />
    </nav>
  </footer>;
}
