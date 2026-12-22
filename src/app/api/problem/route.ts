// GET /api/problem?url=<Codeforces, LeetCode, AtCoder or CodeChef problem link>
// Looks up the problem's name, rating/difficulty and tags. Runs on the server because these
// sites don't allow browser requests from other sites. Results are cached for a day.
//
// Sources: Codeforces API · LeetCode GraphQL · the AtCoder task page (name) plus AtCoder
// Problems' difficulty estimates (kenkoooo.com) · CodeChef's problem JSON.

import { NextResponse } from "next/server";
import { atcoderCode, parseProblemUrl, PLATFORM_LABEL, type ProblemCard } from "@/lib/problem";

export const runtime = "nodejs";

type CfProblem = { contestId?: number; index: string; name: string; rating?: number; tags: string[] };

const UA = "AlgoFrame/0.1 (+https://algoframe.pranshumg.dev; problem card lookup)";
const CACHE = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" };

/** An error whose message is meant for the person using the site. */
class LookupError extends Error {}

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, {
    ...init,
    headers: { "User-Agent": UA, Accept: "application/json", ...(init?.headers ?? {}) },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function codeforces(contestId: number, index: string, gym: boolean): Promise<Partial<ProblemCard>> {
  const shape = (p: CfProblem): Partial<ProblemCard> => ({
    platform: "cf",
    code: `${contestId}${p.index}`,
    name: p.name,
    rating: p.rating ?? 0,
    difficulty: "",
    tags: (p.tags ?? []).filter((t) => !t.startsWith("*")),
  });
  // 1. The contest's problem list (small, and works for most contests).
  try {
    const d = await getJson(
      `https://codeforces.com/api/contest.standings?contestId=${contestId}&from=1&count=1&showUnofficial=false`,
    );
    if (d.status === "OK") {
      const p = (d.result.problems as CfProblem[]).find((x) => x.index.toUpperCase() === index);
      if (p) return shape(p);
    }
  } catch {
    /* fall through */
  }
  if (gym) throw new LookupError("Gym problems can't be looked up. Fill in the details by hand.");
  // 2. The whole problemset (bigger, cached by the server for a day).
  const all = await getJson("https://codeforces.com/api/problemset.problems");
  if (all.status !== "OK") throw new LookupError("Codeforces didn't answer. Try again in a minute.");
  const p = (all.result.problems as CfProblem[]).find((x) => x.contestId === contestId && x.index.toUpperCase() === index);
  if (!p) throw new LookupError(`Couldn't find problem ${contestId}${index} on Codeforces.`);
  return shape(p);
}

async function leetcode(slug: string, cn: boolean): Promise<Partial<ProblemCard>> {
  const host = cn ? "https://leetcode.cn" : "https://leetcode.com";
  const query = `query q($titleSlug: String!) { question(titleSlug: $titleSlug) { questionFrontendId title difficulty topicTags { name } } }`;
  const d = await getJson(`${host}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: `${host}/problems/${slug}/`, Origin: host },
    body: JSON.stringify({ query, variables: { titleSlug: slug } }),
  });
  const q = d?.data?.question;
  if (!q) throw new LookupError("Couldn't find that problem on LeetCode.");
  const difficulty = ["Easy", "Medium", "Hard"].includes(q.difficulty) ? q.difficulty : "";
  return {
    platform: "lc",
    code: String(q.questionFrontendId ?? ""),
    name: q.title,
    rating: 0,
    difficulty,
    tags: (q.topicTags ?? []).map((t: { name: string }) => t.name),
  };
}

async function getText(url: string) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(9000),
  });
  if (r.status === 404) throw new Error("not found");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .trim();

/** AtCoder Problems shows low difficulties squashed toward 0 so they stay positive. */
const clipDifficulty = (d: number) => Math.round(d >= 400 ? d : 400 / Math.exp(1 - d / 400));

async function atcoder(contest: string, task: string): Promise<Partial<ProblemCard>> {
  // Name: the task page's <title> looks like "A - Five Integers" (English page).
  let name = "";
  try {
    const html = await getText(`https://atcoder.jp/contests/${contest}/tasks/${task}?lang=en`);
    const m = /<title>\s*([\s\S]*?)\s*<\/title>/i.exec(html);
    if (m) name = decode(m[1]).replace(/^[A-Z][0-9]*\s*-\s*/, "").replace(/\s*\|\s*AtCoder\s*$/i, "");
  } catch (e) {
    if (e instanceof Error && e.message === "not found") throw new LookupError("Couldn't find that problem on AtCoder.");
    throw e;
  }
  // Difficulty: optional, from AtCoder Problems' estimates.
  let rating = 0;
  try {
    const models = (await getJson("https://kenkoooo.com/atcoder/resources/problem-models.json")) as Record<string, { difficulty?: number }>;
    const d = models[task]?.difficulty;
    if (typeof d === "number") rating = clipDifficulty(d);
  } catch {
    /* no difficulty: the card still works */
  }
  return { platform: "ac", code: atcoderCode(task), name, rating, difficulty: "", tags: [] };
}

type CcProblem = {
  status?: string;
  problem_code?: string;
  problem_name?: string;
  difficulty_rating?: string | number;
  user_tags?: string[];
  computed_tags?: string[];
};

async function codechef(code: string, contest: string | null): Promise<Partial<ProblemCard>> {
  const tryContest = async (c: string) => {
    const d = (await getJson(`https://www.codechef.com/api/contests/${c}/problems/${code}`)) as CcProblem;
    return d?.status === "success" && d.problem_name ? d : null;
  };
  let d: CcProblem | null = null;
  for (const c of contest ? [contest, "PRACTICE"] : ["PRACTICE"]) {
    try {
      d = await tryContest(c);
    } catch {
      d = null;
    }
    if (d) break;
  }
  if (!d) throw new LookupError("Couldn't find that problem on CodeChef.");
  const rating = Math.max(0, Math.round(Number(d.difficulty_rating) || 0));
  const tags = [...(d.user_tags ?? []), ...(d.computed_tags ?? [])]
    .map((t) => String(t).trim())
    .filter((t, i, a) => t && a.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i)
    .slice(0, 6);
  return { platform: "cc", code: d.problem_code || code, name: decode(d.problem_name || ""), rating, difficulty: "", tags };
}

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  const link = parseProblemUrl(url);
  if (!link) return fail("Paste a Codeforces, LeetCode, AtCoder or CodeChef problem link.");
  try {
    const data =
      link.platform === "cf"
        ? await codeforces(link.contestId, link.index, link.gym)
        : link.platform === "lc"
          ? await leetcode(link.slug, link.cn)
          : link.platform === "ac"
            ? await atcoder(link.contest, link.task)
            : await codechef(link.code, link.contest);
    return NextResponse.json({ ...data, url }, { headers: CACHE });
  } catch (e) {
    const msg = e instanceof LookupError ? e.message : null; // anything else is technical
    const site = PLATFORM_LABEL[link.platform];
    return fail(msg ?? `Couldn't reach ${site}. Fill in the details by hand, or try again.`, 502);
  }
}
