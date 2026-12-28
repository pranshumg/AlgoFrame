const test = require("node:test");
const assert = require("node:assert");
const LZString = require("../lib/lz-string.min.js");
const { tidy, fileNameFor, studioLink, isMarkdown, markdownPart, markdownLink } = require("../lib/link");
const { serveOnce } = require("../lib/handoff");

const read = (link) => JSON.parse(LZString.decompressFromEncodedURIComponent(link.split("#s=")[1]));

test("tidy removes shared indentation, tabs and blank edges", () => {
  assert.equal(tidy("\r\n\tif (x) {\r\n\t\treturn 1;\r\n\t}\r\n\r\n", 4), "if (x) {\n    return 1;\n}");
  assert.equal(tidy("  a\n\n    b", 2), "a\n\n  b");
  assert.equal(tidy(" \n\t\n", 4), "");
});

test("the link carries code, name and language", () => {
  const code = 'cout << "héllo → 😀\\n"; // <script>';
  assert.deepEqual(read(studioLink({ code, languageId: "cpp", filename: "a.cpp" })), {
    code,
    filename: "a.cpp",
    lang: "cpp",
    autoLang: false,
  });
  assert.equal("lang" in read(studioLink({ code, languageId: "lua", filename: "a.lua" })), false);
});

test("a Markdown file goes over exactly as it is", () => {
  const text = "# Hi 😀\r\n\r\n\t```py\r\n\tx = 1\r\n\t```\r\n";
  const doc = { isUntitled: false, fileName: "D:\\a\\guide.md", languageId: "markdown", getText: () => text };
  const link = markdownLink(doc);
  assert.ok(link.startsWith("https://algoframe.pranshumg.dev/markdown#m="));
  assert.deepEqual(JSON.parse(LZString.decompressFromEncodedURIComponent(link.split("#m=")[1])), { name: "guide.md", text });
  assert.ok(isMarkdown(doc) && isMarkdown({ fileName: "a.MDX", languageId: "plaintext" }));
  assert.ok(!isMarkdown({ fileName: "a.cpp", languageId: "cpp" }) && !isMarkdown({ fileName: "readme.txt", languageId: "plaintext" }));
});

test("part of a Markdown file", () => {
  const A = ["# A", "", "```js", "let a = 1;", "```", "text", "~~~py", "```", "x = 1", "~~~", "- item", "", "    ```c", "    int a;", "      int b;", "    ```", "end"];
  const part = (...s) => markdownPart(A.join("\n"), s.map(([l, c, m, d]) => ({ start: { line: l, character: c }, end: { line: m, character: d } })));
  const cut = (a, b) => A.slice(a, b + 1).join("\n");
  assert.equal(part([2, 0, 4, 3]), cut(2, 4)); // one block
  assert.equal(part([2, 0, 5, 0]), cut(2, 4)); // the cursor ends up on the next line
  assert.equal(part([1, 0, 9, 3]), cut(1, 9)); // two blocks, one with a ``` inside
  assert.equal(part([3, 0, 3, 10]), null); // only the code
  assert.equal(part([3, 0, 4, 0]), null);
  assert.equal(part([5, 0, 5, 4]), null); // only text
  assert.equal(part([2, 0, 3, 10]), null); // half a block
  assert.equal(part([2, 2, 4, 3]), null); // half a fence
  assert.equal(part([2, 0, 4, 1]), null);
  assert.equal(part([3, 4, 9, 3]), cut(5, 9)); // starts inside one block, has the next one whole
  assert.equal(part([2, 0, 8, 2]), cut(2, 5)); // and the other way round
  assert.equal(part([12, 4, 15, 7]), "```c\nint a;\n  int b;\n```"); // from a list
  assert.equal(part([10, 0, 15, 7]), cut(10, 15));
  assert.equal(part([0, 0, 0, 3], [6, 0, 9, 3]), `# A\n${cut(6, 9)}`); // two selections
  assert.equal(markdownPart("a\r\n```c\r\nx", [{ start: { line: 1, character: 0 }, end: { line: 2, character: 1 } }]), "```c\nx"); // never closed
});

test("file names", () => {
  assert.equal(fileNameFor({ isUntitled: false, fileName: "D:\\cp\\1987B.cpp" }), "1987B.cpp");
  assert.equal(fileNameFor({ isUntitled: false, fileName: "/home/me/a b.py" }), "a b.py");
  assert.equal(fileNameFor({ isUntitled: true, fileName: "Untitled-1", languageId: "python" }), "solution.py");
});

test("the handoff page answers only on its secret path", async () => {
  const target = studioLink({ code: "x".repeat(15000), languageId: "cpp", filename: "a.cpp" });
  const url = await serveOnce(target, { lingerMs: 50 });
  assert.ok(url.length < 100);
  assert.equal((await fetch(new URL("/", url))).status, 404);
  const page = await (await fetch(url)).text();
  assert.ok(page.includes(JSON.stringify(target)));
  await new Promise((r) => setTimeout(r, 200));
  await assert.rejects(fetch(url));
});
