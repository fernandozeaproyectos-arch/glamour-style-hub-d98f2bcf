ALTER TABLE public.ge_model_applications
  ADD COLUMN IF NOT EXISTS whatsapp text;
NOTIFY pgrst, 'reload schema';
