import RootDocument, { metadata } from "@/components/layouts/RootDocument";
import { CatalogAnalytics } from "@/components/analytics/CatalogAnalytics";

export { metadata };

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument>
      <div data-clarity-mask="true">{children}</div>
      <CatalogAnalytics />
    </RootDocument>
  );
}
