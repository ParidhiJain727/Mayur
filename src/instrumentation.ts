/**
 * Next.js instrumentation hook — runs once when the server boots.
 * Starts the automatic backup scheduler (see src/server/autoBackup.ts).
 */
export async function register() {
  // Only in the Node.js server runtime (not edge, not the browser bundle).
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // The shop runs on India time: "today" (dashboard, staff day limit) must
    // roll over at local midnight even if the host machine is set elsewhere.
    process.env.TZ ||= "Asia/Kolkata";
    const { startBackupScheduler } = await import("@/server/autoBackup");
    startBackupScheduler();
  }
}
