import { getWalletDataAction } from "@/app/actions/wallet";
import { WalletPageClient } from "@/components/wallet/WalletPageClient";

export const metadata = {
  title: "المحفظة - منصة مستر مسعود شوقي",
  description: "إدارة رصيدك ومدفوعاتك",
};

export default async function WalletPage() {
  const initialData = await getWalletDataAction();

  return <WalletPageClient initialData={initialData} />;
}
