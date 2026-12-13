import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useRef, useState } from 'react';
import { z } from 'zod';
import { Brain, CheckCircle2, LoaderCircle, RotateCcw, Sparkles, ArrowLeft } from 'lucide-react';
import { Shell, SITE_NAME } from '@/components/Shell';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { loadPractice, generatePractice, correctPractice } from '@/lib/practice.functions';
import { submissionSchema } from '@/lib/practice-schema';

const searchSchema = z.object({ kind: z.enum(['chapter','subject']).default('chapter'), mode: z.enum(['qcm','exercise']).default('qcm') });
const practiceQuery = (sheetId: string, search: z.infer<typeof searchSchema>) => queryOptions({ queryKey: ['practice', sheetId, search.kind, search.mode], queryFn: () => loadPractice({ data: { sheetId, sheetKind: search.kind, mode: search.mode } }), refetchInterval: (query) => query.state.data?.status === 'generating' ? 4000 : false });
export const Route = createFileRoute('/entrainement/$sheetId')({
  validateSearch: (input) => searchSchema.parse(input),
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps, context }) => context.queryClient.ensureQueryData(practiceQuery(params.sheetId, deps)),
  head: () => ({ meta: [
    { title: `Entraînement et QCM — ${SITE_NAME}` },
    { name: 'description', content: 'Vérifie tes connaissances sur une fiche de cours avec un QCM de dix questions ou un exercice corrigé.' },
    { property: 'og:title', content: `Entraînement et QCM — ${SITE_NAME}` },
    { property: 'og:description', content: 'Des exercices basés sur le cours, avec un bilan des acquis et des points à renforcer.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: PracticePage,
});
function PracticePage() {
  const { sheetId } = Route.useParams();
  const search = Route.useSearch();
  return <PracticeSession key={`${sheetId}-${search.kind}-${search.mode}`} sheetId={sheetId} search={search} />;
}
function PracticeSession({ sheetId, search }: { sheetId: string; search: z.infer<typeof searchSchema> }) {
  const { data } = useSuspenseQuery(practiceQuery(sheetId, search));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const generate = useServerFn(generatePractice);
  const correct = useServerFn(correctPractice);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof correctPractice>> | null>(null);
  const attemptId = useRef<string | null>(null);
  const practice = data.practice;
  const answered = practice?.questions.filter((_, i) => answers[i]?.trim()).length ?? 0;
  async function create() {
    setBusy(true); setError('');
    try { await generate({ data: { sheetId, sheetKind: search.kind, mode: search.mode } }); }
    catch (err) { setError(err instanceof Error ? err.message : 'La génération a échoué.'); }
    finally { await qc.invalidateQueries({ queryKey: ['practice', sheetId, search.kind, search.mode] }); setBusy(false); }
  }
  async function submit() {
    if (!practice) return;
    setBusy(true); setError('');
    attemptId.current ??= crypto.randomUUID();
    try {
      const input = submissionSchema.parse({ practiceId: practice.id, attemptId: attemptId.current, answers: practice.questions.map((_, i) => answers[i] ?? '') });
      setResult(await correct({ data: input }));
    } catch (err) { setError(err instanceof Error ? err.message : 'La correction a échoué.'); }
    finally { setBusy(false); }
  }
  return <Shell>
    <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Matières</Link>
    <div className="mb-7 mt-4 flex items-start gap-3"><Brain className="mt-1 size-8 shrink-0 text-primary" /><div><h1 className="break-words text-3xl font-semibold">{practice?.title ?? 'Vérifier mes connaissances'}</h1><p className="mt-2 text-muted-foreground">{search.mode === 'qcm' ? 'QCM · 10 questions' : 'Exercice type'}</p></div></div>
    <div className="mb-8 flex flex-wrap gap-2" aria-label="Type d’entraînement">
      <Button variant={search.mode === 'qcm' ? 'default' : 'outline'} disabled={busy} onClick={() => navigate({ to: '/entrainement/$sheetId', params: { sheetId }, search: { ...search, mode: 'qcm' } })}>QCM · 10 questions</Button>
      <Button variant={search.mode === 'exercise' ? 'default' : 'outline'} disabled={busy} onClick={() => navigate({ to: '/entrainement/$sheetId', params: { sheetId }, search: { ...search, mode: 'exercise' } })}>Exercice type</Button>
    </div>
    {error && <p role="alert" className="mb-6 break-words text-destructive">{error}</p>}
    {!practice && <div className="border-y py-8">
      {busy || data.status === 'generating' ? <p role="status" className="flex items-center gap-2"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" /> Préparation de l’entraînement à partir du cours…</p>
        : data.status === 'failed' ? <p className="text-muted-foreground">La préparation n’a pas abouti. Aucune nouvelle génération automatique n’est lancée pour cette fiche.</p>
        : <Button onClick={create}><Sparkles /> Préparer {search.mode === 'qcm' ? 'le QCM' : 'l’exercice'}</Button>}
    </div>}
    {practice && !result && <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-5">
      <p className="text-sm text-muted-foreground">{answered} / {practice.questions.length} réponses</p>
      {practice.questions.map((question, i) => <fieldset key={i} disabled={busy} className="min-w-0 rounded-lg border bg-card p-5">
        <legend className="px-2 text-sm font-medium text-primary">Question {i + 1} · {question.topic}</legend>
        <p className="mb-4 whitespace-pre-wrap break-words font-medium">{question.prompt}</p>
        {search.mode === 'qcm' ? <div className="space-y-2">{question.options.map((option, j) => <label key={j} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[:checked]:border-primary has-[:checked]:bg-accent">
          <input type="radio" name={`question-${i}`} value={String(j)} checked={answers[i] === String(j)} onChange={(e) => setAnswers(previous => ({ ...previous, [i]: e.target.value }))} className="mt-1 shrink-0 accent-primary" /><span className="min-w-0 break-words">{option}</span>
        </label>)}</div> : <Textarea aria-label={`Réponse à la question ${i + 1}`} value={answers[i] ?? ''} maxLength={5000} rows={5} onChange={e => setAnswers(previous => ({ ...previous, [i]: e.target.value }))} />}
      </fieldset>)}
      <Button type="submit" disabled={busy || answered !== practice.questions.length}>{busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <CheckCircle2 />}{busy ? 'Correction en cours…' : 'Corriger mes réponses'}</Button>
    </form>}
    {result && practice && <div className="space-y-8" aria-live="polite">
      <section className="border-y py-6"><h2 className="text-2xl font-semibold">Mon bilan{result.score !== null ? ` · ${result.score} / 10` : ` · ${result.details.reduce((sum, detail) => sum + detail.points, 0).toFixed(1)} / ${practice.questions.length}`}</h2><p className="mt-3 whitespace-pre-wrap break-words">{result.summary}</p><p className="mt-3 text-sm text-muted-foreground">Correction proposée par l’IA ; vérifie les explications avec ton cours.</p></section>
      <div className="grid gap-8 sm:grid-cols-2"><section><h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><CheckCircle2 className="size-5 text-primary" /> Points maîtrisés</h3>{result.mastered.length ? <ul className="list-disc space-y-2 pl-5">{result.mastered.map((point, i) => <li key={i} className="break-words">{point}</li>)}</ul> : <p className="text-muted-foreground">Pas encore de point confirmé sur cette tentative.</p>}</section><section><h3 className="mb-3 text-xl font-semibold">À renforcer</h3>{result.reinforce.length ? <ul className="list-disc space-y-2 pl-5">{result.reinforce.map((point, i) => <li key={i} className="break-words">{point}</li>)}</ul> : <p className="text-muted-foreground">Aucun point à renforcer relevé.</p>}</section></div>
      <section className="space-y-4"><h3 className="text-xl font-semibold">Correction détaillée</h3>{result.details.map((detail, i) => <article key={i} className="rounded-lg border bg-card p-5"><h4 className="font-semibold">Question {i + 1} · {detail.points === 1 ? 'Maîtrisée' : detail.points === 0 ? 'À revoir' : 'Partiellement maîtrisée'}</h4><p className="mt-2 break-words font-medium">{practice.questions[i]?.prompt}</p><p className="mt-2 break-words text-muted-foreground">Ta réponse : {search.mode === 'qcm' ? practice.questions[i]?.options[Number(answers[i])] : answers[i]}</p><p className="mt-3 whitespace-pre-wrap break-words">{detail.feedback}</p></article>)}</section>
      <Button variant="outline" onClick={() => { setResult(null); setAnswers({}); attemptId.current = null; setError(''); }}><RotateCcw /> Refaire cet entraînement</Button>
    </div>}
  </Shell>;
}
