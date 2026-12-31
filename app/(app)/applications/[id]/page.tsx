import ClientDetailPage from "./detail-client";

export const metadata = {
  title: "Application · OpenDoor",
};

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientDetailPage applicationId={id} />;
}
