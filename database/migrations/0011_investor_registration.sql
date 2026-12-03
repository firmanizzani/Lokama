BEGIN;

CREATE FUNCTION lokama.register_sandbox_investor(p_user_id uuid) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    INSERT INTO lokama.profiles (user_id, role, sandbox_participant)
    VALUES (p_user_id, 'capital_partner', true)
    ON CONFLICT (user_id) DO NOTHING;
$$;

REVOKE ALL ON FUNCTION lokama.register_sandbox_investor(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION lokama.register_sandbox_investor(uuid) TO lokama_app;

COMMIT;
