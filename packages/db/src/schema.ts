import {
  pgTable, uuid, text, boolean, integer, timestamp, jsonb, pgEnum, uniqueIndex, index, date,
} from "drizzle-orm/pg-core";

export const schoolCategoryEnum = pgEnum("school_category", ["ECDE", "PRIMARY", "JUNIOR_SCHOOL", "SENIOR_SCHOOL", "COMPREHENSIVE"]);
export const boardingStatusEnum = pgEnum("boarding_status", ["DAY", "BOARDING", "MIXED"]);
export const schoolStatusEnum = pgEnum("school_status", ["PENDING_APPROVAL", "ACTIVE", "SUSPENDED", "TRIAL"]);
export const schoolRoleEnum = pgEnum("school_role", [
  "PRINCIPAL", "SCHOOL_ADMIN", "DEAN_OF_STUDIES", "FINANCE_OFFICER", "BOARDING_MASTER", "CLASS_TEACHER", "SUBJECT_TEACHER", "PARENT", "LEARNER",
]);
export const kemisStatusEnum = pgEnum("kemis_status", ["VALID", "INVALID", "PENDING_ULI"]);
export const curriculumSystemEnum = pgEnum("curriculum_system", ["CBC", "8_4_4"]);
export const seniorPathwayEnum = pgEnum("senior_pathway", ["UNASSIGNED", "STEM", "SOCIAL_SCIENCES", "ARTS_SPORTS"]);

export const schools = pgTable("schools", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  knecCentreCode: text("knec_centre_code"),
  kemisInstitutionCode: text("kemis_institution_code"),
  category: schoolCategoryEnum("category").notNull().default("COMPREHENSIVE"),
  boardingStatus: boardingStatusEnum("boarding_status").notNull().default("MIXED"),
  county: text("county").notNull(),
  subCounty: text("sub_county"),
  status: schoolStatusEnum("status").notNull().default("TRIAL"),
  nextAdmissionSeq: integer("next_admission_seq").notNull().default(1001),
  motto: text("motto"),
  brandColor: text("brand_color").default("#0F172A"),
  logoUrl: text("logo_url"),
  rubberStampUrl: text("rubber_stamp_url"),
  principalSignatureUrl: text("principal_signature_url"),
  encryptedIntegrations: text("encrypted_integrations"),
  billingContactPhone: text("billing_contact_phone"),
  perStudentRateKes: integer("per_student_rate_kes").notNull().default(150),
  subscriptionExpiresAt: timestamp("subscription_expires_at", { withTimezone: true }),
  modules: jsonb("modules").$type<{ aiOcr: boolean; boarding: boolean; financeMpesa: boolean; smsAlerts: boolean; feeClearanceGate: boolean }>().notNull().default({ aiOcr: false, boarding: false, financeMpesa: true, smsAlerts: true, feeClearanceGate: false }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("schools_slug_idx").on(t.slug), uniqueIndex("schools_knec_code_idx").on(t.knecCentreCode)]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  authUserId: text("auth_user_id").notNull(),
  email: text("email").notNull(),
  phoneNumber: text("phone_number"),
  fullName: text("full_name").notNull(),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("users_auth_id_idx").on(t.authUserId), uniqueIndex("users_email_idx").on(t.email)]);

export const schoolMemberships = pgTable("school_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: schoolRoleEnum("role").notNull(),
  isReadOnly: boolean("is_read_only").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("membership_school_user_role_idx").on(t.schoolId, t.userId, t.role), index("membership_school_idx").on(t.schoolId)]);

