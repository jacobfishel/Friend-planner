import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { previewAs } from "@/app/actions";
import { InstallButton } from "@/components/client";
import { CoverArt } from "@/components/cover";
import { Mate } from "@/components/mate";
import { SignIn } from "@/components/sign-in";
import { getMe, safePath } from "@/lib/auth";
import { emailSignIn, isPreview } from "@/lib/config";
import { myGroups } from "@/lib/data";
import { previewPeople } from "@/lib/preview-people";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { next, problem } = await searchParams;
  const target = safePath(next);
  if (await getMe()) {
    if (target !== "/") redirect(target);
    const groups = await myGroups();
    const last = (await cookies()).get("group")?.value;
    const group = groups.find((g) => g.id === last) ?? groups[0];
    redirect(group ? `/g/${group.id}` : "/welcome");
  }

  return (
    <main className="grid min-h-dvh content-start sm:content-stretch sm:grid-cols-[1.35fr_1fr]">
      <div className="relative flex min-h-[22rem] flex-col justify-end overflow-hidden bg-forest text-white sm:min-h-0">
        <CoverArt motif="calm" seed="home" width={1800} className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1f2a24]/80 via-[#1f2a24]/30 to-transparent" />
        <div className="rise relative px-6 pb-8 md:px-12 md:pb-14">
          <h1 className="text-5xl md:text-7xl">Trailmates</h1>
          <p className="mt-3 max-w-sm text-lg leading-snug text-white/90 md:text-xl">Find the weekend everyone is free, then pick a trail.</p>
        </div>
      </div>
      <div className="flex flex-col justify-center px-6 py-10 lg:px-12">
        {problem && <p role="alert" className="mb-4 text-alarm">Sign-in didn&apos;t finish. Try again.</p>}
        {isPreview ? (
          <>
            <h2>Look around as</h2>
            <p className="mt-2 mb-5 text-soft">These are made-up friends. Real sign-in with Google switches on at launch.</p>
            <ul className="border-b border-line">
              {previewPeople.map((p) => (
                <li key={p.id} className="rule">
                  <form action={previewAs}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="next" value={target} />
                    <button className="flex w-full items-center gap-4 px-1 py-3 text-left hover:bg-panel">
                      <Mate id={p.id} name={p.name} color={p.color} size={52} label={false} />
                      <span>
                        <span className="block font-display text-2xl leading-tight">{p.name}</span>
                        <span className="text-soft">{p.note}</span>
                      </span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <SignIn next={target} email={emailSignIn} />
        )}
        <div className="mt-8">
          <InstallButton />
        </div>
        <Link href="/privacy" className="textlink mt-4 inline-flex min-h-11 items-center self-start text-sm">Privacy</Link>
      </div>
    </main>
  );
}
