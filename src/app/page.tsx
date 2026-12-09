import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { previewAs } from "@/app/actions";
import { InstallButton } from "@/components/client";
import { CoverArt } from "@/components/cover";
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
      <div className="relative flex flex-col-reverse overflow-hidden sm:block bg-oxblood text-paper">
        <CoverArt motif="peaks" seed="trail" className="aspect-[3/2] w-full sm:absolute sm:inset-x-0 sm:bottom-0 sm:aspect-auto sm:h-[80%]" />
        <div className="relative px-6 pt-6 md:px-12 md:pt-12">
          <h1 className="md:!text-8xl">Trailmates</h1>
          <p className="mt-2 max-w-xs text-lg leading-snug md:mt-4 md:max-w-sm md:text-2xl">Find the weekend everyone is free, then pick a trail.</p>
        </div>
      </div>
      <div className="flex flex-col justify-center border-t-[14px] border-walnut px-6 py-10 sm:border-t-0 sm:border-l-[14px] lg:px-12">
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
                    <button className="w-full px-1 py-3 text-left hover:bg-panel">
                      <span className="block font-display text-2xl leading-tight">{p.name}</span>
                      <span className="text-soft">{p.note}</span>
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
      </div>
    </main>
  );
}