export const streams = pgTable("streams", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  academicYear: integer("academic_year").notNull().default(2026),
  gradeLevel: text("grade_level").notNull(),
  streamName: text("stream_name").notNull(),
  curriculum: curriculumSystemEnum("curriculum").notNull().default("CBC"),
  classTeacherUserId: uuid("class_teacher_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("streams_school_year_grade_name_idx").on(t.schoolId, t.academicYear, t.gradeLevel, t.streamName), index("streams_school_idx").on(t.schoolId)]);

export const students = pgTable("students", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  streamId: uuid("stream_id").references(() => streams.id, { onDelete: "set null" }),
  admissionNumber: text("admission_number").notNull(),
  firstName: text("first_name").notNull(),
  middleName: text("middle_name"),
  lastName: text("last_name").notNull(),
  gender: text("gender").notNull(),
  dateOfBirth: date("date_of_birth"),
  boardingType: boardingStatusEnum("boarding_type").notNull().default("DAY"),
  isActive: boolean("is_active").notNull().default(true),
  kemisUli: text("kemis_uli"),
  maishaNumber: text("maisha_number"),
  kemisStatus: kemisStatusEnum("kemis_status").notNull().default("PENDING_ULI"),
  kemisValidationError: text("kemis_validation_error"),
  birthCertEntryNo: text("birth_cert_entry_no"),
  bnyrOrAlienId: text("bnyr_or_alien_id"),
  knecAssessmentNo: text("knec_assessment_no"),
  kcseIndexNo: text("kcse_index_no"),
  juniorSchoolKnecCode: text("junior_school_knec_code"),
  seniorPathway: seniorPathwayEnum("senior_pathway").notNull().default("UNASSIGNED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("students_school_adm_idx").on(t.schoolId, t.admissionNumber), index("students_school_stream_idx").on(t.schoolId, t.streamId), index("students_kemis_status_idx").on(t.schoolId, t.kemisStatus)]);

export const studentGuardians = pgTable("student_guardians", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  guardianUserId: uuid("guardian_user_id").references(() => users.id, { onDelete: "set null" }),
  fullName: text("full_name").notNull(),
  phoneNumber: text("phone_number").notNull(),
  relationship: text("relationship").notNull().default("PARENT"),
  isPrimaryContact: boolean("is_primary_contact").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("guardians_school_student_idx").on(t.schoolId, t.studentId)]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").references(() => schools.id, { onDelete: "set null" }),
  actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  targetEntity: text("target_entity").notNull(),
  targetId: text("target_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("audit_school_created_idx").on(t.schoolId, t.createdAt)]);

export const examStatusEnum = pgEnum("exam_status", ["DRAFT", "DEAN_VERIFIED", "PRINCIPAL_PUBLISHED"]);

export const subjects = pgTable("subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  curriculum: curriculumSystemEnum("curriculum").notNull().default("CBC"),
  pathwayCategory: seniorPathwayEnum("pathway_category").notNull().default("UNASSIGNED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("subjects_school_code_idx").on(t.schoolId, t.code), index("subjects_school_idx").on(t.schoolId)]);

export const exams = pgTable("exams", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  term: text("term").notNull(),
  academicYear: integer("academic_year").notNull().default(2026),
  curriculum: curriculumSystemEnum("curriculum").notNull().default("CBC"),
  status: examStatusEnum("status").notNull().default("DRAFT"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("exams_school_idx").on(t.schoolId)]);

export const examMarks = pgTable("exam_marks", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  examId: uuid("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  score: integer("score").notNull(),
  cbcRubric: text("cbc_rubric").notNull(),
  kcseGrade: text("kcse_grade").notNull(),
  kcsePoints: integer("kcse_points").notNull(),
  remark: text("remark"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("marks_exam_student_subject_idx").on(t.examId, t.studentId, t.subjectId), index("marks_school_exam_idx").on(t.schoolId, t.examId)]);

export const reportCards = pgTable("report_cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  examId: uuid("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  verificationCode: text("verification_code").notNull(),
  totalMarks: integer("total_marks").notNull(),
  meanScore: text("mean_score").notNull(),
  meanGradeOrRubric: text("mean_grade_or_rubric").notNull(),
  recommendedPathway: seniorPathwayEnum("recommended_pathway").notNull().default("UNASSIGNED"),
  streamPosition: integer("stream_position"),
  streamTotal: integer("stream_total"),
  principalRemark: text("principal_remark"),
  publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("report_verification_code_idx").on(t.verificationCode), uniqueIndex("report_exam_student_idx").on(t.examId, t.studentId)]);

export const attendanceSessionTypeEnum = pgEnum("attendance_session_type", ["MORNING", "AFTERNOON", "EVENING_PREP"]);
export const attendanceStatusEnum = pgEnum("attendance_status", ["PRESENT", "ABSENT", "LATE", "EXCUSED_EXEAT", "SICKBAY"]);

export const attendanceSessions = pgTable("attendance_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  streamId: uuid("stream_id").notNull().references(() => streams.id, { onDelete: "cascade" }),
  attendanceDate: date("attendance_date").notNull(),
  sessionType: attendanceSessionTypeEnum("session_type").notNull().default("MORNING"),
  clientSyncId: text("client_sync_id"), // Idempotency key for Phase 7 Expo SQLite offline sync
  submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("att_session_stream_date_type_idx").on(t.schoolId, t.streamId, t.attendanceDate, t.sessionType),
  uniqueIndex("att_session_client_sync_idx").on(t.schoolId, t.clientSyncId),
  index("att_session_school_date_idx").on(t.schoolId, t.attendanceDate),
]);

export const attendanceRecords = pgTable("attendance_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").notNull().references(() => attendanceSessions.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  status: attendanceStatusEnum("status").notNull().default("PRESENT"),
  note: text("note"),
  clientUpdatedAt: timestamp("client_updated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("att_record_session_student_idx").on(t.sessionId, t.studentId),
  index("att_record_school_status_idx").on(t.schoolId, t.status),
]);

export const exeatStatusEnum = pgEnum("exeat_status", ["ACTIVE_OUT", "RETURNED", "OVERDUE"]);
export const sickbayStatusEnum = pgEnum("sickbay_status", ["IN_SICKBAY", "DISCHARGED", "REFERRED_HOSPITAL"]);

export const dormitories = pgTable("dormitories", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // e.g., Livingstone House, Nyayo Dorm
  gender: text("gender").notNull().default("MALE"), // MALE, FEMALE
  capacity: integer("capacity").notNull().default(60),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("dorms_school_name_idx").on(t.schoolId, t.name), index("dorms_school_idx").on(t.schoolId)]);

export const dormAllocations = pgTable("dorm_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  dormId: uuid("dorm_id").notNull().references(() => dormitories.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  bedNumber: text("bed_number"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("dorm_alloc_student_idx").on(t.schoolId, t.studentId), index("dorm_alloc_dorm_idx").on(t.dormId)]);

export const exeatPasses = pgTable("exeat_passes", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  passCode: text("pass_code").notNull(),
  reason: text("reason").notNull(),
  pickedBy: text("picked_by").notNull(), // Parent/Guardian name & ID
  expectedReturnAt: timestamp("expected_return_at", { withTimezone: true }).notNull(),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  status: exeatStatusEnum("status").notNull().default("ACTIVE_OUT"),
  clientSyncId: text("client_sync_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("exeat_pass_code_idx").on(t.passCode), index("exeat_school_status_idx").on(t.schoolId, t.status)]);

export const sickbayVisits = pgTable("sickbay_visits", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  complaint: text("complaint").notNull(),
  treatmentNotes: text("treatment_notes"),
  status: sickbayStatusEnum("status").notNull().default("IN_SICKBAY"),
  admittedAt: timestamp("admitted_at", { withTimezone: true }).defaultNow().notNull(),
  dischargedAt: timestamp("discharged_at", { withTimezone: true }),
}, (t) => [index("sickbay_school_status_idx").on(t.schoolId, t.status)]);

export const messageChannelEnum = pgEnum("message_channel", ["SMS", "WHATSAPP"]);
export const messageDeliveryStatusEnum = pgEnum("message_delivery_status", [
  "QUEUED",
  "SENT_VERIFIED",
  "FAILED",
  "SANDBOX_SIMULATED",
]);

export const schoolCirculars = pgTable("school_circulars", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("NEWSLETTER"), // NEWSLETTER, CIRCULAR, FEE_STRUCTURE, TIMETABLE
  summary: text("summary"),
  fileUrl: text("file_url").notNull(),
  fileName: text("file_name").notNull(),
  targetAudience: text("target_audience").notNull().default("ALL_PARENTS"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("circulars_school_created_idx").on(t.schoolId, t.createdAt)]);

export const messageLogs = pgTable("message_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
  recipientName: text("recipient_name").notNull(),
  recipientPhone: text("recipient_phone").notNull(), // Normalized +2547...
  channel: messageChannelEnum("channel").notNull(),
  body: text("body").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  providerName: text("provider_name").notNull(),
  providerMessageId: text("provider_message_id"),
  status: messageDeliveryStatusEnum("status").notNull().default("QUEUED"),
  errorReason: text("error_reason"),
  retryCount: integer("retry_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("msg_school_idempotency_idx").on(t.schoolId, t.idempotencyKey),
  index("msg_school_created_idx").on(t.schoolId, t.createdAt),
]);

export const paymentChannelEnum = pgEnum("payment_channel", ["MPESA_STK", "MPESA_PAYBILL", "BANK_SLIP", "CASH"]);
export const paymentStatusEnum = pgEnum("payment_status", ["PENDING_STK", "CONFIRMED_VERIFIED", "FAILED", "SANDBOX_RECORDED"]);

export const feeStructures = pgTable("fee_structures", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  term: text("term").notNull().default("Term 1"),
  academicYear: integer("academic_year").notNull().default(2026),
  boardingType: boardingStatusEnum("boarding_type").notNull().default("BOARDING"),
  amountKes: integer("amount_kes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("fee_struct_school_idx").on(t.schoolId)]);

export const feeInvoices = pgTable("fee_invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  structureId: uuid("structure_id").references(() => feeStructures.id, { onDelete: "set null" }),
  term: text("term").notNull().default("Term 1"),
  academicYear: integer("academic_year").notNull().default(2026),
  billedKes: integer("billed_kes").notNull(),
  paidKes: integer("paid_kes").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("fee_inv_student_term_year_idx").on(t.schoolId, t.studentId, t.term, t.academicYear),
  index("fee_inv_school_idx").on(t.schoolId),
]);

export const feePayments = pgTable("fee_payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").references(() => feeInvoices.id, { onDelete: "set null" }),
  amountKes: integer("amount_kes").notNull(),
  channel: paymentChannelEnum("channel").notNull().default("MPESA_STK"),
  mpesaReceiptNo: text("mpesa_receipt_no").notNull(),
  checkoutRequestId: text("checkout_request_id"),
  payerPhone: text("payer_phone"),
  status: paymentStatusEnum("status").notNull().default("CONFIRMED_VERIFIED"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("fee_pay_school_receipt_idx").on(t.schoolId, t.mpesaReceiptNo),
  index("fee_pay_school_created_idx").on(t.schoolId, t.createdAt),
]);

export const saasInvoices = pgTable("saas_invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").notNull().references(() => schools.id, { onDelete: "cascade" }),
  termLabel: text("term_label").notNull(),
  activeLearnersCount: integer("active_learners_count").notNull().default(0),
  amountKes: integer("amount_kes").notNull(),
  payerPhone: text("payer_phone"),
  checkoutRequestId: text("checkout_request_id"),
  mpesaReceiptNo: text("mpesa_receipt_no").notNull(),
  status: text("status").notNull().default("PENDING_STK"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("saas_inv_school_idx").on(t.schoolId)]);

export const appUsers = pgTable("app_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
  role: text("role").notNull().default("TEACHER"), // MAIN_ADMIN, TEACHER, STUDENT
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  isApproved: boolean("is_approved").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("app_users_email_idx").on(t.email), index("app_users_school_idx").on(t.schoolId)]);

export const passwordResets = pgTable("password_resets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
}, (t) => [uniqueIndex("pwd_reset_token_idx").on(t.token)]);

export const emailLogs = pgTable("email_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id").references(() => schools.id, { onDelete: "set null" }),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  bodyText: text("body_text").notNull(),
  status: text("status").notNull().default("SENT"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
