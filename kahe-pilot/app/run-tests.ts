/**
 * Test runner for business rules.
 * Run: npx tsc --noEmit && node dist/run-tests.js
 */
import { runTests } from "./src/test-helpers";
import "./src/rules.test"; // registers all describe/it tests
import "./src/services/httpApi.test"; // HTTP transport, token lifecycle and booking retries
import "./src/auth/routeGuard.test"; // route protection decision matrix (Task 8)
import "./src/validation/fields.test"; // inline input rules mirrored by the server (Task 9)

// Mock the AsyncStorage native module so MockApi session tests can run in Node.
const asyncStorage = require("@react-native-async-storage/async-storage").default as {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  clear: () => Promise<void>;
};
const localStore = new Map<string, string>();
asyncStorage.getItem = async (key) => localStore.get(key) ?? null;
asyncStorage.setItem = async (key, value) => { localStore.set(key, value); };
asyncStorage.removeItem = async (key) => { localStore.delete(key); };
asyncStorage.clear = async () => { localStore.clear(); };

require("./src/mockApi.test"); // registers local auth/session tests after storage is mocked
require("./src/academic/standing.test"); // academic calendar, roll numbers, registration validation
require("./src/services/registration.test"); // registration + admin verification against MockApi
require("./src/services/booking.test"); // Kolkata date helpers, booking serialisation, storage resilience
require("./src/utils/refresh.test"); // pull-to-refresh guard: overlap, failure recovery, disposal

void runTests();
