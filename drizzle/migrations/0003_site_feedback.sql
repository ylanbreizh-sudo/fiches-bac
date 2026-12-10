CREATE TABLE public.site_feedback (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK (kind IN ('problem', 'suggestion')),
 message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
 email text CHECK (email IS NULL OR char_length(email) <= 254),
 page_path text NOT NULL CHECK (char_length(page_path) <= 500 AND page_path LIKE '/%' AND page_path NOT LIKE '//%'),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.site_feedback TO anon, authenticated;
GRANT SELECT, DELETE ON public.site_feedback TO authenticated;
GRANT ALL ON public.site_feedback TO service_role;
ALTER TABLE public.site_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "send feedback" ON public.site_feedback FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "admin read feedback" ON public.site_feedback FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin delete feedback" ON public.site_feedback FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX site_feedback_created_at_idx ON public.site_feedback(created_at DESC);