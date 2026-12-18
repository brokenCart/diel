import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getEnabledOAuthProviders } from "@/lib/auth";
import { getServerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session?.user) {
    redirect("/");
  }

  return <AuthForm mode="register" oauthProviders={getEnabledOAuthProviders()} />;
}
