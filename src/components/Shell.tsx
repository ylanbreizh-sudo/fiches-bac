import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const SITE_NAME = "Fiches de révision";

export function Shell({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Link to="/" className="font-display text-2xl font-semibold">
            <span className="marker">{SITE_NAME}</span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            {user ? (
              <>
                {isAdmin && <span className="rounded bg-accent px-2 py-0.5 text-accent-foreground">Mode édition</span>}
                <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
              </>
            ) : (
              <Link to="/auth" className="text-muted-foreground hover:text-foreground">Connexion</Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10">{children}</main>
    </div>
  );
}

export function useIsAdmin() {
  return useAuth().isAdmin;
}
