import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => {
  const records = new Map<string, { id: string; status: string; content: unknown }>();
  const sheet = { id: '7f5362de-ce31-4256-a1e0-a36f06d082d9', title: 'Les ondes', file_type: 'application/pdf', file_path: 'cours/ondes.pdf' };
  return { records, sheet, ai: vi.fn(), selected: vi.fn(async () => ({ ...sheet })), downloads: vi.fn(async () => ({ data: { size: 100, arrayBuffer: async () => new ArrayBuffer(100) }, error: null })) };
});
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => ({ inputValidator: <T>(validate: (value: unknown) => T) => ({ handler: <R>(handler: (ctx: { data: T }) => R) => (input: { data: unknown }) => handler({ data: validate(input.data) }) }) }) }));
vi.mock('@/lib/practice.server', () => ({ selectedSheet: mocks.selected, aiJSON: mocks.ai }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  storage: { from: () => ({ download: mocks.downloads }) },
  from: () => ({
    insert: (values: { source_path: string; mode: string; sheet_kind: string }) => ({ select: () => ({ single: async () => {
      const key = `${values.source_path}:${values.mode}:${values.sheet_kind}`;
      if (mocks.records.has(key)) return { data: null, error: { code: '23505' } };
      const row = { id: crypto.randomUUID(), status: 'generating', content: null };
      mocks.records.set(key, row);
      return { data: row, error: null };
    } }) }),
    update: (values: { status: string; content?: unknown }) => ({ eq: async (_column: string, id: string) => {
      for (const row of mocks.records.values()) if (row.id === id) { row.status = values.status; row.content = values.content ?? row.content; }
      return { error: null };
    } }),
  }),
} }));
import { generatePractice } from '@/lib/practice.functions';
const selection = { sheetId: '7f5362de-ce31-4256-a1e0-a36f06d082d9', sheetKind: 'chapter' as const, mode: 'qcm' as const };
beforeEach(() => {
  mocks.records.clear(); vi.clearAllMocks(); mocks.sheet.file_path = 'cours/ondes.pdf';
  mocks.ai.mockResolvedValue({ title: 'Les ondes', questions: Array.from({ length: 10 }, () => ({ prompt: 'Une onde transporte-t-elle de la matière ?', topic: 'Propagation', options: ['Oui','Non','Toujours','Jamais de l’énergie'], correctIndex: 1, expected: 'Non', explanation: 'Elle transporte de l’énergie.' })) });
});
describe('QCM partagés entre visiteurs', () => {
  it('enregistre une fois et ne régénère pas le QCM pour le visiteur suivant', async () => {
    await generatePractice({ data: selection });
    await generatePractice({ data: selection });
    expect(mocks.ai).toHaveBeenCalledTimes(1);
    expect(mocks.downloads).toHaveBeenCalledTimes(1);
    expect(mocks.records.size).toBe(1);
    expect([...mocks.records.values()][0]?.status).toBe('ready');
  });
  it('utilise le nouveau cours après remplacement du fichier', async () => {
    await generatePractice({ data: selection });
    mocks.sheet.file_path = 'cours/ondes-remplace.pdf';
    await generatePractice({ data: selection });
    expect(mocks.ai).toHaveBeenCalledTimes(2);
    expect(mocks.records.size).toBe(2);
  });
  it('ne rejoue pas une génération échouée ou ambiguë', async () => {
    mocks.ai.mockRejectedValueOnce(new Error('Indisponible'));
    await expect(generatePractice({ data: selection })).rejects.toThrow('Indisponible');
    await generatePractice({ data: selection });
    expect(mocks.ai).toHaveBeenCalledTimes(1);
    expect([...mocks.records.values()][0]?.status).toBe('failed');
  });
});
