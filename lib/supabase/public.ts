// Cliente de Supabase sin cookies, solo para lecturas públicas.
// Usarlo dentro de funciones con 'use cache': cookies() obligaría a renderizado
// dinámico. No guarda sesión ni refresca tokens.

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

export function createPublicClient() {
  const { url, publishableKey } = getSupabaseEnv();

  return createClient<Database>(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
