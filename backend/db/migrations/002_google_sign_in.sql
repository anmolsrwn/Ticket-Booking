-- Sign in with Google: an account may have a Google id instead of a password.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN google_sub TEXT;
-- Google's stable account id ("sub" claim); one app user per Google account.
CREATE UNIQUE INDEX users_google_sub_key ON users (google_sub);
ALTER TABLE users ADD CONSTRAINT users_login_method_check
  CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL);
