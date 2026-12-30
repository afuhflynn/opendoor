import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { ingestOpportunity } from "@/inngest/functions/ingest-opportunity";
import { onboardingFollowup } from "@/inngest/functions/onboarding-followup";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [onboardingFollowup, ingestOpportunity],
});
