import { toHiragana, toKatakana } from "wanakana";

export type JapaneseInputMode = "hiragana" | "katakana" | "kanji";

const quizKanaMapping = { di: "でぃ", dji: "ぢ" };

export function convertJapaneseInput(value: string, mode: JapaneseInputMode) {
  const hasPendingN = /n$/i.test(value) && !/nn$/i.test(value);
  const pendingN = hasPendingN ? value.slice(-1) : "";
  const input = hasPendingN ? value.slice(0, -1) : value;
  // Rejoin with the Japanese long vowel mark after converting each segment.
  const converted = input.split("-").map((part) => {
    const kana = toHiragana(part, {
      IMEMode: "toHiragana",
      convertLongVowelMark: false,
      customKanaMapping: quizKanaMapping,
    });
    return mode === "katakana" ? toKatakana(kana, { passRomaji: true }) : kana;
  }).join("\u30fc");
  return converted + pendingN;
}
