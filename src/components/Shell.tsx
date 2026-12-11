import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/SiteFooter";

export const SITE_NAME = "Fiches de révision";

export function Shell({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Link to="/" className="font-display text-2xl font-semibold">
            <span className="marker">{SITE_NAME}</span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            {user && (
              <>
                {isAdmin && <><span className="rounded bg-accent px-2 py-0.5 text-accent-foreground">Mode édition</span><Link to="/messages" className="hover:underline">Messages</Link></>}
                <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function useIsAdmin() {
  return useAuth().isAdmin;
}
