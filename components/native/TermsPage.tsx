import type { Route } from "@/lib/content";
import LegalDocPage from "./LegalDocPage";

export default function TermsPage({ route, content }: { route: Route; content: unknown }) {
  return <LegalDocPage route={route} content={content} />;
}
