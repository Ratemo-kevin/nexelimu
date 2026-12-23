ALTER TABLE school_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE streams FORCE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE students FORCE ROW LEVEL SECURITY;
ALTER TABLE student_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_guardians FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_memberships ON school_memberships;
DROP POLICY IF EXISTS tenant_isolation_streams ON streams;
DROP POLICY IF EXISTS tenant_isolation_students ON students;
DROP POLICY IF EXISTS tenant_isolation_guardians ON student_guardians;
DROP POLICY IF EXISTS tenant_isolation_audit_logs ON audit_logs;

CREATE POLICY tenant_isolation_memberships ON school_memberships USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_streams ON streams USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_students ON students USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_guardians ON student_guardians USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_audit_logs ON audit_logs USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects FORCE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams FORCE ROW LEVEL SECURITY;
ALTER TABLE exam_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_marks FORCE ROW LEVEL SECURITY;
ALTER TABLE report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_cards FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_subjects ON subjects;
DROP POLICY IF EXISTS tenant_isolation_exams ON exams;
DROP POLICY IF EXISTS tenant_isolation_exam_marks ON exam_marks;
DROP POLICY IF EXISTS tenant_isolation_report_cards ON report_cards;

CREATE POLICY tenant_isolation_subjects ON subjects USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_exams ON exams USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_exam_marks ON exam_marks USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_report_cards ON report_cards USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_att_sessions ON attendance_sessions;
DROP POLICY IF EXISTS tenant_isolation_att_records ON attendance_records;

CREATE POLICY tenant_isolation_att_sessions ON attendance_sessions USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_att_records ON attendance_records USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
ALTER TABLE dormitories ENABLE ROW LEVEL SECURITY;
ALTER TABLE dormitories FORCE ROW LEVEL SECURITY;
ALTER TABLE dorm_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE dorm_allocations FORCE ROW LEVEL SECURITY;
ALTER TABLE exeat_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE exeat_passes FORCE ROW LEVEL SECURITY;
ALTER TABLE sickbay_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE sickbay_visits FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_dorms ON dormitories;
DROP POLICY IF EXISTS tenant_isolation_dorm_alloc ON dorm_allocations;
DROP POLICY IF EXISTS tenant_isolation_exeat ON exeat_passes;
DROP POLICY IF EXISTS tenant_isolation_sickbay ON sickbay_visits;

CREATE POLICY tenant_isolation_dorms ON dormitories USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_dorm_alloc ON dorm_allocations USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_exeat ON exeat_passes USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_sickbay ON sickbay_visits USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
ALTER TABLE school_circulars ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_circulars FORCE ROW LEVEL SECURITY;
ALTER TABLE message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_circulars ON school_circulars;
DROP POLICY IF EXISTS tenant_isolation_msg_logs ON message_logs;

CREATE POLICY tenant_isolation_circulars ON school_circulars USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_msg_logs ON message_logs USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures FORCE ROW LEVEL SECURITY;
ALTER TABLE fee_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_invoices FORCE ROW LEVEL SECURITY;
ALTER TABLE fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_fee_struct ON fee_structures;
DROP POLICY IF EXISTS tenant_isolation_fee_inv ON fee_invoices;
DROP POLICY IF EXISTS tenant_isolation_fee_pay ON fee_payments;

CREATE POLICY tenant_isolation_fee_struct ON fee_structures USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_fee_inv ON fee_invoices USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
CREATE POLICY tenant_isolation_fee_pay ON fee_payments USING (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true)) WITH CHECK (current_setting('app.is_super_admin', true) = 'true' OR school_id::text = current_setting('app.current_school_id', true));
