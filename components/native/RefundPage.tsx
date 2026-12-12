import type { Route } from "@/lib/content";
import LegalDocPage from "./LegalDocPage";

export default function RefundPage({ route, content }: { route: Route; content: unknown }) {
  return <LegalDocPage route={route} content={content} />;
}
