import type { Metadata } from "next";
import Link from "next/link";
import { longDate } from "@/lib/format";
import { current, REPO, versions } from "@/lib/versions";

export const metadata: Metadata = { title: "Versions" };

export default function Versions() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/" className="textlink">Back to Trailmates</Link>
      <h1 className="mt-6">Versions</h1>
      <p className="mt-2 text-soft">You&apos;re looking at version {current.number}. Each one links to its code as it was then.</p>
      <ol className="mt-8 border-b border-line">
        {versions.map((v) => (
          <li key={v.number} className="rule py-5">
            <h2 className="text-2xl">
              Version {v.number}: {v.title}
              {v === current && <span className="ml-3 align-middle text-base font-normal text-soft">(this one)</span>}
            </h2>
            <p className="text-soft">{longDate(v.date)}, {v.date.slice(0, 4)}</p>
            <ul className="mt-2 list-disc pl-5">
              {v.changes.map((c) => <li key={c}>{c}</li>)}
            </ul>
            {v.commit && (
              <a href={`${REPO}/tree/${v.commit}`} className="textlink mt-2 inline-flex min-h-11 items-center">
                See the code for version {v.number}
              </a>
            )}
          </li>
        ))}
      </ol>
    </main>
  );
}
