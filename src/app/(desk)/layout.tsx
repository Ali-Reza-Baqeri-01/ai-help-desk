import { aiOptions } from "@/ai";
import { Menu } from "@/components/menu";
import { Shell } from "@/components/shell";
import { getDesk } from "./data";

// Every page shows live data, so nothing is prepared when the app is built.
export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  return <Shell menu={<Menu desk={await getDesk()} isRealAi={aiOptions().ai.isReal} />}>{children}</Shell>;
}
