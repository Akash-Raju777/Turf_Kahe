import type {
  Api,
  CurrentUserResult,
  EmailVerificationCheck,
  LoginResult,
  RegistrationResult,
  StudentRegistrationInput,
} from "./api";
import type {
  AuditLog,
  BlockedSlot,
  Booking,
  GuestSession,
  Notification,
  Session,
  SettingsEntry,
  SlotTemplate,
  Turf,
  User,
} from "../types";

type CredentialStore = {
  read(): Promise<string | null>;
  write(token: string): Promise<void>;
  clear(): Promise<void>;
};

type DeviceStore = {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
};

type HttpApiOptions = {
  baseUrl: string;
  credentials: CredentialStore;
  device: DeviceStore;
  createId: () => string;
  confirmBlock?: (bookings: Booking[]) => Promise<boolean>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  /** Short label stored with the session, e.g. "Android app". */
  deviceLabel?: string;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: object;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  /** An explicit null makes the request anonymous. */
  token?: string | null;
};

type BookingAttempt = {
  key: string;
  inFlight: number;
  definitive: boolean;
};

const GUEST_KEY = "http_guest";

export class HttpApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly affectedBookingIds?: string[],
    readonly fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = "HttpApiError";
  }

  get isConnectionError(): boolean {
    return this.code === "OFFLINE" || this.code === "TIMEOUT";
  }
}

function responseError(status: number, body: unknown): HttpApiError {
  const data = body && typeof body === "object"
    ? body as { code?: unknown; message?: unknown; affectedBookingIds?: unknown; fieldErrors?: unknown }
    : {};
  const affected = Array.isArray(data.affectedBookingIds)
    ? data.affectedBookingIds.filter((id): id is string => typeof id === "string")
    : undefined;
  const defaultMessage = status === 401
    ? "Please sign in again."
    : "The booking server could not complete the request. Please try again.";
  const fieldErrors = data.fieldErrors && typeof data.fieldErrors === "object" && !Array.isArray(data.fieldErrors)
    ? Object.fromEntries(Object.entries(data.fieldErrors)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string")
        .slice(0, 32))
    : {};
  return new HttpApiError(
    typeof data.code === "string" ? data.code : `HTTP_${status}`,
    typeof data.code === "string" && typeof data.message === "string" && data.message
      ? data.message
      : defaultMessage,
    status,
    affected,
    fieldErrors
  );
}

function pathId(id: string): string {
  // Encoded dot-only segments are still normalized by URL implementations.
  if (!id || id === "." || id === "..") {
    throw new HttpApiError("INVALID_INPUT", "A valid record ID is required.");
  }
  return encodeURIComponent(id);
}

export class HttpApi implements Api {
  private readonly apiUrl: string | null;
  private readonly transport: typeof globalThis.fetch;
  private readonly sessionListeners = new Set<() => void>();
  private readonly connectionListeners = new Set<(unreachable: boolean) => void>();
  private readonly bookingAttempts = new Map<string, BookingAttempt>();
  private credentialWork: Promise<unknown> = Promise.resolve();
  private token: string | null | undefined;
  private unreachable = false;

  constructor(private readonly options: HttpApiOptions) {
    this.apiUrl = this.parseApiUrl(options.baseUrl);
    this.transport = options.fetch ?? globalThis.fetch;
  }

  private parseApiUrl(value: string): string | null {
    try {
      const url = new URL(value.trim());
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
      const base = url.toString().replace(/\/+$/, "");
      return base.endsWith("/api") ? base : `${base}/api`;
    } catch {
      return null;
    }
  }

  subscribeToSessionExpiration(listener: () => void): () => void {
    this.sessionListeners.add(listener);
    return () => { this.sessionListeners.delete(listener); };
  }

  subscribeToConnection(listener: (unreachable: boolean) => void): () => void {
    this.connectionListeners.add(listener);
    listener(this.unreachable);
    return () => { this.connectionListeners.delete(listener); };
  }

  private setUnreachable(unreachable: boolean): void {
    if (this.unreachable === unreachable) return;
    this.unreachable = unreachable;
    for (const listener of this.connectionListeners) listener(unreachable);
  }

