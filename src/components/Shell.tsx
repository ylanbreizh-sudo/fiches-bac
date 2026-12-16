import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/SiteFooter";
import { ClassSettingsDialog } from "@/components/ClassSettingsDialog";

export const SITE_NAME = "Fiches de révision";

export function Shell({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4 lg:px-8">
          <Link to="/" className="font-display text-xl font-semibold sm:text-2xl">
            <span className="marker">{SITE_NAME}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 text-sm sm:gap-2">
            {user && (
              <>
                {isAdmin && (
                  <>
                    <span className="rounded bg-accent px-2 py-0.5 text-xs text-accent-foreground sm:text-sm">Mode édition</span>
                    <ClassSettingsDialog />
                    <Link to="/messages" className="px-1.5 py-1 hover:underline">Messages</Link>
                  </>
                )}
                <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>Se déconnecter</Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function useIsAdmin() {
  return useAuth().isAdmin;
}
