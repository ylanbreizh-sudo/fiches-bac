import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const check = async (u: User | null) => {
      setUser(u);
      if (!u) return setIsAdmin(false);
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.id).eq("role", "admin");
      setIsAdmin((data?.length ?? 0) > 0);
    };
    supabase.auth.getUser().then(({ data }) => check(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => check(session?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { user, isAdmin };
}
