CREATE TABLE public.subject_sheets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
 title text NOT NULL,
 file_path text NOT NULL,
 file_type text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subject_sheets TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subject_sheets TO authenticated;
GRANT ALL ON public.subject_sheets TO service_role;
ALTER TABLE public.subject_sheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read" ON public.subject_sheets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin insert" ON public.subject_sheets FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin update" ON public.subject_sheets FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin delete" ON public.subject_sheets FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX subject_sheets_subject_id_idx ON public.subject_sheets(subject_id, created_at);
CREATE INDEX subject_sheets_file_path_idx ON public.subject_sheets(file_path);
ALTER POLICY "fiches read published" ON storage.objects USING (bucket_id = 'fiches' AND (EXISTS (SELECT 1 FROM public.sheets s WHERE s.file_path = storage.objects.name) OR EXISTS (SELECT 1 FROM public.subject_sheets s WHERE s.file_path = storage.objects.name)));
ALTER POLICY "fiches read published or admin" ON storage.objects USING (bucket_id = 'fiches' AND (EXISTS (SELECT 1 FROM public.sheets s WHERE s.file_path = storage.objects.name) OR EXISTS (SELECT 1 FROM public.subject_sheets s WHERE s.file_path = storage.objects.name) OR (select public.has_role((select auth.uid()), 'admin'))));
CREATE FUNCTION public.reorder_chapters(_subject_id uuid, _chapter_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF NOT coalesce(public.has_role(auth.uid(), 'admin'), false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM id FROM public.subjects WHERE id = _subject_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Subject not found'; END IF;
 IF _chapter_ids IS NULL OR cardinality(_chapter_ids) <> (SELECT count(*) FROM public.chapters WHERE subject_id = _subject_id)
 OR cardinality(_chapter_ids) <> (SELECT count(DISTINCT id) FROM unnest(_chapter_ids) AS ids(id))
 OR EXISTS (SELECT 1 FROM unnest(_chapter_ids) AS ids(id) WHERE id IS NULL OR NOT EXISTS (SELECT 1 FROM public.chapters c WHERE c.id = ids.id AND c.subject_id = _subject_id)) THEN
 RAISE EXCEPTION 'Invalid chapter order'; END IF;
 UPDATE public.chapters c SET position = ids.ordinality::integer - 1 FROM unnest(_chapter_ids) WITH ORDINALITY AS ids(id, ordinality) WHERE c.id = ids.id AND c.subject_id = _subject_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_chapters(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_chapters(uuid, uuid[]) TO authenticated, service_role;