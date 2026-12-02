CREATE SEQUENCE IF NOT EXISTS grievance_number_seq START 1;

CREATE TABLE IF NOT EXISTS workers (
  id uuid PRIMARY KEY,
  full_name varchar(120) NOT NULL,
  phone varchar(10) NOT NULL UNIQUE,
  email varchar(254),
  password_hash text NOT NULL,
  preferred_languages text[] NOT NULL CHECK (cardinality(preferred_languages) BETWEEN 1 AND 3),
  work_platforms text[] NOT NULL CHECK (cardinality(work_platforms) >= 1),
  other_platform_name varchar(120),
  work_type varchar(60) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS workers_email_lower_unique
  ON workers (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY,
  email varchar(254) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role varchar(20) NOT NULL CHECK (role = 'owner'),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS one_owner_admin
  ON admins (role) WHERE role = 'owner';

CREATE TABLE IF NOT EXISTS grievances (
  id varchar(32) PRIMARY KEY,
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  platform varchar(120) NOT NULL,
  category varchar(120) NOT NULL,
  incident_date date,
  reference_id varchar(160),
  disputed_amount numeric(12, 2) CHECK (disputed_amount IS NULL OR disputed_amount >= 0),
  description text NOT NULL,
  worker_argument text,
  requested_resolution text,
  preferred_language varchar(5) NOT NULL,
  english_complaint text NOT NULL DEFAULT '',
  translated_complaint text NOT NULL DEFAULT '',
  status varchar(40) NOT NULL DEFAULT 'Draft' CHECK (status IN (
    'Draft',
    'Received by GigSuno',
    'Under Admin Review',
    'Additional Information Required',
    'Ready for External Submission',
    'Submitted to External Platform',
    'Awaiting External Response',
    'External Response Received',
    'Escalation Prepared',
    'Resolved',
    'Rejected / Unresolved'
  )),
  priority varchar(10) NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS grievances_worker_created_idx ON grievances(worker_id, created_at DESC);
CREATE INDEX IF NOT EXISTS grievances_status_platform_idx ON grievances(status, platform);
CREATE INDEX IF NOT EXISTS grievances_created_idx ON grievances(created_at DESC);

CREATE TABLE IF NOT EXISTS evidence (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  file_name varchar(255) NOT NULL,
  file_type varchar(100) NOT NULL,
  category varchar(80) NOT NULL DEFAULT 'Incident Evidence',
  file_size integer NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  storage_path text NOT NULL UNIQUE,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS evidence_grievance_idx ON evidence(grievance_id, uploaded_at);

CREATE TABLE IF NOT EXISTS grievance_events (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  event_type varchar(80) NOT NULL,
  description text NOT NULL,
  visibility varchar(10) NOT NULL CHECK (visibility IN ('worker', 'internal')),
  actor_type varchar(10) NOT NULL CHECK (actor_type IN ('worker', 'owner', 'system')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS grievance_events_timeline_idx ON grievance_events(grievance_id, created_at);

CREATE TABLE IF NOT EXISTS external_submissions (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  platform varchar(120) NOT NULL,
  ticket_id varchar(160),
  submission_date date NOT NULL,
  submission_method varchar(40) NOT NULL CHECK (submission_method IN ('partner app', 'official email', 'other official channel')),
  submission_notes text,
  confirmation_reference varchar(255),
  confirmed_by_admin uuid NOT NULL REFERENCES admins(id),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS external_submissions_grievance_idx ON external_submissions(grievance_id, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_notes (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES admins(id),
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resolutions (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL UNIQUE REFERENCES grievances(id) ON DELETE CASCADE,
  outcome varchar(80) NOT NULL,
  confirmed_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (confirmed_amount >= 0),
  response_date date NOT NULL,
  response_summary text NOT NULL,
  notes text,
  worker_confirmed boolean NOT NULL DEFAULT false,
  recorded_by_admin uuid NOT NULL REFERENCES admins(id),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id uuid PRIMARY KEY,
  admin_id uuid NOT NULL REFERENCES admins(id),
  action varchar(100) NOT NULL,
  grievance_id varchar(32) REFERENCES grievances(id) ON DELETE SET NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx ON admin_audit_log(created_at DESC);
