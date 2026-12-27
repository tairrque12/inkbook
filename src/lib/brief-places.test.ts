import { describe, expect, it } from "vitest";
import { searchPlaces } from "./brief";

const labels = (query: string) => searchPlaces(query).map((place) => place.label);

describe("searchPlaces", () => {
  it("finds a spot from part of a word, in any order", () => {
    expect(labels("calf")).toEqual(["Left lower leg, back", "Right lower leg, back"]);
    expect(labels("back upper").sort()).toEqual(labels("upper back").sort());
  });

  it("puts the exact phrase first", () => {
    expect(labels("upper ba").slice(0, 2)).toEqual(["Left upper back", "Right upper back"]);
  });

  it("returns nothing for an empty or unknown search", () => {
    expect(labels("  ")).toEqual([]);
    expect(labels("spaceship")).toEqual([]);
  });
});
