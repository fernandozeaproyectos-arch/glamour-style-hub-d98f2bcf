ALTER TABLE public.ge_model_applications
  ADD COLUMN IF NOT EXISTS birth_date date;
