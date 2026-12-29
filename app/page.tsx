import { Dashboard } from "../components/Dashboard.tsx";
import { loadCampaign, usesSupabase } from "../lib/campaign.ts";

// Read the data on every visit, so new snapshots show up without a new deploy.
export const dynamic = "force-dynamic";

export default async function Page() {
  return (
    <Dashboard
      initial={await loadCampaign()}
      isSample={!usesSupabase()}
      aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY && process.env.REPORT_ACCESS_CODE)}
    />
  );
}
