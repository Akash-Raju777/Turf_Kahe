import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@/src/theme";
import { ALLOWED_EMAIL_DOMAIN } from "@/src/config";
import {
  DEPARTMENTS,
  PROVISIONAL_NOTE,
  findProgramme,
  programmesForDepartment,
} from "@/src/academic/catalogue";
import {
  admissionYearOptions,
  checkRollAgainstSelection,
  graduationYearFor,
  kolkataDateParts,
  normaliseRollNumber,
  parseRollNumber,
  resolveAcademicStanding,
  semesterLabel,
  semesterOptionsForYear,
  yearLabel,
  yearOptionsForDuration,
} from "@/src/academic/standing";
import { getApi, HttpApiError } from "@/src/services/api";
import {
  collegeEmailProblem,
  displayNameProblem,
  normaliseWhitespace,
  registrationPasswordProblems,
  rollNumberProblem,
} from "@/src/validation/fields";
import { useSession } from "@/src/auth/session";
import {
  AppButton,
  Banner,
  Card,
  Checkbox,
  Divider,
  InfoRow,
  SelectField,
  useReducedMotion,
} from "@/src/ui";
import {
  AuthField,
  AuthHeader,
  AuthScreen,
  Stepper,
  SuccessOverlay,
} from "@/src/ui/auth";

const STEPS = [
  {
    title: "Personal Information",
    caption: "Your name, college email and campus roll number.",
  },
  {
    title: "Academic Information",
    caption: "Your department, programme and where you are in the course.",
  },
  {
    title: "Account Security",
    caption: "Choose a password for your KAHE Turf account.",
  },
  {
    title: "Review & Create",
    caption: "Check everything once, then create your account.",
  },
];

