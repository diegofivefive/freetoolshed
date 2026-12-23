import { describe, expect, it } from "vitest";
import { loremIpsum } from "../lorem";
import { countForX, countSentences, formatDuration, getKeywords, getStats, listWords } from "../stats";
import { CASES, CLEANUPS } from "../transform";

const kase = (id: string, text: string) => CASES.find((c) => c.id === id)?.apply(text);
const clean = (id: string, text: string) => CLEANUPS.find((c) => c.id === id)?.apply(text);

describe("words", () => {
  it("keeps contractions, hyphens, numbers and links whole", () => {
    expect(listWords("Don't split state-of-the-art, 3.14 or 24/12/2025 — ok?")).toEqual([
      "Don't", "split", "state-of-the-art", "3.14", "or", "24/12/2025", "ok",
    ]);
    expect(listWords("see https://a.co/b/c now")).toHaveLength(3);
    expect(listWords("this—that and/or 10–20 - * …")).toEqual(["this", "that", "and/or", "10–20"]);
  });
  it("splits languages written without spaces", () => {
    expect(listWords("私は学生です。").length).toBeGreaterThan(2);
    expect(listWords("สวัสดีครับ").length).toBeGreaterThan(1);
    expect(listWords("Привет, мир")).toEqual(["Привет", "мир"]);
  });
});

describe("stats", () => {
  it("counts a small text", () => {
    expect(getStats("Hi there.\n\nHow are you?")).toEqual({
      words: 5, characters: 23, charactersNoSpaces: 18, sentences: 2, paragraphs: 2, lines: 3,
    });
    expect(getStats("")).toMatchObject({ words: 0, characters: 0, sentences: 0, paragraphs: 0, lines: 0 });
  });
  it("counts an emoji or combined accent once", () => {
    expect(getStats("👨‍👩‍👧e\u0301").characters).toBe(2);
  });
  it("doesn't end a sentence at a title", () => {
    expect(countSentences("Dr. Smith met Mr. Jones. They spoke.")).toBe(2);
    expect(countSentences("Is it? Yes! Good.")).toBe(3);
  });
  it("formats time", () => {
    expect(formatDuration(119, 238)).toBe("30 sec");
    expect(formatDuration(238, 238)).toBe("1 min");
    expect(formatDuration(15000, 150)).toBe("1 hr 40 min");
  });
  it("counts like X", () => {
    expect(countForX("hello")).toBe(5);
    expect(countForX("see https://example.com/a/very/long/link?x=1")).toBe(27);
    expect(countForX("日本")).toBe(4);
    expect(countForX("👨‍👩‍👧")).toBe(2);
  });
  it("finds keywords and phrases", () => {
    const words = listWords("The cat sat. The cat ran. A dog sat.");
    expect(getKeywords(words)[0]).toMatchObject({ text: "cat", count: 2 });
    expect(getKeywords(words, { skipCommon: false })[0]).toMatchObject({ text: "cat" });
    expect(getKeywords(listWords("red car, red car, blue"), { size: 2 })).toMatchObject([{ text: "red car", count: 2, share: 0.8 }]);
  });
});

describe("case", () => {
  it("converts", () => {
    expect(kase("sentence", "HELLO WORLD. i THINK i'm fine.\nnext")).toBe("Hello world. I think I'm fine.\nNext");
    expect(kase("title", "the lord of the rings: the return")).toBe("The Lord of the Rings: The Return");
    expect(kase("each", "it's o'clock élan")).toBe("It's O'clock Élan");
    expect(kase("camel", "Hello big_world")).toBe("helloBigWorld");
    expect(kase("snake", "getHTTPResponse code")).toBe("get_http_response_code");
    expect(kase("kebab", "Don't Stop\nNow")).toBe("dont-stop\nnow");
    expect(kase("constant", "maxSize")).toBe("MAX_SIZE");
    expect(kase("pascal", "max size")).toBe("MaxSize");
  });
});

describe("clean-up", () => {
  it("works by line", () => {
    expect(clean("spaces", "  a \t b  \n c")).toBe("a b\nc");
    expect(clean("unwrap", "a\nb\n\n\nc\nd")).toBe("a b\n\nc d");
    expect(clean("oneline", "a\n\n b\n")).toBe("a b");
    expect(clean("blank", "a\n\n \nb\n")).toBe("a\nb\n");
    expect(clean("duplicates", "a\nb\na")).toBe("a\nb");
    expect(clean("sort", "item 10\nitem 2\nApple\n")).toBe("Apple\nitem 2\nitem 10\n");
    expect(clean("sortDown", "a\nb")).toBe("b\na");
    expect(clean("quotes", "“It’s”")).toBe("\"It's\"");
  });
});

it("makes placeholder text", () => {
  const text = loremIpsum(3);
  expect(text.startsWith("Lorem ipsum dolor sit amet")).toBe(true);
  expect(text.split("\n\n")).toHaveLength(3);
});
