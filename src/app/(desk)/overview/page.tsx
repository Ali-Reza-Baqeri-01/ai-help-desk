import { Overview } from "@/components/overview";
import { db } from "@/db";
import { getAgreement, getOverview } from "@/lib/desk";
import { getDesk } from "../data";

export default async function OverviewPage() {
  const [desk, agreement] = await Promise.all([getDesk(), getAgreement(db)]);
  return <Overview data={getOverview(desk)} agreement={agreement} />;
}
