-- Leftovers from the old private-access code (Dec 2026). Nothing reads or writes them; private access now uses Supabase email sign-in.
drop table if exists public.secret_access_attempts;
drop table if exists public.secret_access;
