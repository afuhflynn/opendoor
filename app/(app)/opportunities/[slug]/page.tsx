import ClientDetailPage from "./detail-client";

export const metadata = {
  title: "Opportunity · OpenDoor",
};

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ClientDetailPage slug={slug} />;
}
