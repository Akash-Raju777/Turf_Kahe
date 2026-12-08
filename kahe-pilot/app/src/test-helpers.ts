/**
 * Minimal test helpers (no Jest dependency).
 * describe/it/expect collect results; runTests() executes and reports.
 */

type TestFn = () => void | Promise<void>;
interface TestCase { name: string; fn: TestFn; suite: string; passed: boolean; error?: string }

const results: TestCase[] = [];
let currentSuite = "";

export function describe(name: string, fn: () => void) {
  currentSuite = name;
  fn();
}

export function it(name: string, fn: TestFn) {
  results.push({ name, fn, suite: currentSuite, passed: false });
}

export function expect(actual: unknown) {
  return {
    toBe(expected: unknown) {
      const ok = Object.is(actual, expected);
      if (!ok) throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
      return { not: { toBe: (e2: unknown) => { if (!Object.is(actual, e2)) throw new Error(`Expected not ${JSON.stringify(e2)} but got ${JSON.stringify(actual)}`); } } };
    },
    toEqual(expected: unknown) {
      const ok = JSON.stringify(actual) === JSON.stringify(expected);
      if (!ok) throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    },
    toBeUndefined() {
      if (actual !== undefined) throw new Error(`Expected undefined but got ${JSON.stringify(actual)}`);
    },
    toBeTruthy() {
      if (!actual) throw new Error(`Expected truthy but got ${JSON.stringify(actual)}`);
    },
    toBeFalsy() {
      if (actual) throw new Error(`Expected falsy but got ${JSON.stringify(actual)}`);
    },
    toContain(substring: string) {
      if (typeof actual !== "string" || !actual.includes(substring)) {
        throw new Error(`Expected "${actual}" to contain "${substring}"`);
      }
    },
  };
}

let pass = 0;
let fail = 0;

export async function runTests(): Promise<void> {
  for (const t of results) {
    try {
      await t.fn();
      t.passed = true;
      pass++;
    } catch (error) {
      t.passed = false;
      t.error = error instanceof Error ? error.message : String(error);
      fail++;
    }
  }
  console.log(`\n=== Test Results: ${pass} passed, ${fail} failed, ${results.length} total ===`);
  for (const t of results) {
    if (!t.passed) {
      console.log(`  FAIL ${t.suite} > ${t.name}: ${t.error}`);
    }
  }
  if (fail > 0) process.exit(1);
}