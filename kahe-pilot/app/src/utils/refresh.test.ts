import { describe, expect, it } from "../test-helpers";
import { createRefreshGuard } from "./refresh";

function deferred() {
  let resolve = () => {};
  let reject = (error: unknown) => {};
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createRefreshGuard", () => {
  it("runs a refresh and reports it completed", async () => {
    const guard = createRefreshGuard();
    let ran = 0;
    const ok = await guard.run(async () => {
      ran++;
    });
    expect(ok).toBe(true);
    expect(ran).toBe(1);
    expect(guard.active).toBe(false);
  });

  it("ignores a new pull while a refresh is already running", async () => {
    const guard = createRefreshGuard();
    const first = deferred();
    let ran = 0;
    const task = async () => {
      ran++;
      await first.promise;
    };

    const firstRun = guard.run(task);
    expect(guard.active).toBe(true);
    const secondRun = guard.run(task);
    expect(await secondRun).toBe(false);
    expect(ran).toBe(1);

    first.resolve();
    expect(await firstRun).toBe(true);
    expect(guard.active).toBe(false);

    // Once the first refresh settles the guard re-arms.
    expect(await guard.run(task)).toBe(true);
    expect(ran).toBe(2);
  });

  it("re-arms after a failed refresh so one error never blocks retrying", async () => {
    const guard = createRefreshGuard();
    let attempts = 0;
    const failing = async () => {
      attempts++;
      throw new Error("server unreachable");
    };

    let caught = "";
    try {
      await guard.run(failing);
    } catch (error) {
      caught = error instanceof Error ? error.message : String(error);
    }
    expect(caught).toBe("server unreachable");
    expect(guard.active).toBe(false);

    let recovered = false;
    expect(
      await guard.run(async () => {
        recovered = true;
      })
    ).toBe(true);
    expect(attempts).toBe(1);
    expect(recovered).toBe(true);
  });

  it("stops accepting refreshes once the screen disposes the guard", async () => {
    const guard = createRefreshGuard();
    let ran = 0;
    const task = async () => {
      ran++;
    };

    guard.dispose();
    expect(await guard.run(task)).toBe(false);
    expect(ran).toBe(0);
  });

  it("lets an in-flight refresh finish but reports nothing after disposal", async () => {
    const guard = createRefreshGuard();
    const inFlight = deferred();
    let finished = false;

    const run = guard.run(async () => {
      await inFlight.promise;
      finished = true;
    });

    // The user leaves the screen while the request is still running.
    guard.dispose();
    inFlight.resolve();

    expect(await run).toBe(false);
    expect(finished).toBe(true);
    expect(await guard.run(async () => undefined)).toBe(false);
  });
});
