/**
 * Refresh coordination for pull-to-refresh.
 *
 * Framework-agnostic so the refetch rules can be unit-tested in Node:
 *  - a new pull is ignored while a refresh is already running (no overlapping
 *    requests fighting over the same screen state),
 *  - a failed refresh re-arms the guard, so one timeout never wedges the
 *    screen's ability to refresh again,
 *  - disposing the guard (screen unmounted) blocks further runs, and a run
 *    that finishes after disposal never reports success to the caller.
 */

export type RefreshGuard = {
  /** True while a refresh started by `run` is still in flight. */
  readonly active: boolean;
  /**
   * Runs `task` unless a refresh is already running or the guard was
   * disposed. Resolves `true` only when this call actually ran the task to
   * completion, `false` when it was ignored.
   */
  run(task: () => Promise<void>): Promise<boolean>;
  /** Marks the screen as gone: later `run` calls are ignored. */
  dispose(): void;
};

export function createRefreshGuard(): RefreshGuard {
  let active = false;
  let disposed = false;

  return {
    get active() {
      return active;
    },
    async run(task: () => Promise<void>) {
      if (disposed || active) return false;
      active = true;
      try {
        await task();
        return !disposed;
      } finally {
        active = false;
      }
    },
    dispose() {
      disposed = true;
    },
  };
}
