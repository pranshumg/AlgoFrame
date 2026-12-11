// Problem cards: types, link parsing and colours. Shared by the browser and the /api/problem route.

export type Platform = "cf" | "lc" | "other";
export type Difficulty = "Easy" | "Medium" | "Hard";

export type ProblemCard = {
  enabled: boolean;
  url: string;
  platform: Platform;
  /** "1843D" for Codeforces, "1" for LeetCode #1 */
  code: string;
  name: string;
  /** Codeforces rating (800–3500), 0 if unknown */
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
  | { platform: "lc"; slug: string; cn: boolean };

/** Understands the common Codeforces and LeetCode problem URLs. */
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

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy: "#00b8a3",
  Medium: "#ffc01e",
  Hard: "#ff375f",
};


/** The card's main colour: rating colour on Codeforces, difficulty colour on LeetCode. */
export function cardColor(p: ProblemCard): string {
  if (p.platform === "lc" && p.difficulty) return DIFFICULTY_COLOR[p.difficulty];
  if (p.rating) return ratingColor(p.rating);
  return "#8f6dff";
}

export const PLATFORM_LABEL: Record<Platform, string> = { cf: "Codeforces", lc: "LeetCode", other: "Problem" };

/** Ask our API route for a problem's details. */
export async function lookupProblem(url: string): Promise<Partial<ProblemCard>> {
  const r = await fetch(`/api/problem?url=${encodeURIComponent(url)}`);
  const data = (await r.json().catch(() => ({}))) as Partial<ProblemCard> & { error?: string };
  if (!r.ok || data.error) throw new Error(data.error || "Couldn't look up that problem.");
  return data;
}
