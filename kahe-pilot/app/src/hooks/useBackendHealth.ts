import { useCallback, useEffect, useState } from "react";
import { getApi } from "@/src/services/api";

/**
 * Monitors backend connectivity with periodic health checks.
 * Returns current health status and allows manual refresh.
 */
export function useBackendHealth(intervalMs: number = 30000) {
  const [healthy, setHealthy] = useState(true);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      const result = await getApi().checkHealth();
      setHealthy(result.healthy);
    } catch {
      setHealthy(false);
    } finally {
      setChecking(false);
    }
  }, [checking]);

  useEffect(() => {
    // Initial check
    void check();

    // Periodic checks
    const interval = setInterval(() => {
      void check();
    }, intervalMs);

    return () => clearInterval(interval);
  }, [check, intervalMs]);

  return { healthy, checking, refresh: check };
}
