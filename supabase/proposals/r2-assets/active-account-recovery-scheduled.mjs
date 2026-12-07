// Closed candidate for a future Cloudflare scheduled recovery entrypoint.
// No Cron Trigger, route, network call or flag is enabled by this module.
export const RECOVERY_CRON = '*/15 * * * *';
const MAX_DELAY_MS = 5 * 60 * 1000;
const reply = (code, processed = 0, retry = false) => ({code, processed, retry});

// One bounded batch per tick. A pending/full batch is retried on the next tick,
// never in an unbounded loop. Database claims and provider budgets remain authoritative.
export async function runScheduledActiveRecovery(event, env, recover, now = Date.now()) {
  if (env?.R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED !== 'true' ||
      env.R2_ACTIVE_RECOVERY_ENABLED !== 'true' ||
      env.R2_UNCERTAIN_FENCE_ENABLED !== 'true') return reply('schedule_not_released');
  const scheduled = event?.scheduledTime;
  if (event?.cron !== RECOVERY_CRON || !Number.isSafeInteger(scheduled) ||
      !Number.isSafeInteger(now) || scheduled < 0 || scheduled % (15 * 60 * 1000) !== 0 ||
      scheduled > now || now - scheduled > MAX_DELAY_MS) return reply('invalid_schedule');
  if (typeof recover !== 'function') return reply('recovery_pending', 0, true);
  try {
    const result = await recover();
    if (!result || !Number.isInteger(result.processed) || result.processed < 0 || result.processed > 8) {
      return reply('recovery_pending', 0, true);
    }
    if (result.complete === true && result.code === 'batch_recovered' && result.processed < 8) {
      return reply('batch_recovered', result.processed);
    }
    if (result.complete === false && result.code === 'more_batches_possible' && result.processed === 8) {
      return reply('more_batches_possible', 8, true);
    }
    return reply('recovery_pending', result.processed, true);
  } catch {
    // Never return exception contents or identity/asset information.
    return reply('recovery_pending', 0, true);
  }
}
