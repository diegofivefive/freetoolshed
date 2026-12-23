import { describe, expect, it } from "vitest";
import { applyCommand, continueList, type Command, type Edit } from "../edit";
import { standaloneHtml } from "../html";
import { documentTitle, renderDocument, renderPreview, slugify, toFilename } from "../render";

/** "a[b]c" marks a selection; "a|c" marks a cursor. */
function parse(marked: string) {
  const cursor = marked.includes("|");
  const start = marked.indexOf(cursor ? "|" : "[");
  const end = cursor ? start : marked.lastIndexOf("]") - 1;
  const value = cursor
    ? marked.slice(0, start) + marked.slice(start + 1)
    : marked.slice(0, start) + marked.slice(start + 1, end + 1) + marked.slice(end + 2);
  return { value, start, end };
}
function run(command: Command, marked: string) {
  const selection = parse(marked);
  return finish(selection.value, applyCommand(command, selection));
}
function finish(value: string, edit: Edit) {
  const text = value.slice(0, edit.start) + edit.text + value.slice(edit.end);
  return { text, selected: text.slice(edit.select[0], edit.select[1]) };
}

describe("toolbar", () => {
  it("toggles inline marks", () => {
    expect(run("bold", "a <word> b".replace("<", "[").replace(">", "]"))).toEqual({ text: "a **word** b", selected: "word" });
    expect(run("bold", "a **[word]** b")).toEqual({ text: "a word b", selected: "word" });
    expect(run("bold", "a [**word**] b")).toEqual({ text: "a word b", selected: "word" });
    expect(run("italic", "a [word ]b").text).toBe("a _word_ b");
    expect(run("code", "x |")).toEqual({ text: "x `code`", selected: "code" });
  });
  it("switches line markers", () => {
    expect(run("h2", "# Ti|tle").text).toBe("## Title");
    expect(run("h2", "## Ti|tle").text).toBe("Title");
    expect(run("numbers", "[- a\n- b\n]c").text).toBe("1. a\n2. b\nc");
    expect(run("tasks", "[a\nb]").text).toBe("- [ ] a\n- [ ] b");
    expect(run("bullets", "- [ ] a|").text).toBe("- a");
    expect(run("quote", "- a|").text).toBe("> - a");
  });
  it("inserts links and blocks", () => {
    expect(run("link", "[site]")).toEqual({ text: "[site](https://)", selected: "https://" });
    expect(run("link", "[https://a.co]")).toEqual({ text: "[link text](https://a.co)", selected: "link text" });
    expect(run("codeblock", "a|")).toEqual({ text: "a\n\n```\ncode\n```\n", selected: "code" });
    expect(run("rule", "a|\n\nb").text).toBe("a\n\n---\n\nb");
  });
  it("continues and ends lists", () => {
    const enter = (marked: string) => {
      const selection = parse(marked);
      const edit = continueList(selection);
      return edit && finish(selection.value, edit).text;
    };
    expect(enter("- a|")).toBe("- a\n- ");
    expect(enter("  9. a|")).toBe("  9. a\n  10. ");
    expect(enter("- [x] a|")).toBe("- [x] a\n- [ ] ");
    expect(enter("- a\n- |")).toBe("- a\n");
    expect(enter("plain|")).toBeNull();
    expect(enter("-|")).toBeNull();
  });
});

describe("rendering", () => {
  it("supports tables and task lists", () => {
    const html = renderDocument("| a | b |\n|---|--:|\n| 1 | 2 |\n\n- [x] done\n\n~~old~~ www.example.com");
    expect(html).toContain("<table>");
    expect(html).toContain('align="right"');
    expect(html).toMatch(/<input[^>]*checked/);
    expect(html).toContain("<del>old</del>");
    expect(html).toContain('href="http://www.example.com"');
  });
  it("gives headings unique anchors", () => {
    expect(slugify("What's new?")).toBe("whats-new");
    const html = renderDocument("# Same\n\n# *Same*");
    expect(html).toContain('id="same"');
    expect(html).toContain('id="same-1"');
  });
  it("maps blocks to their place in the source", () => {
    const source = "# One\n\nText [ref][r]\n\n- a\n- b\n\n[r]: https://a.co\n";
    const html = renderPreview(source);
    const starts = [...html.matchAll(/data-offset="(\d+)"/g)].map((match) => Number(match[1]));
    expect(starts.map((start) => source.slice(start, start + 3))).toEqual(["# O", "Tex", "- a"]);
    expect(html).toContain('href="https://a.co"');
  });
  it("finds the title and a file name", () => {
    expect(documentTitle("text\n\n## My *big* plan\n")).toBe("My big plan");
    expect(documentTitle("text")).toBeNull();
    expect(toFilename("a/b: c?.")).toBe("a b c");
    expect(toFilename("...")).toBe("document");
  });
  it("escapes the page title", () => {
    expect(standaloneHtml("<b>", "<p>x</p>")).toContain("<title>&lt;b&gt;</title>");
  });
});
