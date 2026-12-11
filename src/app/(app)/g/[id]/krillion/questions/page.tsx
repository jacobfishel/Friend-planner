import type { Metadata } from "next";
import Link from "next/link";
import { requireMe } from "@/lib/auth";
import { ANSWER_TIERS, TIER_CUTS, sharePercent } from "@/lib/krillion";
import { answerCount, getQuestion, questionCount, searchQuestions } from "@/lib/krillion-bank";

export const metadata: Metadata = { title: "Jeopbllardy question bank" };

const PER_PAGE = 25;
const RANGES = ["the top 50% of answers", "the next 25%", "the next 13%", "the next 7%", "the last 5%"];

export default async function QuestionBank({ params, searchParams }: PageProps<"/g/[id]/krillion/questions">) {
  const [{ id }, sp] = await Promise.all([params, searchParams, requireMe()]);
  const query = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const page = Math.max(0, Number(typeof sp.page === "string" ? sp.page : 0) || 0);
  const { total, questions } = searchQuestions(query, page, PER_PAGE);
  const pages = Math.ceil(total / PER_PAGE);
  const href = (p: number) => `/g/${id}/krillion/questions?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(p ? { page: String(p) } : {}) })}`;

  return (
    <div className="rise">
      <div className="mt-2 mb-4">
        <Link href={`/g/${id}/krillion`} className="textlink text-sm">Back to fishing</Link>
        <h1 className="mt-1">Question bank</h1>
        <p className="text-soft">
          {questionCount.toLocaleString("en-US")} questions, {answerCount.toLocaleString("en-US")} different answers.
          Each answer’s share is an estimate of how often people would say it, based on how well known it is
          (how many people read about it on Wikipedia, and in how many languages).
        </p>
      </div>

      <form className="flex gap-2" action={`/g/${id}/krillion/questions`}>
        <input name="q" defaultValue={query} placeholder="Search questions, like “fruit” or “starts with K”" aria-label="Search questions" className="field min-w-0 flex-1" />
        <button className="btn shrink-0">Search</button>
      </form>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {ANSWER_TIERS.map((t, i) => (
          <li key={t.name} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full" style={{ background: i === 0 ? "#9aa7ad" : t.color }} />
            <span><b>{t.name.replace(" answer", "")}</b> <span className="text-soft">{RANGES[i]}</span></span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm text-soft">
        {total === 0 ? "No questions match that." : `${total.toLocaleString("en-US")} question${total === 1 ? "" : "s"}${query ? ` matching “${query}”` : ""}. Tap one to see its answers.`}
      </p>

      <ul className="mt-2 grid gap-2">
        {questions.map((q) => {
          const full = getQuestion(q.id)!;
          return (
            <li key={q.id}>
              <details className="card group">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                  <span className="font-semibold">{q.text}</span>
                  <span className="shrink-0 text-sm text-soft">{q.count} answers</span>
                </summary>
                <div className="grid gap-3 border-t border-line px-4 py-3">
                  {ANSWER_TIERS.map((t, tier) => {
                    const list = full.answers.filter((a) => a.tier === tier);
                    if (!list.length) return null;
                    return (
                      <div key={t.name}>
                        <p className="eyebrow mb-1.5">
                          <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: tier === 0 ? "#9aa7ad" : t.color }} />
                          {t.name.replace(" answer", "")} · {tier === 0 ? `top ${TIER_CUTS[0] * 100}%` : RANGES[tier]}
                        </p>
                        <ul className="flex flex-wrap gap-1.5">
                          {list.map((a) => (
                            <li key={a.name} className="rounded-full bg-raised px-2.5 py-0.5 text-sm">
                              {a.name} <span className="text-soft tabular-nums">{sharePercent(a.share)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pages">
          {page > 0 ? <Link href={href(page - 1)} className="btn btn-quiet">Previous</Link> : <span />}
          <span className="text-soft">Page {page + 1} of {pages.toLocaleString("en-US")}</span>
          {page + 1 < pages ? <Link href={href(page + 1)} className="btn btn-quiet">Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
