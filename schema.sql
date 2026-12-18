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

-- Add the new fields to existing databases as well.
ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS class_room TEXT,
  ADD COLUMN IF NOT EXISTS guardian_relationship TEXT,
  ADD COLUMN IF NOT EXISTS relationship_other TEXT,
  ADD COLUMN IF NOT EXISTS robotics_experience TEXT,
  ADD COLUMN IF NOT EXISTS practice_availability TEXT,
  ADD COLUMN IF NOT EXISTS programming_tools TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS programming_other TEXT;
