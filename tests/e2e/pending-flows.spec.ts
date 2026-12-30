import { test } from "@playwright/test";

// These journeys depend on phases that have not been merged into main.
// Replace each placeholder with a real browser test after its phase lands.
test.describe("journeys waiting for unmerged phases", () => {
  test.skip("ingest → save → apply (requires P4 core product UX)", async () => {
    // Submit a public opportunity URL, wait for ingestion, save it, and create an application.
  });

  test.skip("copilot → citation → approve save (requires P5 Research Copilot)", async () => {
    // Ask a research question, follow a citation, and approve a proposed save.
  });

  test.skip("reminders and notifications (requires P6 notifications and Watch)", async () => {
    // Trigger deadline reminders and the 24-hour match drop, then check delivered notifications.
  });
});
