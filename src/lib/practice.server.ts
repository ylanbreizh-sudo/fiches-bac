import { createClient } from "@supabase/supabase-js";
import { GatewayError, streamResponse, type ResponsesFieldsByModel } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export function publicClient() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error("Entraînements indisponibles.");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  } } });
}
export async function selectedSheet(sheetId: string, sheetKind: "chapter" | "subject") {
  const client = publicClient();
  const { data, error } = await client.from(sheetKind === 'subject' ? 'subject_sheets' : 'sheets').select('id,title,file_path,file_type').eq('id', sheetId).single();
  if (error || !data) throw new Error("Cette fiche n’est plus disponible.");
  return data;
}
export async function aiJSON(schema: z.ZodType, instructions: string, input: NonNullable<ResponsesFieldsByModel['openai/gpt-6.1-sol']['input']>) {
  try {
    const stream = await streamResponse({ model: 'openai/gpt-6.1-sol', instructions, input, text: { format: { type: 'json_schema', name: 'practice_result', schema: z.toJSONSchema(schema), strict: true } } });
    let text = '';
    let completed = false;
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') text += event.delta;
      if (event.type === 'response.completed') completed = true;
      if (event.type === 'response.refusal.done') throw new Error("L’IA n’a pas pu traiter ce cours.");
    }
    if (!completed || !text) throw new Error("L’IA n’a pas terminé. Aucune nouvelle génération automatique ne sera lancée.");
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error('Practice AI failure', { code: error.code, ids: error.ids, outcome: error.outcome });
      throw new Error(error.code === 'payment_required' ? "Les crédits IA sont insuffisants. Les entraînements déjà enregistrés restent disponibles." : "L’IA est momentanément indisponible. Aucune nouvelle génération automatique ne sera lancée.");
    }
    throw error;
  }
}
