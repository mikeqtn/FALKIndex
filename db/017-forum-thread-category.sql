BEGIN;

-- A thread may now move to another category, so the forum can merge categories (server/forumCategories.ts,
-- applied by npm run forum:seed, which records each merge in falk_audit_event). Everything else about a thread
-- stays fixed, as in 005-forum.sql: its author, title, record and start date, and last_post_at only moves forward.
-- Threads are still never deleted.
CREATE OR REPLACE FUNCTION falk_guard_forum_thread() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('DELETE','TRUNCATE') THEN
    RAISE EXCEPTION 'Forum threads are never deleted; hide them with a reason' USING ERRCODE='55000';
  END IF;
  IF (NEW.id,NEW.author_id,NEW.title,NEW.watch_id,NEW.created_at) IS DISTINCT FROM
     (OLD.id,OLD.author_id,OLD.title,OLD.watch_id,OLD.created_at)
     OR NEW.last_post_at < OLD.last_post_at THEN
    RAISE EXCEPTION 'Thread % cannot be rewritten', OLD.id USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END $$;

COMMIT;
