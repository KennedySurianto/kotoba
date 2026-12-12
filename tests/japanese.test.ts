import { expect, test } from "@playwright/test";
import { matchesReading, normalizeReading, romaji } from "../src/lib/japanese";
import { editJapaneseInput, knownJapaneseReadings } from "../src/lib/japanese/input";

test("converts only the new romaji, including pending input and middle edits", () => {
  expect(editJapaneseInput("あア", "あアka", 4, "katakana", { data: "ka" }).value).toBe("あアカ");
  expect(editJapaneseInput("あア", "あnア", 2, "hiragana", { data: "n" })).toMatchObject({ value: "あnア", pending: { start: 1, end: 2 } });
  expect(editJapaneseInput("あnア", "あniア", 3, "hiragana", { data: "i", pending: { start: 1, end: 2 } })).toMatchObject({ value: "あにア", caret: 2 });
  expect(editJapaneseInput("あnア", "あniア", 3, "katakana", { data: "i" }).value).toBe("あnイア");
  expect(editJapaneseInput("アかn", "アかn ", 4, "hiragana", { data: " ", pending: { start: 2, end: 3 } }).value).toBe("アかん ");
  expect(editJapaneseInput("カな漢", "カsuki漢", 5, "hiragana", { data: "suki" })).toMatchObject({ value: "カすき漢", caret: 3 });
  expect(editJapaneseInput("あカ", "あホカ", 2, "hiragana", { convert: false }).value).toBe("あホカ");
  expect(editJapaneseInput("アッて", "アて", 1, "hiragana", { convert: false }).value).toBe("アて");
});

test("finds known readings for the selected spelling and distinguishes verb forms", () => {
  const candidates = [
    { japanese: "一日", readings: ["いちにち", "ついたち"] },
    { japanese: "話します［話す］", readings: ["はなします", "はなす"] },
  ];
  expect(knownJapaneseReadings("一日", candidates)).toEqual(["いちにち", "ついたち"]);
  expect(knownJapaneseReadings("話す", candidates)).toEqual(["はなす"]);
  expect(knownJapaneseReadings("話します", candidates)).toEqual(["はなします"]);
  expect(knownJapaneseReadings("話", candidates)).toEqual([]);
});

test("normalizes compatibility forms and Katakana to Hiragana", () => {
  expect(normalizeReading("　カタカナ　")).toBe("かたかな");
  expect(matchesReading("　カタカナ　", ["かたかな"])).toBe(true);
  expect(matchesReading("か たかな", ["かたかな"])).toBe(false);
});

test("accepts explicit alternative readings and rejects unconfigured readings", () => {
  expect(matchesReading("いちにち", ["ついたち", "いちにち"])).toBe(true);
  expect(matchesReading("ついたち", ["ついたち", "いちにち"])).toBe(true);
  expect(matchesReading("いっちにち", ["いちにち"])).toBe(false);
});

test("keeps small kana, gemination, and vowel length significant", () => {
  expect(matchesReading("きようび", ["きょうび"])).toBe(false);
  expect(matchesReading("きょおび", ["きょうび"])).toBe(false);
  expect(matchesReading("かった", ["かた"])).toBe(false);
  expect(matchesReading("かた", ["かった"])).toBe(false);
});

test("converts readings to romaji for answer feedback", () => {
  expect(romaji("きょう")).toBe("kyou");
});
