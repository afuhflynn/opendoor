import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Hourly deadline-reminder sweep (lead windows: 14/7/3/1 days).
crons.hourly(
  "deadline-reminders",
  { minuteUTC: 23 },
  internal.notifications.generateDeadlineReminders,
);

// Every 20 minutes, deliver match-drop notifications whose 24h timer is due.
crons.interval(
  "match-drop-delivery",
  { minutes: 20 },
  internal.notifications.generateMatchDrops,
);

export default crons;
