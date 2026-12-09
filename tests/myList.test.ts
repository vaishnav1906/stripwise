// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { addToList, loadList, removeFromList, saveList, updateItem } from "../src/lib/myList";

beforeEach(() => window.localStorage.clear());

describe("my medicines", () => {
  it("adds once, updates, removes", () => {
    addToList("ja-5");
    addToList("ja-5");
    addToList("ja-6");
    expect(loadList().map((i) => i.id)).toEqual(["ja-5", "ja-6"]);
    updateItem("ja-5", { perDay: 2, yourPrice: 30, yourQty: 10 });
    expect(loadList()[0]).toEqual({ id: "ja-5", perDay: 2, yourPrice: 30, yourQty: 10 });
    removeFromList("ja-5");
    expect(loadList().map((i) => i.id)).toEqual(["ja-6"]);
  });

  it("survives corrupted storage and ignores bad entries", () => {
    window.localStorage.setItem("stripwise.list.v1", "{not json");
    expect(loadList()).toEqual([]);
    window.localStorage.setItem("stripwise.list.v1", JSON.stringify([{ id: "ok" }, { id: 5 }, { id: "bad", perDay: -1 }, "x", null]));
    expect(loadList()).toEqual([{ id: "ok" }]);
  });

  it("keeps the list to a sensible size", () => {
    saveList(Array.from({ length: 150 }, (_, i) => ({ id: `ja-${i}` })));
    expect(loadList()).toHaveLength(100);
  });
});
