CREATE TABLE IF NOT EXISTS applications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_first_name TEXT NOT NULL,
  student_last_name TEXT NOT NULL,
  student_phone TEXT NOT NULL,
  grade TEXT NOT NULL,
  guardian_first_name TEXT NOT NULL,
  guardian_last_name TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  role TEXT NOT NULL,
  guardian_signature_data_url TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT phone_digits CHECK (student_phone ~ '^[0-9+() -]{8,20}$' AND guardian_phone ~ '^[0-9+() -]{8,20}$')
);
