import { cookies } from "next/headers";
import { Nav } from "@/components/nav";
import { requireMe } from "@/lib/auth";
import { myGroups } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireMe();
  return (
    <>
      <Nav groups={await myGroups()} remembered={(await cookies()).get("group")?.value} />
      <main className="mx-auto max-w-6xl px-4 pt-2 pb-28 md:px-8 md:pb-20">{children}</main>
    </>
  );
}
