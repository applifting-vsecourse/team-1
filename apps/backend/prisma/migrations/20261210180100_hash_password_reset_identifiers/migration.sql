-- Keep previously issued reset links usable with the same identifier hash as Better Auth.
UPDATE "verification"
SET "identifier" = 'reset-password-sha256:' || encode(sha256(convert_to("identifier", 'UTF8')), 'hex')
WHERE "identifier" LIKE 'reset-password:%';
