import { describe, expect, it, vi } from "vitest";
import { FISH, RARITIES, coinsFor, payout, streakBonus, findAnswer, fishById, oddsAt, rollFish, rollWeight, sharePercent, tierFor } from "../src/lib/krillion";

vi.mock("server-only", () => ({}));
const bank = await import("../src/lib/krillion-bank");

describe("Krillion answers", () => {
  it("forgives plurals, case, accents and small typos", () => {
    const items = [{ names: ["Apple"] }, { names: ["Pomegranate"] }, { names: ["Spider-Man", "Spiderman"] }, { names: ["Crème brûlée"] }];
    expect(findAnswer(items, "  APPLES ")?.names[0]).toBe("Apple");
    expect(findAnswer(items, "pomegranite")?.names[0]).toBe("Pomegranate");
    expect(findAnswer(items, "spider man")?.names[0]).toBe("Spider-Man");
    expect(findAnswer(items, "creme brulee")?.names[0]).toBe("Crème brûlée");
    expect(findAnswer(items, "carrot")).toBeNull();
    expect(findAnswer(items, "a")).toBeNull();
  });

  it("gives answers that are close enough", () => {
    const items = [{ names: ["Golden Retriever"] }, { names: ["Lake Elsinore"] }, { names: ["Mint chocolate chip", "Mint chip"] }, { names: ["Cat"] }];
    expect(findAnswer(items, "golden")?.names[0]).toBe("Golden Retriever");
    expect(findAnswer(items, "golden retreiver")?.names[0]).toBe("Golden Retriever");
    expect(findAnswer(items, "elsinore")?.names[0]).toBe("Lake Elsinore");
    expect(findAnswer(items, "mint choc")?.names[0]).toBe("Mint chocolate chip");
    expect(findAnswer(items, "my cat")).toBeNull();
    expect(findAnswer(items, "dog")).toBeNull();
  });

  it("tiers answers by how much of the board is more popular", () => {
    expect([0, 0.49, 0.5, 0.74, 0.75, 0.9, 0.97].map(tierFor)).toEqual([0, 0, 1, 1, 2, 3, 4]);
    expect(sharePercent(0.314)).toBe("31%");
    expect(sharePercent(0.0004)).toBe("0.04%");
  });
});

describe("Krillion question bank", () => {
  it("has hundreds of questions, each with shares that add up", () => {
    expect(bank.questionCount).toBeGreaterThan(200);
    for (const { id } of bank.searchQuestions("", 0, 5000).questions) {
      const q = bank.getQuestion(id)!;
      expect(q.answers.length, id).toBeGreaterThanOrEqual(5);
      expect(q.answers.reduce((a, b) => a + b.share, 0), id).toBeCloseTo(1);
      expect(q.answers[0].tier, id).toBe(0);
    }
  });

  it("checks answers, most common first and rarest last", () => {
    const fruit = bank.getQuestion("fruit")!;
    expect(fruit.text).toBe("Name a fruit");
    expect(bank.checkAnswer("fruit", "apples")?.tier).toBe(0);
    expect(bank.checkAnswer("fruit", "cloudberry")?.tier).toBeGreaterThanOrEqual(2);
    expect(bank.checkAnswer("fruit", "carrot")).toBeNull();
    expect(bank.checkAnswer("nope", "apple")).toBeNull();
  });

  it("has easy everyday questions and long city lists", () => {
    expect(bank.checkAnswer("home.fridge", "milk")?.tier).toBe(0);
    expect(bank.checkAnswer("home.fridge", "batteries")?.tier).toBeGreaterThanOrEqual(3);
    expect(bank.checkAnswer("statecity.california", "irvine")?.answer).toBe("Irvine");
    expect(bank.checkAnswer("uscity", "Irvine")).not.toBeNull();
    expect(bank.checkAnswer("home.fridge", "kombucha")).not.toBeNull();
    expect(bank.checkAnswer("fun.late", "traffic")?.tier).toBe(0);
    expect(bank.checkAnswer("fun.power", "invisibility")).not.toBeNull();
    expect(bank.checkAnswer("fun.stinky", "skunk")).not.toBeNull();
    expect(bank.searchQuestions("start with", 0).total).toBe(0);
  });

  it("places an unlisted answer among the listed ones", () => {
    const q = bank.getQuestion("dog")!;
    const rare = bank.placeUnlisted(q, 1);
    expect(rare.share).toBeLessThan(0.01);
    expect(rare.tier).toBe(4);
    expect(bank.placeUnlisted(q, q.total).tier).toBe(0);
  });

  it("finds questions by search", () => {
    expect(bank.searchQuestions("city", 0).total).toBeGreaterThan(5);
  });

  it("lets questions take unlisted answers that fit their description", async () => {
    const { fits, shortTitle } = await import("../src/lib/krillion-lookup");
    const ca = bank.getQuestion("statecity.california")!.look!;
    expect(fits("City in California, United States", ca)).toBe(true);
    expect(fits("City in Texas, United States", ca)).toBe(false);
    expect(fits("Lake in Riverside County, California", ca)).toBe(false);
    expect(shortTitle("Lake Elsinore, California")).toBe("Lake Elsinore");
    expect(shortTitle("Mercury (planet)")).toBe("Mercury");
  });

});

