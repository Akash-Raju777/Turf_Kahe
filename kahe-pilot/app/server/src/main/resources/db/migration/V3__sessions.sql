-- Task 7: session records already live in turf_record (kind = 'session'). These
-- additions make the per-user session limit and the expiry cleanup cheap and
-- deterministic without moving sessions to a second storage system.
--
-- A login number gives a stable "oldest first" order, because two logins in the
-- same instant would otherwise tie on createdAt.
CREATE SEQUENCE session_number START WITH 1;

-- The per-user lookup used by the session limit and by logout-all.
CREATE INDEX turf_session_user ON turf_record ((body::jsonb ->> 'userId'))
    WHERE kind = 'session';

-- The expiry sweep reads expired sessions only.
CREATE INDEX turf_session_expiry ON turf_record ((body::jsonb ->> 'expiresAt'))
    WHERE kind = 'session';
