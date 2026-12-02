ALTER TABLE evidence
  ADD COLUMN IF NOT EXISTS category varchar(80) NOT NULL DEFAULT 'Incident Evidence';
