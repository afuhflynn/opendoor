import { ApplicationList } from "@/components/applications/application-list";

export const metadata = { title: "Applications" };

export default function ApplicationsPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 md:px-8 lg:pt-8">
      <ApplicationList />
    </div>
  );
}
