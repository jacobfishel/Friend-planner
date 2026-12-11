import "server-only";
import bank from "@/data/krillion-bank.json";
import { findAnswer, tierFor, type AnswerTier } from "./krillion";

/**
 * The Krillion question bank, built by scripts/krillion/build.mjs. Each
 * answer has a weight for how likely people are to say it (from how well
 * known its Wikipedia article is), and its share of a question is its
 * weight over the question's total.
 */

type RawAnswer = [name: string, aliases: string[], weight: number];
/** look: words a Wikipedia description needs, to take an answer that isn't listed. */
export type LookSpec = [words: string[], groupWords?: string[]];
type RawQuestion = [id: string, text: string, answers: number[], look?: LookSpec];
const ANSWERS = bank.answers as unknown as RawAnswer[];
const QUESTIONS = bank.questions as unknown as RawQuestion[];
const byId = new Map(QUESTIONS.map((q, i) => [q[0], i]));

export type BankAnswer = { name: string; names: string[]; share: number; tier: AnswerTier };
export type BankQuestion = { id: string; text: string; answers: BankAnswer[]; weights: number[]; total: number; look?: LookSpec };

const cache = new Map<string, BankQuestion>();

/** A question with every answer's share and tier, most common first. */
export function getQuestion(id: string): BankQuestion | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const i = byId.get(id);
  if (i === undefined) return null;
  const [, text, idx, look] = QUESTIONS[i];
  const list = idx.map((n) => ANSWERS[n]).sort((a, b) => b[2] - a[2]);
  const total = list.reduce((sum, a) => sum + a[2], 0);
  let before = 0;
  const answers = list.map(([name, aliases, w]) => {
    const share = w / total;
    const a = { name, names: [name, ...aliases], share, tier: tierFor(before) };
    before += share;
    return a;
  });
  const q = { id, text, answers, weights: list.map((a) => a[2]), total, look };
  if (cache.size > 500) cache.clear();
  cache.set(id, q);
  return q;
}

export const questionCount = QUESTIONS.length;
export const answerCount = new Set(ANSWERS.map((a) => a[0].toLowerCase())).size;

/** Any question but the ones just asked. */
export function randomQuestion(avoid: string[] = []) {
  const skip = new Set(avoid);
  for (let tries = 0; tries < 20; tries++) {
    const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    if (!skip.has(q[0]) || tries === 19) return { id: q[0], text: q[1], count: q[2].length };
  }
  throw new Error("unreachable");
}

/** Checks a typed answer: which one it is, how rare, and its share of answers. */
export function checkAnswer(id: string, typed: string) {
  const q = getQuestion(id);
  if (!q) return null;
  const found = findAnswer(q.answers, typed);
  return found ? { answer: found.name, tier: found.tier, share: found.share } : null;
}

/** Questions whose text has every word searched for, a page at a time. */
export function searchQuestions(query: string, page: number, perPage = 30) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? QUESTIONS.filter((q) => words.every((w) => q[1].toLowerCase().includes(w)))
    : QUESTIONS;
  const start = page * perPage;
  return {
    total: hits.length,
    questions: hits.slice(start, start + perPage).map((q) => ({ id: q[0], text: q[1], count: q[2].length })),
  };
}

/**
 * Where an answer that isn't listed would sit, given its weight: its share
 * if it joined the question, and its tier from the answers more popular.
 */
export function placeUnlisted(q: BankQuestion, weight: number) {
  const total = q.total + weight;
  const before = q.weights.reduce((sum, w) => (w > weight ? sum + w : sum), 0) / total;
  return { share: weight / total, tier: tierFor(before) };
}