function passwordScore(value: string): number {
  let score = 0;
  if (value.length >= 10) score += 1;
  if (/[A-Za-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (value.length >= 12 || /[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

const STRENGTH_LABELS = ["Too short", "Weak", "Getting there", "Good", "Strong"];

export default function Register() {
  const router = useRouter();
  const { refreshSession } = useSession();
  const today = kolkataDateParts();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [rollNumber, setRollNumber] = useState("");

  const [departmentId, setDepartmentId] = useState("");
  const [degreeType, setDegreeType] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [admissionYear, setAdmissionYear] = useState("");
  const [currentYear, setCurrentYear] = useState("");
  const [currentSemester, setCurrentSemester] = useState("");
  const [manualAcademic, setManualAcademic] = useState(false);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const navigateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitInProgress = useRef(false);
  useEffect(() => () => {
    if (navigateTimer.current) clearTimeout(navigateTimer.current);
  }, []);

  const programme = findProgramme(programmeId);
  const duration = programme?.durationYears ?? 4;
  const departmentProgrammes = programmesForDepartment(departmentId);
  const degreeOptions = Array.from(new Set(departmentProgrammes.map((entry) => entry.degree)));
  const programmeOptions = departmentProgrammes.filter(
    (entry) => !degreeType || entry.degree === degreeType
  );

  const suggestion = resolveAcademicStanding({
    admissionYear: admissionYear ? Number(admissionYear) : null,
    programmeDurationYears: duration,
    today,
  });
  const graduationYear = graduationYearFor(
    admissionYear ? Number(admissionYear) : null,
    duration
  );

  const parsedRoll = parseRollNumber(rollNumber);

  const clearError = (key: string) =>
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));

  const applySuggestion = (yearValue: string, durationYears: number) => {
    if (!yearValue) return;
    const standing = resolveAcademicStanding({
      admissionYear: Number(yearValue),
      programmeDurationYears: durationYears,
      today,
    });
    if (standing.year && standing.semester) {
      setCurrentYear(String(standing.year));
      setCurrentSemester(String(standing.semester));
      setManualAcademic(false);
    }
  };

  const chooseDepartment = (id: string) => {
    setDepartmentId(id);
    clearError("department");
    const list = programmesForDepartment(id);
    if (list.length === 1) {
      setDegreeType(list[0].degree);
      setProgrammeId(list[0].id);
      applySuggestion(admissionYear, list[0].durationYears);
    } else {
      setDegreeType("");
      setProgrammeId("");
    }
  };

  const chooseDegree = (degree: string) => {
    setDegreeType(degree);
    clearError("degree");
    const list = programmesForDepartment(departmentId).filter((entry) => entry.degree === degree);
    if (list.length === 1) {
      setProgrammeId(list[0].id);
      applySuggestion(admissionYear, list[0].durationYears);
    } else {
      setProgrammeId("");
    }
  };

  const chooseProgramme = (id: string) => {
    setProgrammeId(id);
    clearError("programme");
    const found = findProgramme(id);
    if (found) {
      setDegreeType(found.degree);
      applySuggestion(admissionYear, found.durationYears);
    }
  };

  const chooseAdmissionYear = (value: string) => {
    setAdmissionYear(value);
    clearError("admissionYear");
    applySuggestion(value, duration);
  };

  const chooseYear = (value: string) => {
    setCurrentYear(value);
    setManualAcademic(true);
    clearError("currentYear");
    const options = semesterOptionsForYear(Number(value));
    if (!options.map(String).includes(currentSemester)) {
      setCurrentSemester(String(options[0]));
    }
  };

  const validateStep = (index: number) => {
    const next: Record<string, string> = {};
    if (index === 0) {
      const nameProblem = displayNameProblem(fullName);
      const emailProblem = collegeEmailProblem(email, ALLOWED_EMAIL_DOMAIN);
      const rollProblem = rollNumberProblem(rollNumber);
      if (nameProblem) next.fullName = nameProblem;
      if (emailProblem) next.email = emailProblem;
      if (rollProblem) next.roll = rollProblem;
      return next;
    }

    if (index === 1) {
      if (!departmentId) next.department = "Select your department.";
      if (!degreeType) next.degree = "Select your degree type.";
      if (!programmeId) next.programme = "Select your programme.";
      if (!admissionYear) next.admissionYear = "Select your admission year.";
      if (!currentYear) next.currentYear = "Select your current academic year.";
      if (!currentSemester) next.currentSemester = "Select your current semester.";

      if (programmeId && parsedRoll.ok) {
        const check = checkRollAgainstSelection(parsedRoll, {
          programmeId,
          admissionYear: Number(admissionYear),
        });
        if (!check.matches && !check.needsManualSelection) {
          next.programme = check.problems[0];
        }
      }
      return next;
    }

    if (index === 2) {
      const weak = registrationPasswordProblems(password, email, fullName);
      if (weak.length > 0) next.password = weak[0];
      if (!confirm) next.confirm = "Re-enter your password.";
      else if (confirm !== password) next.confirm = "Passwords do not match.";
      return next;
    }

    if (!confirmed) next.confirmed = "Confirm your details to continue.";
    return next;
  };

  const goNext = () => {
    setError("");
    if (step === STEPS.length - 1) {
      void submit();
      return;
    }
    const found = validateStep(step);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setDirection(1);
    setStep((current) => current + 1);
  };

  const goBack = () => {
    setError("");
    setErrors({});
    if (step === 0) {
      router.back();
      return;
    }
    setDirection(-1);
    setStep((current) => current - 1);
  };

  const submit = async () => {
    if (submitInProgress.current) return;
    const found = Object.assign({}, validateStep(0), validateStep(1), validateStep(2), validateStep(3));
    if (Object.keys(found).length > 0) {
      setErrors(found);
      const firstInvalidStep = Object.keys(found).some((key) => ["fullName", "email", "roll"].includes(key))
        ? 0
        : Object.keys(found).some((key) => ["department", "degree", "programme", "admissionYear", "currentYear", "currentSemester"].includes(key))
          ? 1
          : Object.keys(found).some((key) => ["password", "confirm"].includes(key))
            ? 2
            : 3;
      setStep(firstInvalidStep);
      return;
    }
    submitInProgress.current = true;
    setSubmitting(true);
    setError("");
    try {
      const result = await getApi().registerStudent({
        fullName: normaliseWhitespace(fullName),
        email: email.trim().toLowerCase(),
        password,
        rollNumber: normaliseRollNumber(rollNumber),
        departmentId,
        programmeId,
        programmeDurationYears: duration,
        admissionYear: Number(admissionYear),
        currentYear: Number(currentYear),
        currentSemester: Number(currentSemester),
        graduationYear: graduationYear ?? undefined,
        academicSource: "self_reported",
      });

      await refreshSession();
      setSuccess(true);

      navigateTimer.current = setTimeout(() => {
        if (result.emailVerificationRequired) {
          router.replace({
            pathname: "/(auth)/verify-email",
            params: { email: result.user.email },
          });
        } else {
          router.replace("/(tabs)");
        }
      }, 1500);
    } catch (e) {
      if (e instanceof HttpApiError && Object.keys(e.fieldErrors).length > 0) {
        const serverToForm: Record<string, string> = {
          fullName: "fullName",
          email: "email",
          password: "password",
          rollNumber: "roll",
          departmentId: "department",
          programmeId: "programme",
          programmeDurationYears: "degree",
          admissionYear: "admissionYear",
          currentYear: "currentYear",
          currentSemester: "currentSemester",
        };
        const mapped: Record<string, string> = {};
        for (const [field, message] of Object.entries(e.fieldErrors)) {
          const formField = serverToForm[field];
          if (formField) mapped[formField] = message;
        }
        setErrors(mapped);
        if (Object.keys(mapped).length > 0) {
          const firstField = Object.keys(mapped)[0];
          setStep(["fullName", "email", "roll"].includes(firstField) ? 0
            : ["department", "degree", "programme", "admissionYear", "currentYear", "currentSemester"].includes(firstField) ? 1
              : firstField === "password" ? 2 : 3);
        }
        setError(Object.keys(mapped).length === Object.keys(e.fieldErrors).length ? "" : e.message);
      } else {
        setError(e instanceof Error ? e.message : "Could not create your account. Please try again.");
      }
    } finally {
      submitInProgress.current = false;
      setSubmitting(false);
    }
  };

  const last = step === STEPS.length - 1;
  const score = passwordScore(password);

  return (
    <View style={{ flex: 1 }}>
      <AuthScreen
        layout="full"
        busy={submitting}
        busyLabel="Creating your account…"
        scrollKey={step}
        header={<AuthHeader onBack={goBack} label="CREATE STUDENT ACCOUNT" />}
        footer={
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={last ? "CREATE MY ACCOUNT" : "Continue"}
              onPress={goNext}
              disabled={last && (!confirmed || submitting || Object.keys(validateStep(0)).length > 0
                || Object.keys(validateStep(1)).length > 0 || Object.keys(validateStep(2)).length > 0)}
              iconRight={last ? "checkmark-circle-outline" : "arrow-forward"}
            />
            {step > 0 ? (
              <AppButton label="Back" variant="ghost" onPress={goBack} disabled={submitting} />
            ) : null}
          </View>
        }
      >
        <Stepper
          step={step + 1}
          total={STEPS.length}
          title={STEPS[step].title}
          caption={STEPS[step].caption}
        />

        <StepTransition step={step} direction={direction}>
          <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, gap: spacing.lg }}>
            {error ? <Banner tone="error" message={error} /> : null}

            {step === 0 ? (
              <>
                <AuthField
                  label="Full Name"
                  value={fullName}
                  onChangeText={(value) => {
                    setFullName(value);
                    clearError("fullName");
                  }}
                  placeholder="As printed on your college record"
                  icon="person-outline"
                  autoCapitalize="words"
                  textContentType="name"
                  error={errors.fullName}
                  editable={!submitting}
                />
                <AuthField
                  label="College Email"
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    clearError("email");
                  }}
                  placeholder={`rollnumber@${ALLOWED_EMAIL_DOMAIN}`}
                  icon="mail-outline"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  error={errors.email}
                  editable={!submitting}
                />
                <AuthField
                  label="Roll Number"
                  value={rollNumber}
                  onChangeText={(value) => {
                    setRollNumber(value.toUpperCase());
                    clearError("roll");
                  }}
                  placeholder="25BTAD002"
                  icon="id-card-outline"
                  autoCapitalize="characters"
                  maxLength={20}
                  error={errors.roll}
                  editable={!submitting}
                />

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: spacing.sm,
                    backgroundColor: colors.background,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  }}
                >
                  <Ionicons
                    name={parsedRoll.ok ? "checkmark-circle-outline" : "information-circle-outline"}
                    size={15}
                    color={colors.primary}
                    style={{ marginTop: 1 }}
                  />
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted, flex: 1, lineHeight: 17 }]}>
                    {!rollNumber
                      ? "Enter the roll number issued by your department."
                      : parsedRoll.ok
                        ? "Roll number format recognised. Your department and year are confirmed separately in the next step."
                        : "We could not read this roll number. You can continue — the sports office will verify it."}
                  </Text>
                </View>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <SelectField
                  label="Department"
                  placeholder="Select your department"
                  value={departmentId}
                  icon="business-outline"
                  title="Department"
                  searchable
                  options={DEPARTMENTS.map((department) => ({
                    value: department.id,
                    label: department.name,
                  }))}
                  error={errors.department}
                  onChange={chooseDepartment}
                  disabled={submitting}
                />

                <SelectField
                  label="Degree Type"
                  placeholder={departmentId ? "Select your degree" : "Select a department first"}
                  value={degreeType}
                  icon="ribbon-outline"
                  title="Degree Type"
                  options={degreeOptions.map((degree) => ({ value: degree, label: degree }))}
                  error={errors.degree}
                  onChange={chooseDegree}
                  disabled={submitting || !departmentId}
                />

                <SelectField
                  label="Programme"
                  placeholder={degreeType ? "Select your programme" : "Select a degree first"}
                  value={programmeId}
                  icon="school-outline"
                  title="Programme"
                  options={programmeOptions.map((entry) => ({
                    value: entry.id,
                    label: entry.name,
                    description: `${entry.degree} · ${entry.durationYears} years`,
                  }))}
                  error={errors.programme}
                  onChange={chooseProgramme}
                  disabled={submitting || !degreeType}
                />

                <SelectField
                  label="Admission Year"
                  placeholder="Select your admission year"
                  value={admissionYear}
                  icon="calendar-outline"
                  title="Admission Year"
                  options={admissionYearOptions(today, 8).map((year) => ({
                    value: String(year),
                    label: String(year),
                  }))}
                  error={errors.admissionYear}
                  onChange={chooseAdmissionYear}
                  disabled={submitting}
                />

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: spacing.sm,
                    backgroundColor: colors.background,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  }}
                >
                  <Ionicons name="sparkles-outline" size={15} color={colors.primary} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[typography.labelSm, { color: colors.primary, letterSpacing: 0.6 }]}>
                      SUGGESTED ACADEMIC POSITION
                    </Text>
                    <Text style={[typography.bodySm, { color: colors.onSurface }]}>
                      {suggestion.year && suggestion.semester
                        ? `${yearLabel(suggestion.year)} · ${semesterLabel(suggestion.semester)}`
                        : "Select an admission year to see a suggestion"}
                    </Text>
                    <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 16 }]}>
                      {manualAcademic
                        ? "You changed this manually. Confirm it matches your records."
                        : "Calculated from your admission year and the KAHE academic calendar."}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: spacing.md }}>
                  <View style={{ flex: 1 }}>
                    <SelectField
                      label="Academic Year"
                      placeholder="Year"
                      value={currentYear}
                      title="Current Academic Year"
                      options={yearOptionsForDuration(duration).map((year) => ({
                        value: String(year),
                        label: yearLabel(year),
                      }))}
                      error={errors.currentYear}
                      onChange={chooseYear}
                      disabled={submitting}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <SelectField
                      label="Semester"
                      placeholder="Semester"
                      value={currentSemester}
                      title="Current Semester"
                      options={semesterOptionsForYear(Number(currentYear) || 1).map((semester) => ({
                        value: String(semester),
                        label: semesterLabel(semester),
                      }))}
                      error={errors.currentSemester}
                      onChange={(value) => {
                        setCurrentSemester(value);
                        setManualAcademic(true);
                        clearError("currentSemester");
                      }}
                      disabled={submitting}
                    />
                  </View>
                </View>

                <Card tone="muted" padded style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>Graduation Year</Text>
                    <Text style={[typography.titleMd, { color: colors.onSurface }]}>
                      {graduationYear ?? "—"}
                    </Text>
                  </View>
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 16 }]}>
                    Admission year plus the {duration}-year programme duration. You can review this before
                    creating your account.
                  </Text>
                </Card>

                <Text style={[typography.fine, { color: colors.onSurfaceDisabled, lineHeight: 16 }]}>
                  {PROVISIONAL_NOTE}
                </Text>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <AuthField
                  label="Password"
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    clearError("password");
                  }}
                  placeholder="At least 10 characters"
                  icon="lock-closed-outline"
                  secure
                  autoComplete="new-password"
                  textContentType="newPassword"
                  error={errors.password}
                  editable={!submitting}
                />

                <View style={{ gap: spacing.sm }}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {[1, 2, 3, 4].map((segment) => (
                      <View
                        key={segment}
                        style={{
                          flex: 1,
                          height: 4,
                          borderRadius: 2,
                          backgroundColor:
                            score >= segment ? colors.primary : colors.surfaceContainer,
                        }}
                      />
                    ))}
                  </View>
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                    Strength: {STRENGTH_LABELS[score]}
                  </Text>
                </View>

                <AuthField
                  label="Confirm Password"
                  value={confirm}
                  onChangeText={(value) => {
                    setConfirm(value);
                    clearError("confirm");
                  }}
                  placeholder="Re-enter your password"
                  icon="lock-closed-outline"
                  secure
                  autoComplete="new-password"
                  textContentType="newPassword"
                  error={errors.confirm}
                  editable={!submitting}
                />

                <View style={{ gap: spacing.xs }}>
                  <PasswordRule met={password.length >= 10} label="At least 10 characters" />
                  <PasswordRule met={/[A-Za-z]/.test(password)} label="Contains a letter" />
                  <PasswordRule met={/\d/.test(password)} label="Contains a number" />
                </View>

                <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 16 }]}>
                  Use a password unique to your KAHE Turf account.
                </Text>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <View style={{ gap: 0 }}>
                  <InfoRow label="Full Name" value={fullName || "Not set"} emphasis />
                  <Divider />
                  <InfoRow label="College Email" value={email || "Not set"} />
                  <Divider />
                  <InfoRow label="Roll Number" value={normaliseRollNumber(rollNumber) || "Not set"} />
                  <Divider />
                  <InfoRow label="Department" value={DEPARTMENTS.find((d) => d.id === departmentId)?.name ?? "Not set"} />
                  <Divider />
                  <InfoRow label="Programme" value={programme?.name ?? "Not set"} />
                  <Divider />
                  <InfoRow label="Admission Year" value={admissionYear || "Not set"} />
                  <Divider />
                  <InfoRow
                    label="Current Position"
                    value={
                      currentYear && currentSemester
                        ? `${yearLabel(Number(currentYear))} · ${semesterLabel(Number(currentSemester))}`
                        : "Not set"
                    }
                    emphasis
                  />
                  <Divider />
                  <InfoRow label="Graduation Year" value={graduationYear ? String(graduationYear) : "Not set"} />
                </View>

                {errors.confirmed ? (
                  <Text style={[typography.fine, { color: colors.primaryDeep }]}>{errors.confirmed}</Text>
                ) : null}

                <Checkbox
                  checked={confirmed}
                  onChange={(value) => {
                    setConfirmed(value);
                    clearError("confirmed");
                  }}
                  label="I confirm these details are accurate. My roll number, programme and academic year match my college record."
                />

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: spacing.sm,
                    backgroundColor: colors.background,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  }}
                >
                  <Ionicons name="mail-unread-outline" size={15} color={colors.primary} style={{ marginTop: 1 }} />
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted, flex: 1, lineHeight: 17 }]}>
                    We will send a verification link to {email || "your college email"}. Booking opens once
                    the email is verified.
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        </StepTransition>
      </AuthScreen>

      <SuccessOverlay
        visible={success}
        title="Account created"
        caption="Your KAHE Turf student profile is ready. Let's verify your college email."
      />
    </View>
  );
}

/** Forward/back slide for registration steps. */
function StepTransition({
  step,
  direction,
  children,
}: {
  step: number;
  direction: number;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced, step]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateX: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [18 * direction, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function PasswordRule({ met, label }: { met: boolean; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Ionicons
        name={met ? "checkmark-circle" : "ellipse-outline"}
        size={15}
        color={met ? colors.primaryAccent : colors.onSurfaceDisabled}
      />
      <Text style={[typography.fine, { color: met ? colors.onSurface : colors.onSurfaceMuted }]}>
        {label}
      </Text>
    </View>
  );
}
