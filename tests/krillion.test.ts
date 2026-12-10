import { describe, expect, it } from "vitest";
import { FISH, QUESTIONS, coinsFor, matchAnswer, oddsAt, rollFish } from "../src/lib/krillion";

const ask = (id: string) => QUESTIONS.find((q) => q.id === id)!;

describe("Krillion answers", () => {
  it("never lists the same answer twice in one question", () => {
    for (const q of QUESTIONS) {
      const seen = new Map<string, string>();
      for (const tier of q.tiers)
        for (const answer of tier)
          for (const name of answer.split("|")) {
            const found = matchAnswer({ ...q, tiers: [[name]] }, name);
            expect(found, `${q.id}: ${name}`).not.toBeNull();
            const k = name.toLowerCase().replace(/[^a-z0-9]/g, "");
            if (seen.has(k)) expect(seen.get(k), `${q.id}: "${name}" is listed twice`).toBe(answer);
            seen.set(k, answer);
          }
    }
  });

  it("ranks answers and forgives plurals, case and small typos", () => {
    expect(matchAnswer(ask("fruit"), "Apples")).toEqual({ answer: "apple", tier: 0 });
    expect(matchAnswer(ask("fruit"), "  DURIAN ")).toEqual({ answer: "durian", tier: 4 });
    expect(matchAnswer(ask("fruit"), "pomegranite")?.answer).toBe("pomegranate");
    expect(matchAnswer(ask("hero"), "Spider-Man")?.answer).toBe("spider man");
    expect(matchAnswer(ask("country"), "the USA")?.tier).toBe(0);
    expect(matchAnswer(ask("fruit"), "carrot")).toBeNull();
    expect(matchAnswer(ask("fruit"), "a")).toBeNull();
  });
});

describe("Krillion fish", () => {
  it("lists chances that add up to 100%, down to 0.1%", () => {
    expect(FISH.reduce((a, f) => a + f.odds, 0)).toBeCloseTo(100);
    expect(Math.min(...FISH.map((f) => f.odds))).toBe(0.1);
    expect([...oddsAt(0).values()].reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(oddsAt(0).get("krillion")).toBeCloseTo(0.1);
  });

  it("makes rare fish likelier the deeper the cast", () => {
    for (let tier = 1; tier <= 4; tier++) {
      expect(oddsAt(tier as 1).get("krillion")!).toBeGreaterThan(oddsAt((tier - 1) as 0).get("krillion")!);
      expect(oddsAt(tier as 1).get("sardine")!).toBeLessThan(oddsAt((tier - 1) as 0).get("sardine")!);
    }
  });

  it("rolls fish by their chances", () => {
    expect(rollFish(0, () => 0).id).toBe("sardine");
    expect(rollFish(0, () => 0.99999).id).toBe("krillion");
    expect(coinsFor(FISH.at(-1)!, 4)).toBe(2530);
  });
});
