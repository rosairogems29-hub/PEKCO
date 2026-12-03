import { prisma } from "../lib/prisma";
import { notify } from "../lib/notify";

/** Next occurrence (this year or next) of a yearly date, at UTC midnight. */
function nextOccurrence(date: Date, now: Date) {
  const mk = (y: number) => new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate()));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const t = mk(now.getUTCFullYear());
  return t >= today ? t : mk(now.getUTCFullYear() + 1);
}

export async function runReminderCheck(now = new Date()) {
  const reminders = await prisma.reminder.findMany();
  for (const r of reminders) {
    const occ = nextOccurrence(r.date, now);
    const daysLeft = Math.round((occ.getTime() - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000);
    if (daysLeft <= r.remindDaysBefore && r.lastNotifiedYear !== occ.getUTCFullYear()) {
      const who = r.recipientName ? ` for ${r.recipientName}` : "";
      await notify(r.userId, "Gift reminder", `${r.title}${who} is ${daysLeft === 0 ? "today" : `in ${daysLeft} day(s)`}. Find a gift on PEKOOC!`);
      await prisma.reminder.update({ where: { id: r.id }, data: { lastNotifiedYear: occ.getUTCFullYear() } });
    }
  }
}

/** In-app notifications only. Email/SMS delivery is NOT configured - add a provider in lib/notify.ts. */
export function startReminderJob() {
  const run = () => runReminderCheck().catch((e) => console.error("Reminder job failed", e));
  setTimeout(run, 10_000);
  setInterval(run, 6 * 3600 * 1000);
}
