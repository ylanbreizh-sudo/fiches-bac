CREATE TABLE public.course_practices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sheet_id uuid NOT NULL, sheet_kind text NOT NULL CHECK (sheet_kind IN ('chapter','subject')), source_path text NOT NULL, mode text NOT NULL CHECK (mode IN ('qcm','exercise')), status text NOT NULL DEFAULT 'generating' CHECK (status IN ('generating','ready','failed')), content jsonb, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(sheet_id,sheet_kind,source_path,mode));
GRANT ALL ON public.course_practices TO service_role;
ALTER TABLE public.course_practices ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.practice_attempts (id uuid PRIMARY KEY, practice_id uuid NOT NULL REFERENCES public.course_practices(id) ON DELETE CASCADE, answers jsonb NOT NULL, status text NOT NULL DEFAULT 'correcting' CHECK (status IN ('correcting','ready','failed')), result jsonb, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.practice_attempts TO service_role;
ALTER TABLE public.practice_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_attempts_practice_id_idx ON public.practice_attempts(practice_id);