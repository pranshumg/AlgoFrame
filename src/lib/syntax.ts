/**
 * Decides what every word of the code is: a type, a function, a parameter, a plain variable…
 *
 * Shiki's grammars read one line at a time, so the same name can come out differently on different
 * lines (`dist` as a function here and a variable there). They still find the strings, comments,
 * numbers and keywords reliably; the names are worked out here from how the code uses them.
 */

import type { Role } from "./themes";

/** A piece of a line with the grammar's names for it, from the outermost to the innermost. */
export type Piece = { text: string; scopes: string[] };
/** `def`: the name where a function or type is defined. `style`: set by the text itself (Markdown). */
export type Word = { text: string; role: Role; def?: boolean; style?: number };

type Tok = Word & { ident: boolean; fixed: boolean };

/** What the grammar says, from the innermost name out. `fixed`: no need to look any closer. */
function fromScopes(scopes: string[]): { role?: Role; fixed?: boolean; style?: number } {
  if (scopes.some((s) => s.startsWith("comment"))) return { role: "comment", fixed: true };
  for (let i = scopes.length - 1; i >= 0; i--) {
    const s = scopes[i];
    if (/^(meta\.template\.expression|meta\.embedded|meta\.interpolation|meta\.jsx\.children|source\.)/.test(s)) return s.startsWith("meta.jsx") ? { role: "variable", fixed: true } : {};
    if (/^punctuation\.definition\.comment/.test(s)) return { role: "comment", fixed: true };
    if (/^constant\.(character|other\.placeholder)/.test(s)) return { role: "number", fixed: true };
    if (/^(string\.unquoted\.(argument|plain))/.test(s)) return { role: "variable", fixed: true };
    if (/^(string|punctuation\.definition\.string|markup\.(inline|fenced_code|raw))/.test(s)) return { role: "string", fixed: true };
    if (/^(constant\.numeric|keyword\.other\.unit|constant\.other\.color)/.test(s)) return { role: "number", fixed: true };
    if (/^constant\.language/.test(s)) return { role: "number", fixed: true };
    if (/^markup\.heading/.test(s)) return { role: "function", fixed: true, style: 2 };
    if (/^markup\.bold/.test(s)) return { role: "variable", fixed: true, style: 2 };
    if (/^markup\.italic/.test(s)) return { role: "variable", fixed: true, style: 1 };
    if (/^markup\.underline\.link/.test(s)) return { role: "property", fixed: true };
    if (/^entity\.name\.tag/.test(s)) return { role: "keyword", fixed: true };
    if (/^(entity\.other\.attribute-name|support\.type\.property-name)/.test(s)) return { role: "property", fixed: true };
    if (/^support\.constant/.test(s)) return { role: "number", fixed: true };
    if (/^variable\.language/.test(s)) return { role: "keyword" };
    if (/^(storage\.type\.(built-in|primitive|numeric)|support\.type\.(primitive|builtin|built-in)|keyword\.type)/.test(s)) return { role: "primitive" };
    if (/^keyword\.operator/.test(s)) return { role: "operator" };
    if (/^(keyword|storage|punctuation\.definition\.directive)/.test(s)) return { role: "keyword" };
    if (/^entity\.name\.function\.preprocessor/.test(s)) return { role: "number", fixed: true };
    if (/^(entity\.name\.function|support\.function)/.test(s)) return { role: "function" };
    if (/^(entity\.name|entity\.other\.inherited-class|support\.(type|class)|storage\.type)/.test(s)) return { role: "type" };
    if (/^variable\.parameter/.test(s)) return { role: "param" };
    if (/^variable\.other\.(property|member|object\.property)/.test(s)) return { role: "property" };
    if (/^variable/.test(s)) return { role: "variable" };
    if (/^punctuation/.test(s)) return { role: "punct" };
  }
  return {};
}

