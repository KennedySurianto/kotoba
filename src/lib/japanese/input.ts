import { toHiragana, toKatakana } from "wanakana";

export type JapaneseInputMode = "hiragana" | "katakana" | "kanji";
export type JapaneseInputRange = { start: number; end: number };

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

export function editJapaneseInput(previous: string, edited: string, caret: number, mode: JapaneseInputMode, {
  pending, data, convert = true,
}: { pending?: JapaneseInputRange; data?: string | null; convert?: boolean } = {}) {
  let suffix = 0;
  while (suffix < previous.length && suffix < edited.length - caret &&
    previous[previous.length - suffix - 1] === edited[edited.length - suffix - 1]) suffix++;
  const oldEnd = previous.length - suffix;
  const newEnd = edited.length - suffix;
  let start = 0;
  const insertedStart = data ? caret - data.length : -1;
  if (insertedStart >= 0 && insertedStart <= oldEnd && caret === newEnd &&
    edited.slice(insertedStart, caret) === data && previous.slice(0, insertedStart) === edited.slice(0, insertedStart)) {
    start = insertedStart;
  } else {
    while (start < Math.min(oldEnd, newEnd, caret) && previous[start] === edited[start]) start++;
  }

  if (!convert || start === newEnd) return { value: edited, caret, start, oldEnd, inserted: start < newEnd };
  const conversionStart = start === oldEnd && pending?.end === start ? pending.start : start;
  const fragment = edited.slice(conversionStart, newEnd);
  const converted = fragment.replace(/[a-z'-]+/gi, (text, offset: number) => {
    const finishedN = offset + text.length < fragment.length && /(^|[^n])n$/i.test(text);
    return convertJapaneseInput(finishedN ? `${text}n` : text, mode);
  });
  const end = conversionStart + converted.length;
  const unfinished = converted.match(/[a-z]+$/i)?.[0];
  return {
    value: edited.slice(0, conversionStart) + converted + edited.slice(newEnd),
    caret: end,
    start,
    oldEnd,
    inserted: true,
    pending: unfinished ? { start: end - unfinished.length, end } : undefined,
  };
}

export function knownJapaneseReadings(japanese: string, candidates: readonly { japanese: string; readings: readonly string[] }[]) {
  const spelling = japanese.normalize("NFKC");
  const readings = new Set<string>();
  for (const candidate of candidates) {
    const display = candidate.japanese.normalize("NFKC");
    if (display === spelling) {
      candidate.readings.forEach((reading) => readings.add(reading));
      continue;
    }
    const forms = display.match(/^(.*?)\[([^\]]+)\]$/u)?.slice(1);
    if (!forms?.includes(spelling)) continue;
    const endings = forms.map((form) => form.match(/\p{Script=Hiragana}+$/u)?.[0] ?? "");
    for (const reading of candidate.readings) {
      const matchedLengths = endings.map((ending) => reading.endsWith(ending) ? ending.length : -1);
      const matched = matchedLengths[forms.indexOf(spelling)];
      if (matched > 0 && matched === Math.max(...matchedLengths)) readings.add(reading);
    }
  }
  return Array.from(readings).filter((reading) => /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u.test(reading));
}
