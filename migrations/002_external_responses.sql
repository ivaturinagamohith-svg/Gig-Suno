CREATE TABLE IF NOT EXISTS external_responses (
  id uuid PRIMARY KEY,
  grievance_id varchar(32) NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES admins(id),
  response_date date NOT NULL,
  summary text NOT NULL,
  status varchar(40) NOT NULL CHECK (status IN (
    'External Response Received',
    'Additional Information Required',
    'Escalation Prepared',
    'Rejected / Unresolved'
  )),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS external_responses_grievance_idx
  ON external_responses(grievance_id, created_at DESC);
