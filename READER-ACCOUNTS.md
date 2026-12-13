# Reader account setup

The public catalog and EPUB reader run on GitHub Pages. Supabase handles email sign-in and private progress storage. With empty client configuration the reader stays in guest mode.

1. Create a dedicated Supabase project. In the Auth settings, enable Email sign-in and set the site URL to the library’s HTTPS origin.
2. Configure production SMTP in Supabase and verify the sender with the chosen email delivery service. Set the **Confirm sign up** and **Magic link or OTP** email templates to include the one-time code using `{{ .Token }}`. Supabase sends Confirm sign up to new or unconfirmed users when email confirmation is enabled. The reader asks users to enter the code in the same tab.
3. Apply `supabase/migrations/202612130001_reader_progress.sql` in the project SQL editor or via a linked Supabase migration. It creates a private-per-account reading shelf, revision-checked writes, and self-service account deletion. Use a staging project for integration checks.
4. Add the project URL and **publishable key** to `great-books/assets/reader-account-config.js`. Keep the SMTP credentials, database password, secret key, and service-role key in the respective provider settings.
5. Test sign-in and progress for two EPUBs in separate browser profiles, confirm cross-account isolation and stale-write rejection, then remove a test account and verify the progress is gone. Confirm the privacy page describes the configured email provider and relevant retention terms.

For local browser testing, serve the repository over HTTP and open `/great-books/read/`. Guest reading positions stay in browser storage. This release does not sync PDF pages or import existing guest positions.

[Email code setup](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
