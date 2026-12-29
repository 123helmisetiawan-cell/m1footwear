import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { runReleaseExpiredReservationsJob } from "@/lib/worker/jobs";

/**
 * Entrypoint standalone worker untuk deployment VPS (PM2 / systemd / Docker).
 * Jalankan dengan: pnpm worker
 */
async function startVpsWorker() {
  const env = getServerEnv();
  const intervalMs = env.WORKER_POLL_INTERVAL_MS;

  logger.info("M1 VPS Worker dimulai.", {
    mode: env.WORKER_MODE,
    intervalMs,
  });

  let shuttingDown = false;
  let running = false;

  const tick = async () => {
    if (running || shuttingDown) return;
    running = true;
    try {
      await runReleaseExpiredReservationsJob("VPS_WORKER");
    } catch (error) {
      logger.error("Worker tick gagal.", {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      running = false;
    }
  };

  await tick();
  const timer = setInterval(() => {
    void tick();
  }, intervalMs);

  const shutdown = (signal: string) => {
    logger.info("M1 VPS Worker berhenti secara graceful.", { signal });
    shuttingDown = true;
    clearInterval(timer);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

void startVpsWorker();
