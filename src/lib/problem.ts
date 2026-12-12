// Problem cards: types, link parsing and colours. Shared by the browser and the /api/problem route.

export type Platform = "cf" | "lc" | "ac" | "cc" | "other";
export type Difficulty = "Easy" | "Medium" | "Hard";

export type ProblemCard = {
  enabled: boolean;
  url: string;
  platform: Platform;
  /** "1843D" on Codeforces, "1" for LeetCode #1, "ABC300 A" on AtCoder, "FLOW001" on CodeChef */
  code: string;
  name: string;
  /** Codeforces rating, AtCoder difficulty or CodeChef difficulty rating; 0 if unknown */
  rating: number;
  /** LeetCode difficulty */
  difficulty: Difficulty | "";
  tags: string[];
};

export const EMPTY_PROBLEM: ProblemCard = {
  enabled: false,
  url: "",
  platform: "cf",
  code: "",
  name: "",
  rating: 0,
  difficulty: "",
  tags: [],
};

export type ParsedLink =
  | { platform: "cf"; contestId: number; index: string; gym: boolean }
  | { platform: "lc"; slug: string; cn: boolean }
  | { platform: "ac"; contest: string; task: string }
  | { platform: "cc"; code: string; contest: string | null };

export const PLATFORMS: Platform[] = ["cf", "lc", "ac", "cc", "other"];

/** "abc300_a" → "ABC300 A" (falls back to the raw id in capitals). */
export function atcoderCode(task: string): string {
  const m = /^([a-z]+\d+)_([a-z]\d*)$/i.exec(task);
  return m ? `${m[1].toUpperCase()} ${m[2].toUpperCase()}` : task.toUpperCase();
}

/** Understands the common Codeforces, LeetCode, AtCoder and CodeChef problem URLs. */
export function parseProblemUrl(input: string): ParsedLink | null {
  const raw = input.trim();
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);

  if (/^(m[1-3]\.)?codeforces\.(com|ml|net)$/.test(host) || host === "codeforces.com") {
    // /contest/1843/problem/D, /problemset/problem/1843/D, /gym/104000/problem/A
    const [a, b, c, d] = parts;
    if ((a === "contest" || a === "gym") && c === "problem" && /^\d+$/.test(b) && d)
      return { platform: "cf", contestId: Number(b), index: d.toUpperCase(), gym: a === "gym" };
    if (a === "problemset" && b === "problem" && /^\d+$/.test(c) && d)
      return { platform: "cf", contestId: Number(c), index: d.toUpperCase(), gym: false };
    return null;
  }
  if (host === "leetcode.com" || host === "leetcode.cn") {
    const i = parts.indexOf("problems");
    if (i >= 0 && parts[i + 1]) return { platform: "lc", slug: parts[i + 1].toLowerCase(), cn: host.endsWith(".cn") };
    return null;
  }
  if (host === "atcoder.jp") {
    // /contests/abc300/tasks/abc300_a
    const [a, b, c, d] = parts;
    if (a === "contests" && b && c === "tasks" && d && /^[a-z0-9_-]+$/i.test(d))
      return { platform: "ac", contest: b.toLowerCase(), task: d.toLowerCase() };
    return null;
  }
  if (host === "codechef.com") {
    // /problems/FLOW001, /START100A/problems/ABC, /practice/course/…/problems/XYZ
    const i = parts.indexOf("problems");
    const code = i >= 0 ? parts[i + 1] : undefined;
    if (!code || !/^[A-Z0-9_]{2,30}$/i.test(code)) return null;
    const before = i > 0 ? parts[i - 1] : null;
    const contest = before && /^[A-Z0-9]{3,30}$/i.test(before) && before.toLowerCase() !== "practice" ? before.toUpperCase() : null;
    return { platform: "cc", code: code.toUpperCase(), contest };
  }
  return null;
}

// ---------- colours ----------

/** Codeforces rank colours by rating. */
export function ratingColor(r: number): string {
  if (!r) return "#9aa0ab";
  if (r < 1200) return "#9aa0ab"; // newbie
  if (r < 1400) return "#3ee68a"; // pupil
  if (r < 1600) return "#2fd6d0"; // specialist
  if (r < 1900) return "#5b8dff"; // expert
  if (r < 2100) return "#b06bff"; // candidate master
  if (r < 2400) return "#ff9a3c"; // master
  return "#ff4d5e"; // grandmaster
}

/** AtCoder colours by difficulty (the AtCoder Problems scale). */
export function atcoderColor(d: number): string {
  if (d < 400) return "#9aa0ab"; // grey
  if (d < 800) return "#b0763f"; // brown
  if (d < 1200) return "#3ee68a"; // green
  if (d < 1600) return "#2fd6d0"; // cyan
  if (d < 2000) return "#5b8dff"; // blue
  if (d < 2400) return "#e8d53a"; // yellow
  if (d < 2800) return "#ff9a3c"; // orange
  return "#ff4d5e"; // red
}

/** CodeChef star colours by rating. */
export function codechefColor(r: number): string {
  if (r < 1400) return "#9aa0ab"; // 1★
  if (r < 1600) return "#3ee68a"; // 2★
  if (r < 1800) return "#5b8dff"; // 3★
  if (r < 2000) return "#b06bff"; // 4★
  if (r < 2200) return "#e8d53a"; // 5★
  if (r < 2500) return "#ff9a3c"; // 6★
  return "#ff4d5e"; // 7★
}

/** CodeChef stars for a rating (1–7). */
export function codechefStars(r: number): number {
  return r < 1400 ? 1 : r < 1600 ? 2 : r < 1800 ? 3 : r < 2000 ? 4 : r < 2200 ? 5 : r < 2500 ? 6 : 7;
}

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy: "#00b8a3",
  Medium: "#ffc01e",
  Hard: "#ff375f",
};


/** The card's main colour, in each site's own colour scale. */
export function cardColor(p: ProblemCard): string {
  if (p.platform === "lc" && p.difficulty) return DIFFICULTY_COLOR[p.difficulty];
  if (p.rating && p.platform === "ac") return atcoderColor(p.rating);
  if (p.rating && p.platform === "cc") return codechefColor(p.rating);
  if (p.rating) return ratingColor(p.rating);
  return "#8f6dff";
}

/** What the pill on the card says: "rating 1700", "Medium", "difficulty 1234", "3★ · 1650". */
export function ratingLabel(p: ProblemCard): string {
  if (p.platform === "lc") return p.difficulty || "";
  if (!p.rating) return "";
  if (p.platform === "ac") return `difficulty ${p.rating}`;
  if (p.platform === "cc") return `${codechefStars(p.rating)}★ · ${p.rating}`;
  return `rating ${p.rating}`;
}

export const PLATFORM_LABEL: Record<Platform, string> = {
  cf: "Codeforces",
  lc: "LeetCode",
  ac: "AtCoder",
  cc: "CodeChef",
  other: "Problem",
};

/** Ask our API route for a problem's details. */
export async function lookupProblem(url: string): Promise<Partial<ProblemCard>> {
  const r = await fetch(`/api/problem?url=${encodeURIComponent(url)}`);
  const data = (await r.json().catch(() => ({}))) as Partial<ProblemCard> & { error?: string };
  if (!r.ok || data.error) throw new Error(data.error || "Couldn't look up that problem.");
  return data;
}
