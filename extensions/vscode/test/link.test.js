const test = require("node:test");
const assert = require("node:assert");
const LZString = require("../lib/lz-string.min.js");
const { tidy, fileNameFor, studioLink } = require("../lib/link");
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