describe("Krillion fish", () => {
  it("lists dozens of fish across every rarity, with chances that add up to 100%", () => {
    expect(FISH.length).toBeGreaterThanOrEqual(45);
    expect(new Set(FISH.map((f) => f.id)).size).toBe(FISH.length);
    for (const r of RARITIES) expect(FISH.some((f) => f.rarity === r)).toBe(true);
    expect(FISH.reduce((a, f) => a + f.odds, 0)).toBeCloseTo(100);
    expect(Math.min(...FISH.map((f) => f.odds))).toBe(0.02);
    expect([...oddsAt(0).values()].reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(oddsAt(0).get("krillion")).toBeCloseTo(0.05);
    // The database only takes ids like these.
    for (const f of FISH) expect(f.id).toMatch(/^[a-z-]{2,30}$/);
  });

  it("pays more for a streak and a perfect hook, within what the database allows", () => {
    const sardine = FISH[0];
    expect(streakBonus(0)).toBe(1);
    expect(streakBonus(9)).toBe(2);
    expect(payout(sardine, 0, 2, true)).toBe(Math.round(coinsFor(sardine, 0) * 1.5 * 1.25));
    for (const f of FISH) expect(payout(f, 4, 9, true)).toBeLessThanOrEqual(5000);
  });

  it("makes rare fish likelier the deeper the cast", () => {
    for (let tier = 1; tier <= 4; tier++) {
      expect(oddsAt(tier as 1).get("krillion")!).toBeGreaterThan(oddsAt((tier - 1) as 0).get("krillion")!);
      expect(oddsAt(tier as 1).get("sardine")!).toBeLessThan(oddsAt((tier - 1) as 0).get("sardine")!);
    }
  });

  it("rolls fish by their chances, and weights within each fish's range", () => {
    expect(rollFish(0, () => 0).id).toBe("sardine");
    expect(rollFish(0, () => 0.99999).id).toBe(FISH.at(-1)!.id);
    expect(coinsFor(fishById("krillion")!, 4)).toBe(3530);
    for (const f of FISH) {
      expect(rollWeight(f, () => 0)).toBeGreaterThanOrEqual(f.kg[0]);
      expect(rollWeight(f, () => 0.9999)).toBeLessThanOrEqual(f.kg[1]);
    }
  });
});

describe("Krillion physics", async () => {
  const { Rope, Surface, Spring, throwFor } = await import("../src/components/krillion/physics");

  it("ripples spread from a splash and settle down", () => {
    const water = new Surface(400);
    water.splash(200, 300);
    for (let i = 0; i < 6; i++) water.step(1 / 60);
    expect(Math.abs(water.height(240) - water.swell(240))).toBeGreaterThan(0.01);
    for (let i = 0; i < 60 * 20; i++) water.step(1 / 60);
    expect(Math.abs(water.height(200) - water.swell(200))).toBeLessThan(0.5);
  });

  it("hangs a line that sags but barely stretches", () => {
    const rope = new Rope(20);
    for (let i = 0; i < 120; i++) rope.step(1 / 60, 0, 0, 300, 0, 0.05, () => 1e9);
    const length = rope.pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - rope.pts[i].x, p.y - rope.pts[i].y), 0);
    expect(length).toBeLessThanOrEqual(300 * 1.05 * 1.03);
    expect(Math.max(...rope.pts.map((p) => p.y))).toBeGreaterThan(20); // it sags
  });

  it("springs settle on their target, and throws land where aimed", () => {
    const s = new Spring(0, 150, 11);
    for (let i = 0; i < 300; i++) s.step(1, 1 / 60);
    expect(s.x).toBeCloseTo(1, 2);
    const v = throwFor(0, 0, 200, 100, 0.8, 900);
    expect(v.vx * 0.8).toBeCloseTo(200);
    expect(v.vy * 0.8 + 0.5 * 900 * 0.64).toBeCloseTo(100);
  });
});

describe("Krillion close matches", () => {
  it("takes the first words of a name, but not the start of a word", () => {
    const items = [{ names: ["Cakewalk"] }, { names: ["Lake Elsinore"] }, { names: ["Golden Retriever"] }];
    expect(findAnswer(items, "cake")).toBeNull();
    expect(findAnswer(items, "lake elsinor")?.names[0]).toBe("Lake Elsinore");
    expect(findAnswer(items, "goldn")?.names[0]).toBe("Golden Retriever");
  });
});
