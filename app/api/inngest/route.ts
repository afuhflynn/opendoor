import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import {
  discoverOpportunities,
  ingestOpportunity,
  matchUsers,
  onboardingFollowup,
  watchRefresh,
} from "@/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    onboardingFollowup,
    ingestOpportunity,
    matchUsers,
    discoverOpportunities,
    watchRefresh,
  ],
});
