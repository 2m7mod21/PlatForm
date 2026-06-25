import { getProfileDataAction } from "@/app/actions/profile-data";
import { ProfilePageClient } from "@/components/profile/ProfilePageClient";

export const metadata = {
  title: "الملف الشخصي - منصة مستر مسعود شوقي",
  description: "بياناتك ونشاطك على المنصة",
};

export default async function ProfilePage() {
  const initialData = await getProfileDataAction();

  return <ProfilePageClient initialData={initialData} />;
}