const words = (s: string) => new Set(s.split(" "));
const PRIMITIVES = words(
  "int long short char bool boolean float double void unsigned signed byte size_t ssize_t wchar_t char8_t char16_t char32_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t __int128 " +
    "i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 str string uint uint8 uint16 uint32 uint64 int8 int16 int32 int64 float32 float64 rune error decimal ulong ushort sbyte",
);
const CPP_TYPES = words(
  "string string_view vector array deque list forward_list set map multiset multimap unordered_set unordered_map unordered_multiset unordered_multimap stack queue priority_queue pair tuple bitset optional variant any " +
    "function complex valarray span initializer_list iterator const_iterator reverse_iterator istream ostream iostream ifstream ofstream stringstream istringstream ostringstream unique_ptr shared_ptr weak_ptr thread mutex atomic " +
    "greater less greater_equal less_equal hash plus minus mt19937 mt19937_64 random_device uniform_int_distribution uniform_real_distribution numeric_limits tree null_type rb_tree_tag tree_order_statistics_node_update",
);
const PY_TYPES = words("int str float bool list dict set tuple bytes object frozenset complex type bytearray");
const KEYWORDS: Record<string, Set<string>> = {
  cpp: words("auto const constexpr static inline struct class enum union template typename using namespace typedef return if else for while do switch case default break continue new delete public private protected virtual override final operator this friend mutable volatile explicit noexcept try catch throw sizeof extern register goto concept requires co_await co_return co_yield decltype and or not"),
  java: words("var record sealed permits yield"),
  go: words("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var"),
  python: words("and or not in is lambda self cls"),
};

for (const l of ["javascript", "typescript", "jsx", "tsx"]) KEYWORDS[l] = words("async await break case catch class const constructor continue default delete do else export extends finally for from function if import in instanceof let new return static super switch this throw try typeof var while yield");

/** Languages whose names are worked out here. The rest go by the grammar alone. */
const CODE = words("cpp c java javascript typescript jsx tsx python rust go kotlin csharp swift scala");
const C_LIKE = words("cpp c java csharp");
const JS = words("javascript typescript jsx tsx");
const DEFINES = words("def func fn fun function");
const TYPE_DEFINES = words("struct class enum union interface trait type typename record object protocol");
const SYMBOLS = /\.\.\.|\.\.=|\.\.<|\.\.|->|=>|::|\?\.|<=>|<=|>=|===|!==|==|!=|&&|\|\||<<=|>>=|<<|>>|\+\+|--|[+\-*/%&|^]=|./gsu;
const PUNCT = words("( ) { } [ ] ; , . : :: ?. @ #");
const IDENT = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;

