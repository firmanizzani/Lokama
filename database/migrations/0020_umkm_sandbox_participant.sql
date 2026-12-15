BEGIN;

CREATE FUNCTION lokama.register_sandbox_business_manager(p_user_id uuid) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    INSERT INTO lokama.profiles (user_id, role, sandbox_participant)
    VALUES (p_user_id, 'business_manager', true)
    ON CONFLICT (user_id) DO NOTHING;
$$;

REVOKE ALL ON FUNCTION lokama.register_sandbox_business_manager(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION lokama.register_sandbox_business_manager(uuid) TO lokama_app;

UPDATE lokama.profiles
SET sandbox_participant = true
WHERE role = 'business_manager'
  AND status = 'active'
  AND NOT sandbox_participant;

COMMIT;
