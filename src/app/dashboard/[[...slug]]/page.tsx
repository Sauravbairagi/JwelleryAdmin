import { redirect } from "next/navigation";

export default async function DashboardRedirectPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  if (!slug || slug.length === 0) {
    redirect("/");
  }
  redirect(`/${slug.join("/")}`);
}
