import type { Metadata } from "next";
import Link from "next/link";
import { KrillionGame } from "@/components/krillion/game";
import { FishArt } from "@/components/krillion/fish-art";
import { Mate } from "@/components/mate";
import { requireMe } from "@/lib/auth";
import { getGroup, getKrillionBoard } from "@/lib/data";
import { FISH, RARITY_COLOR, fishById, formatKg, oneIn, percent } from "@/lib/krillion";
import { answerCount, questionCount } from "@/lib/krillion-bank";

export const metadata: Metadata = { title: "Jeopbllardy" };

export default async function Krillion({ params }: PageProps<"/g/[id]/krillion">) {
  const { id } = await params;
  const [me, group] = await Promise.all([requireMe(), getGroup(id)]);
  const board = await getKrillionBoard(group);
  const ranked = board && [...board].sort((a, b) => b.coins - a.coins || (a.rarest?.odds ?? 101) - (b.rarest?.odds ?? 101));
  const caught = new Set(board?.flatMap((a) => (a.rarest ? [a.rarest.fish] : [])));

  return (
    <div className="rise">
      <div className="mt-1 mb-2 sm:mt-2 sm:mb-4">
        <h1>Jeopbllardy <span lang="ja" className="ml-1 text-lg font-medium text-soft">釣り</span></h1>
        <p className="hidden text-soft sm:block">Give a rare answer, cast deep, and reel in something legendary.</p>
      </div>

      <KrillionGame me={{ id: me.id, name: me.display_name, color: me.color }} canSave={board !== null} bankHref={`/g/${id}/krillion/questions`} />
      <p className="mt-2 text-sm text-soft">
        {questionCount.toLocaleString("en-US")} questions and {answerCount.toLocaleString("en-US")} answers, each with how rare it is.{" "}
        <Link href={`/g/${id}/krillion/questions`} className="textlink">Browse the question bank</Link>
      </p>

      <section className="mt-8">
        <h2 className="eyebrow mb-3">Leaderboard</h2>
        {ranked ? (
          <ol className="card divide-y divide-line">
            {ranked.map((a, i) => {
              const person = group.members.find((m) => m.id === a.id)!;
              const fish = a.rarest && fishById(a.rarest.fish);
              return (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-5 text-center font-display text-lg text-soft">{i + 1}</span>
                  <Mate id={person.id} name={person.name} color={person.color} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{person.name}{person.id === me.id && <span className="font-normal text-soft"> (you)</span>}</span>
                    <span className="block text-sm text-soft">
                      {fish ? (
                        <>Rarest: <b style={{ color: RARITY_COLOR[fish.rarity] }}>{fish.name}</b>{a.rarest?.kg ? `, ${formatKg(a.rarest.kg)}` : ""}, {percent(fish.odds)}</>
                      ) : "No catches yet"}
                    </span>
                  </span>
                  {fish && <FishArt fish={fish} width={56} still />}
                  <span className="flex items-center gap-1.5 font-display text-xl font-bold tabular-nums">
                    {a.coins.toLocaleString("en-US")}<span className="kr-coin" aria-label="coins" />
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="card px-4 py-3 text-soft">
            You can play now, but coins and catches start saving once the database gets the Jeopbllardy update.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="eyebrow mb-1">Fish guide</h2>
        <p className="mb-3 text-sm text-soft">Chances are for a common answer. Rarer answers cast deeper, where rare fish are likelier.</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {FISH.map((f) => (
            <li key={f.id} className={`card grid justify-items-center overflow-hidden px-2 pt-3 pb-2 text-center kr-guide-${f.rarity}`}>
              <FishArt fish={f} width={96} still />
              <span className="mt-1 font-semibold leading-tight">{f.name}</span>
              <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: RARITY_COLOR[f.rarity] }}>{f.rarity}</span>
              <span className="text-xs text-soft">{percent(f.odds)} · {oneIn(f.odds)} · {f.coins.toLocaleString("en-US")} coins</span>
              <span className="text-xs text-soft">{formatKg(f.kg[0])} to {formatKg(f.kg[1])}</span>
              {caught.has(f.id) && <span className="mt-0.5 text-[0.65rem] text-forest">Someone’s best catch</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
