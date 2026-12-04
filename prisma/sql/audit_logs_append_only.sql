-- Makes audit_logs append-only at database level. Review before running.
--
-- Effect: UPDATE, DELETE and TRUNCATE on audit_logs fail for every role,
-- including the table owner. Deleting a user who has audit entries will also
-- fail, because the foreign key would have to blank audit_logs.user_id.
-- (The application deactivates users instead of deleting them.)
--
-- To undo:
--   DROP TRIGGER trg_audit_logs_no_change ON audit_logs;
--   DROP TRIGGER trg_audit_logs_no_truncate ON audit_logs;
--   DROP FUNCTION reject_audit_log_change();

BEGIN;

CREATE FUNCTION reject_audit_log_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$;

CREATE TRIGGER trg_audit_logs_no_change
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION reject_audit_log_change();

CREATE TRIGGER trg_audit_logs_no_truncate
BEFORE TRUNCATE ON audit_logs
FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_log_change();

COMMIT;
