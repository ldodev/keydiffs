import { Studio } from "@/components/studio";
import { getStats } from "@/lib/stats";

export default async function Home() {
  return <Studio stats={await getStats()} />;
}
