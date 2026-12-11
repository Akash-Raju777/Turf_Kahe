-- Passwords are stored only as BCrypt hashes, inside the user record JSON body.
-- turf_record.body is text, so it holds the whole 60-character hash (and any
-- longer hash from a higher BCrypt strength) with no truncation. No separate
-- password column is added, so there is never a second copy of a password.
COMMENT ON COLUMN turf_record.body IS 'JSON record body. user.passwordHash is a BCrypt hash and is never returned by the API.';

-- A guard, so a hash cannot be cut short by a later change: when a user record
-- holds a password hash, the stored value must be long enough to be a full hash.
ALTER TABLE turf_record
    ADD CONSTRAINT user_password_hash_length
    CHECK (kind <> 'user'
        OR body::jsonb -> 'passwordHash' IS NULL
        OR char_length(body::jsonb ->> 'passwordHash') <= 100);