  private queueCredentials<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.credentialWork.then(operation);
    this.credentialWork = next.catch(() => undefined);
    return next;
  }

  private async readToken(): Promise<string | null> {
    return this.queueCredentials(async () => {
      if (this.token === undefined) this.token = await this.options.credentials.read();
      return this.token;
    });
  }

  private async expireToken(token: string): Promise<void> {
    await this.queueCredentials(async () => {
      // A late 401 for an old token must leave a newer sign-in alone.
      if (this.token !== token) return;
      this.token = null;
      this.bookingAttempts.clear();
      try {
        await this.options.credentials.clear();
      } finally {
        for (const listener of this.sessionListeners) listener();
      }
    });
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    if (!this.apiUrl) {
      throw new HttpApiError("INVALID_API_URL", "Configure EXPO_PUBLIC_API_BASE_URL with the booking server's HTTP or HTTPS URL.");
    }
    const token = options.token === undefined ? await this.readToken() : options.token;
    const url = new URL(`${this.apiUrl}${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 10_000);
    const headers = {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };
    let response: Response;
    let raw = "";
    try {
      response = await this.transport(url.toString(), {
        method: options.method ?? "GET",
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      });
      this.setUnreachable(false);
      if (response.status !== 204 && (response.status !== 401 || !token)) raw = await response.text();
    } catch {
      this.setUnreachable(true);
      if (controller.signal.aborted) {
        throw new HttpApiError("TIMEOUT", "The booking server took too long to respond. Please try again.");
      }
      throw new HttpApiError("OFFLINE", "Can't reach the booking server. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 401 && token) {
      await this.expireToken(token);
      throw new HttpApiError("SESSION_EXPIRED", "Your session has ended. Please sign in again.", 401);
    }
    if (response.status === 204) return undefined as T;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      if (!response.ok) throw responseError(response.status, null);
      throw new HttpApiError("INVALID_RESPONSE", "The booking server returned an unreadable response. Please try again.");
    }
    if (!response.ok) throw responseError(response.status, data);
    return data as T;
  }

  private async authenticate<T extends LoginResult>(path: string, body?: object): Promise<T> {
    const result = await this.request<T>(path, {
      method: "POST", body, token: null,
      headers: { "X-Device-Label": this.options.deviceLabel ?? "App" },
    });
    if (typeof result?.token !== "string" || !result.token || !result.user) {
      throw new HttpApiError("INVALID_RESPONSE", "The booking server returned an invalid sign-in response.");
    }
    await this.queueCredentials(async () => {
      await this.options.device.remove(GUEST_KEY);
      await this.options.credentials.write(result.token);
      this.token = result.token;
      this.bookingAttempts.clear();
    });
    return result;
  }

  async checkHealth(): Promise<{ healthy: boolean; message?: string }> {
    try {
      await this.request("/health", { method: "GET", token: null });
      return { healthy: true };
    } catch (error) {
      if (error instanceof HttpApiError) {
        return { healthy: false, message: error.message };
      }
      return { healthy: false, message: "Server unavailable" };
    }
  }

  loginWithGoogle(): Promise<LoginResult> {
    return this.authenticate("/auth/google");
  }

  loginWithEmail(email: string, password: string): Promise<LoginResult> {
    return this.authenticate("/auth/login", { email, password });
  }

  registerStudent(input: StudentRegistrationInput): Promise<RegistrationResult> {
    return this.authenticate("/auth/register", input);
  }

  loginWithTestAdmin(email: string, password: string): Promise<LoginResult> {
    return this.authenticate("/auth/test-admin", { email, password });
  }

  resendVerificationEmail(): Promise<void> {
    return this.request("/auth/verification/resend", { method: "POST" });
  }

  checkEmailVerification(): Promise<EmailVerificationCheck> {
    return this.request("/auth/verification/check", { method: "POST" });
  }

  refreshStudentProfile(): Promise<User> {
    return this.request("/auth/profile");
  }

  updateStudentProfile(patch: { name?: string }): Promise<User> {
    return this.request("/auth/profile", { method: "PATCH", body: patch });
  }

  async createGuestSession(): Promise<GuestSession> {
    const guest = await this.request<GuestSession>("/auth/guest", { method: "POST", token: null });
    await this.logout();
    await this.options.device.set(GUEST_KEY, guest);
    return guest;
  }

  async getSession(): Promise<Session | null> {
    const token = await this.readToken();
    if (!token) return this.options.device.get<GuestSession>(GUEST_KEY);
    let session: Session | null;
    try {
      session = await this.request<Session | null>("/auth/session", { token });
    } catch (error) {
      if (!(error instanceof HttpApiError) || error.status !== 401) throw error;
      session = null;
    }
    if (session === null) await this.expireToken(token);
    const currentToken = await this.readToken();
    if (currentToken !== token) return currentToken ? this.getSession() : null;
    return session;
  }

  async logout(): Promise<void> {
    // Read the token, tell the server first, then delete the local copy. If the
    // server cannot be reached, the device is still signed out locally.
    const token = await this.queueCredentials(async () =>
      this.token === undefined ? await this.options.credentials.read() : this.token);
    try {
      if (token) await this.request<void>("/auth/logout", { method: "POST", token }).catch(() => undefined);
    } finally {
      await this.queueCredentials(async () => {
        const current = this.token === undefined ? await this.options.credentials.read() : this.token;
        // A late sign-in must not be cleared by an older logout.
        if (current !== token) return;
        await this.options.device.remove(GUEST_KEY);
        await this.options.credentials.clear();
        this.token = null;
        this.bookingAttempts.clear();
      });
    }
  }

  currentUser(): Promise<CurrentUserResult> {
    return this.request("/auth/current-user");
  }

  getTurfs(): Promise<Turf[]> {
    return this.request("/turfs");
  }

  getTurf(id: string): Promise<Turf | null> {
    return this.request(`/turfs/${pathId(id)}`);
  }

  getBookingSettings(): Promise<Record<string, SettingsEntry["value"]>> {
    return this.request("/booking-settings");
  }

  getSlotsForTurf(turfId: string): Promise<SlotTemplate[]> {
    return this.request(`/turfs/${pathId(turfId)}/slots`);
  }

  getSlotsForTurfWeekday(turfId: string, weekday: number): Promise<SlotTemplate[]> {
    return this.request(`/turfs/${pathId(turfId)}/slots`, { query: { weekday } });
  }

  getBookedSlotIds(turfId: string, date: string): Promise<string[]> {
    return this.request(`/turfs/${pathId(turfId)}/booked-slot-ids`, { query: { date } });
  }

  getMyBookings(): Promise<Booking[]> {
    return this.request("/bookings");
  }

  getBooking(id: string): Promise<Booking | null> {
    return this.request(`/bookings/${pathId(id)}`);
  }

  createBooking({ turfId, sport, date, slotId }: Parameters<Api["createBooking"]>[0]): Promise<{ booking: Booking }> {
    // Booking Review calls this method only after the student checks the agreement.
    return this.submitBooking("/bookings", { turfId, sport, date, slotId }, { "X-Turf-Rules-Agreed": "true" });
  }

  adminCreateBooking({
    turfId, sport, studentId, date, slotId, reason,
  }: Parameters<Api["adminCreateBooking"]>[0]): Promise<Booking> {
    return this.submitBooking("/admin/bookings", { turfId, sport, studentId, date, slotId, reason });
  }

  private async submitBooking<T>(path: string, body: object, headers?: Record<string, string>): Promise<T> {
    const token = await this.readToken();
    const fingerprint = path + JSON.stringify(body);
    let attempt = this.bookingAttempts.get(fingerprint);
    if (!attempt) {
      attempt = { key: this.options.createId(), inFlight: 0, definitive: false };
      this.bookingAttempts.set(fingerprint, attempt);
    }
    attempt.inFlight++;
    try {
      const result = await this.request<T>(path, {
        method: "POST", body, token, headers: { ...headers, "Idempotency-Key": attempt.key },
      });
      attempt.definitive = true;
      return result;
    } catch (error) {
      if (error instanceof HttpApiError && error.status && error.status < 500
          && error.status !== 408 && error.status !== 429) {
        attempt.definitive = true;
      }
      throw error;
    } finally {
      attempt.inFlight--;
      if (attempt.definitive && attempt.inFlight === 0 && this.bookingAttempts.get(fingerprint) === attempt) {
        this.bookingAttempts.delete(fingerprint);
      }
    }
  }

  cancelBooking(bookingId: string): Promise<Booking> {
    return this.request(`/bookings/${pathId(bookingId)}/cancel`, { method: "POST" });
  }

  createTurf(turf: Omit<Turf, "id" | "createdAt" | "updatedAt">): Promise<Turf> {
    return this.request("/admin/turfs", { method: "POST", body: turf });
  }

  updateTurf(id: string, patch: Partial<Turf>): Promise<Turf> {
    return this.request(`/admin/turfs/${pathId(id)}`, { method: "PATCH", body: patch });
  }

  deleteTurf(id: string): Promise<void> {
    return this.request(`/admin/turfs/${pathId(id)}`, { method: "DELETE" });
  }

  setTurfEnabled(id: string, enabled: boolean): Promise<Turf> {
    return this.request(`/admin/turfs/${pathId(id)}/enabled`, { method: "PUT", body: { enabled } });
  }

  createSlot(slot: Omit<SlotTemplate, "id">): Promise<SlotTemplate> {
    return this.request("/admin/slots", { method: "POST", body: slot });
  }

  updateSlot(id: string, patch: Partial<SlotTemplate>): Promise<SlotTemplate> {
    return this.request(`/admin/slots/${pathId(id)}`, { method: "PATCH", body: patch });
  }

  deleteSlot(id: string): Promise<void> {
    return this.request(`/admin/slots/${pathId(id)}`, { method: "DELETE" });
  }

  getAllBookings(filters?: Parameters<Api["getAllBookings"]>[0]): Promise<Booking[]> {
    return this.request("/admin/bookings", { query: filters });
  }

  adminCancelBooking(bookingId: string, reason: string): Promise<Booking> {
    return this.request(`/admin/bookings/${pathId(bookingId)}/cancel`, { method: "POST", body: { reason } });
  }

  adminMoveBooking(
    bookingId: string, newTurfId: string, newDate: string, newSlotId: string, reason: string, newSport?: string
  ): Promise<Booking> {
    return this.request(`/admin/bookings/${pathId(bookingId)}/move`, {
      method: "POST", body: { newTurfId, newDate, newSlotId, reason, newSport },
    });
  }

  getBlockedSlots(): Promise<BlockedSlot[]> {
    // Students and guests use this read too.
    return this.request("/blocks");
  }

  async createBlockedSlot(input: Parameters<Api["createBlockedSlot"]>[0]): Promise<BlockedSlot> {
    const token = await this.readToken();
    try {
      return await this.request("/admin/blocks", { method: "POST", body: input, token });
    } catch (error) {
      if (!(error instanceof HttpApiError) || error.code !== "BLOCK_CONFIRMATION_REQUIRED"
          || !error.affectedBookingIds?.length || !this.options.confirmBlock) throw error;
      const affected = new Set(error.affectedBookingIds);
      const bookings = await this.request<Booking[]>("/admin/bookings", {
        token, query: { turfId: input.turfId, date: input.date, status: "confirmed" },
      });
      const reviewed = bookings.filter(({ id }) => affected.has(id));
      if (reviewed.length !== affected.size) {
        throw new HttpApiError("BLOCK_CHANGED", "The affected bookings changed. Refresh availability and try again.");
      }
      if (!await this.options.confirmBlock(reviewed)) {
        throw new HttpApiError("BLOCK_CANCELLED", "Block cancelled. No bookings changed.");
      }
      if (await this.readToken() !== token) {
        throw new HttpApiError("SESSION_CHANGED", "Your session changed. Please try again.");
      }
      return this.request("/admin/blocks", {
        method: "POST", body: { ...input, confirmedBookingIds: reviewed.map(({ id }) => id) }, token,
      });
    }
  }

  deleteBlockedSlot(id: string): Promise<void> {
    return this.request(`/admin/blocks/${pathId(id)}`, { method: "DELETE" });
  }

  getSettings(): Promise<SettingsEntry[]> {
    return this.request("/admin/settings");
  }

  updateSetting(key: string, value: SettingsEntry["value"]): Promise<SettingsEntry> {
    return this.request(`/admin/settings/${pathId(key)}`, { method: "PUT", body: { value } });
  }

  getStudents(filters?: Parameters<Api["getStudents"]>[0]): Promise<User[]> {
    return this.request("/admin/students", { query: filters });
  }

  blockStudent(studentId: string, reason: string, until?: string): Promise<User> {
    return this.request(`/admin/students/${pathId(studentId)}/block`, { method: "POST", body: { reason, until } });
  }

  unblockStudent(studentId: string): Promise<User> {
    return this.request(`/admin/students/${pathId(studentId)}/unblock`, { method: "POST" });
  }

  getStudentHistory(studentId: string): Promise<{ bookings: Booking[] }> {
    return this.request(`/admin/students/${pathId(studentId)}/history`);
  }

  adminVerifyStudent(studentId: string, note: string): Promise<User> {
    return this.request(`/admin/students/${pathId(studentId)}/verify`, { method: "POST", body: { note } });
  }

  adminSetAcademicRecord(studentId: string, year: number, semester: number, reason: string): Promise<User> {
    return this.request(`/admin/students/${pathId(studentId)}/academic-record`, {
      method: "PUT", body: { year, semester, reason },
    });
  }

  adminFlagStudent(studentId: string, reason: string): Promise<User> {
    return this.request(`/admin/students/${pathId(studentId)}/flag`, { method: "POST", body: { reason } });
  }

  getAuditLog(limit?: number): Promise<AuditLog[]> {
    return this.request("/admin/audit-log", { query: { limit } });
  }

  getNotifications(): Promise<Notification[]> {
    return this.request("/notifications");
  }

  markNotificationRead(id: string): Promise<void> {
    return this.request(`/notifications/${pathId(id)}/read`, { method: "POST" });
  }
}