/** Cuts a piece into words, spaces and symbols. */
function cut(p: Piece, code: boolean): Tok[] {
  const { role, fixed = false, style } = fromScopes(p.scopes);
  if (fixed || !code) return [{ text: p.text, role: role ?? "variable", ident: false, fixed: true, style }];
  const out: Tok[] = [];
  for (const [part] of p.text.matchAll(/\s+|[\p{L}_$][\p{L}\p{N}_$]*|\d[\w.]*|[^\s\p{L}\p{N}_$]+/gu)) {
    if (/^\s/.test(part)) out.push({ text: part, role: "variable", ident: false, fixed: true });
    else if (IDENT.test(part)) out.push({ text: part, role: role === "operator" ? "keyword" : (role ?? "variable"), ident: true, fixed: false });
    else if (/^\d/.test(part)) out.push({ text: part, role: "number", ident: false, fixed: true });
    else
      for (const [sym] of part.matchAll(SYMBOLS))
        out.push({ text: sym, role: role === "keyword" && /^[#@]$/.test(sym) ? "keyword" : PUNCT.has(sym) ? "punct" : "operator", ident: false, fixed: false });
  }
  return out;
}

export function classify(lines: Piece[][], lang: string): Word[][] {
  const code = CODE.has(lang);
  const out = lines.map((l) => l.flatMap((p) => cut(p, code)));
  if (!code) return out;

  // Everything that counts, in one list: no spaces, no comments. Neighbours are then i - 1 and i + 1.
  const t: Tok[] = [];
  const lineOf: number[] = [];
  out.forEach((l, n) => l.forEach((x) => {
    if (!x.text.trim() || x.role === "comment") return;
    t.push(x);
    lineOf.push(n);
  }));
  const is = (i: number, s: string) => t[i]?.text === s && !(t[i].fixed && t[i].role === "string");
  const cLike = C_LIKE.has(lang), js = JS.has(lang), py = lang === "python", cpp = lang === "cpp" || lang === "c";
  const own = KEYWORDS[cpp ? "cpp" : lang];

  // pairs of brackets
  const close = new Map<number, number>();
  const opener = new Map<number, number>();
  const open: number[] = [];
  t.forEach((x, i) => {
    if (x.fixed) return;
    if (x.text === "(" || x.text === "{" || x.text === "[") open.push(i);
    else if ((x.text === ")" || x.text === "}" || x.text === "]") && open.length) {
      const from = open.pop()!;
      close.set(from, i);
      opener.set(i, from);
    }
  });

  // names the code itself declares as types: struct Edge, using ll = …, typedef … ll, #define ll long long
  const types = new Set<string>(cpp ? CPP_TYPES : []);
  t.forEach((x, i) => {
    if (x.fixed) return;
    if (TYPE_DEFINES.has(x.text) && x.role !== "variable" && x.role !== "property" && t[i + 1]?.ident) {
      types.add(t[i + 1].text);
      // only where it is written out, not at `struct node *next`
      if (x.text !== "typename" && t[i + 2] && /^([{:(<=;]|extends|implements|struct|interface|final)$/.test(t[i + 2].text)) t[i + 1].def = true;
    }
    if (x.text === "using" && is(i + 2, "=")) types.add(t[i + 1].text);
    if (x.text === "typedef") {
      let j = i;
      while (j + 1 < t.length && !is(j + 1, ";")) j++;
      if (t[j]?.ident) types.add(t[j].text);
    }
    if (x.text === "define" && t[i + 1] && lineOf[i + 1] === lineOf[i]) {
      const v = t[i + 2];
      if (v && lineOf[i + 2] === lineOf[i] && !is(i + 2, "(") && (PRIMITIVES.has(v.text) || types.has(v.text))) types.add(t[i + 1].text);
    }
  });

  const isType = (i: number) => {
    const x = t[i];
    return !!x && x.ident && (x.role === "type" || x.role === "primitive");
  };

  // `make<int>(…)`, `mutableMapOf<Int, Int>()`
  const genericCall = (i: number) => {
    if (!is(i + 1, "<") || types.has(t[i].text) || /^[A-Z]/.test(t[i].text)) return false;
    let d = 0;
    for (let j = i + 1; j < Math.min(t.length, i + 30); j++) {
      const s = t[j].text;
      if (s === "<") d++;
      else if (s === ">" || s === ">>") d -= s.length;
      else if (!t[j].ident && !/^[,&*[\].?]|::$/.test(s)) return false;
      if (d <= 0) return is(j + 1, "(");
    }
    return false;
  };

  // 1. the words that are the same everywhere
  t.forEach((x, i) => {
    if (!x.ident || x.fixed) return;
    const member = is(i - 1, ".") || (cpp && is(i - 1, "->")) || is(i - 1, "?.");
    const call = is(i + 1, "(") || genericCall(i) || (lang === "rust" && is(i + 1, "!") && (is(i + 2, "(") || is(i + 2, "[")));
    if (member) {
      const pascal = /^[A-Z][a-z]/.test(x.text) && !call && (lang === "java" || lang === "kotlin" || lang === "scala");
      x.role = call ? "function" : pascal ? "type" : /^[A-Z][A-Z0-9_]+$/.test(x.text) ? "number" : "property";
      return;
    }
    // Java's grammar calls every type name a keyword
    const capital = /^[A-Z]/.test(x.text);
    const prev = t[i - 1]?.text;
    if ((prev === "import" || prev === "package") && !cpp && !js && !capital) {
      x.role = "variable";
      return;
    }
    if ((own?.has(x.text) && !capital) || (x.role === "keyword" && !capital && !(cpp && types.has(x.text)))) {
      x.role = !py && PRIMITIVES.has(x.text) ? "primitive" : "keyword";
      return;
    }
    if (types.has(x.text)) {
      // `list`, `set`… can also be somebody's variable: a type is followed by <, a name, :: or a bracket
      const n = t[i + 1];
      x.role = !CPP_TYPES.has(x.text) || is(i - 1, "::") || !n || n.ident || /^(<|::|&|\*|>|>>|,|\(|\{|\))$/.test(n.text) ? "type" : "variable";
      return;
    }
    if (py && PY_TYPES.has(x.text)) {
      x.role = call ? "function" : "type";
      return;
    }
    if (PRIMITIVES.has(x.text) && !py && (!js || x.role === "primitive")) x.role = "primitive";
    else if (x.role === "primitive") return;
    else if (/^[A-Z][A-Z0-9_]+$/.test(x.text) && !call) x.role = "number";
    else if (is(i + 1, "::")) x.role = "type";
    else if (x.text === "std") x.role = "type";
    else if (/^[A-Z]/.test(x.text) && /[a-z]/.test(x.text)) x.role = call && (lang === "csharp" || lang === "go") && t[i - 1]?.text !== "new" ? "function" : js && t[i - 1]?.text === "function" ? "function" : "type";
    else if (capital && x.text.length === 1 && !cpp && !py && (x.role === "type" || x.role === "keyword" || prev === "extends" || prev === "implements")) x.role = "type";
    else if (call) x.role = "function";
    // a name right after another name: the first one is its type (`Edge e`, `pii p`)
    else if (cLike && t[i + 1]?.ident && t[i + 1].role !== "keyword" && lineOf[i] === lineOf[i + 1] && !(cpp && t[i - 1]?.text === "define")) x.role = "type";
    else x.role = "variable";
  });

  // 2. angle brackets that hold types are punctuation, not "less than"
  for (let i = 0, deep = 0; i < t.length; i++) {
    if (t[i].fixed) continue;
    const s = t[i].text;
    if (s === "<" && (isType(i - 1) || t[i - 1]?.text === "template" || t[i - 1]?.role === "function")) {
      // only if it closes before the statement ends
      let j = i + 1, d = 1;
      for (; j < t.length && d > 0 && !/^[;{]$/.test(t[j].text); j++) d += t[j].text === "<" ? 1 : t[j].text === ">" ? -1 : t[j].text === ">>" ? -2 : 0;
      if (d <= 0) {
        deep++;
        t[i].role = "punct";
      }
    } else if (deep && (s === ">" || s === ">>")) {
      t[i].role = "punct";
      deep = Math.max(0, deep - s.length);
    } else if (s === ";" || s === "{") deep = 0;
  }

  // 3. functions: where they are defined, and their parameters
  const typeBefore = (i: number) => {
    const p = t[i - 1];
    if (!p) return false;
    if (isType(i - 1) || (p.role === "punct" && (p.text === ">" || p.text === ">>"))) return true;
    if (p.text === "]") return lang === "java" || lang === "csharp";
    return /^(&|\*|&&)$/.test(p.text) && (isType(i - 2) || (t[i - 2]?.role === "punct" && />$/.test(t[i - 2].text)));
  };
  const params: { name: string; from: number; to: number }[] = [];
  t.forEach((x, i) => {
    if (x.fixed || x.text !== "(") return;
    const end = close.get(i);
    if (end === undefined) return;
    const f = t[i - 1];
    const before = t[i - 2]?.text ?? "";
    let after = end + 1;
    while (/^(const|override|noexcept|final|throws|mutable)$/.test(t[after]?.text ?? "") || (t[after - 1]?.text === "throws" && t[after]?.ident) || (t[after - 2]?.text === "throws" && is(after, ","))) after++;
    const body = is(after, "{") || is(after, "->") || (cpp && is(after, ":"));
    const lambda = cpp && is(i - 1, "]") && body;
    const arrow = ((js || lang === "csharp" || lang === "scala") && is(end + 1, "=>")) || (lang === "java" && is(end + 1, "->"));
    let def = false;
    if (f?.ident && f.role === "function") {
      if (cLike) {
        if (typeBefore(i - 1) || before === "auto" || before === "::") {
          def = body;
          // `vector<int> a(n);` makes a variable; `int f(int x);` announces a function
          const first = t[i + 1];
          if (!body && before !== "::") {
            if (end === i + 1 || isType(i + 1) || first?.text === "const") def = true;
            else f.role = "variable";
          }
        } else if (body && !cpp && is(end + 1, "{") && !is(i - 2, ".") && before !== "new") def = true;
      } else def = DEFINES.has(before) || (lang === "go" && before === ")" && t[(opener.get(i - 2) ?? 0) - 1]?.text === "func") || (js && is(end + 1, "{") && /^([{};]|async|static|get|set|)$/.test(before));
    } else if (f?.ident && f.role === "type" && body && cLike && !typeBefore(i - 1) && before !== "new" && before !== "return") def = true; // a constructor
    if (def && f) f.def = true;
    // `: n(n), t(4 * n)` after a constructor sets its fields
    if (def && cpp && is(after, ":"))
      for (let j = after + 1; j < t.length && !is(j, "{") && !is(j, ";"); j = (close.get(j) ?? j) + 1) if (t[j].ident && t[j].role === "function") t[j].role = "property";
    const receiver = lang === "go" && f?.text === "func"; // func (n *Node) Add(…)
    const maker = js && f?.text === "constructor";
    if (!def && !lambda && !arrow && !receiver && !maker) return;

    // the names in the list
    const names: string[] = [];
    for (let j = i + 1, d = 0; j < end; j++) {
      const s = t[j].text;
      if (/^[([{]$/.test(s)) d++;
      else if (/^[)\]}]$/.test(s)) d--;
      if (d || !t[j].ident || t[j].fixed || t[j].role === "keyword" || t[j].role === "primitive") continue;
      const ok = cLike && !arrow
        ? /^[,)=[]$/.test(t[j + 1].text) && (typeBefore(j) || is(j - 1, "]") || is(j - 1, ")"))
        : /^(\(|,|\*|\*\*|&|mut|\.|val|var|_)$/.test(t[j - 1].text) || (lang === "swift" && is(j + 1, ":"));
      if (ok) names.push(s);
    }
    // where they count: to the end of the body
    let to = end;
    if (py) {
      const at = lineOf[i], pad = (n: number) => /^\s*/.exec(out[n].map((w) => w.text).join(""))![0].length;
      while (to + 1 < t.length && (lineOf[to + 1] <= lineOf[end] || pad(lineOf[to + 1]) > pad(at))) to++;
    } else {
      let b = end + 1;
      while (b < t.length && !/^[{;]$/.test(t[b].text) && lineOf[b] <= lineOf[end] + 6) b++;
      if (is(b, "{")) to = close.get(b) ?? t.length - 1;
      else if (arrow) while (to + 1 < t.length && lineOf[to + 1] === lineOf[end]) to++;
    }
    for (const name of names) params.push({ name, from: i, to });
  });
  for (const { name, from, to } of params)
    for (let i = from; i <= to; i++) {
      const x = t[i];
      if (x.text === name && x.ident && !x.fixed && (x.role === "variable" || (x.role === "type" && !types.has(name) && !/^[A-Z]/.test(name)))) x.role = "param";
    }
  return out;
}
