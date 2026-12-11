// GET /api/problem?url=<Codeforces or LeetCode problem link>
// Looks up the problem's name, rating/difficulty and tags. Runs on the server because
// LeetCode doesn't allow browser requests from other sites. Results are cached for a day.

import { NextResponse } from "next/server";
import { parseProblemUrl, type ProblemCard } from "@/lib/problem";

export const runtime = "nodejs";

type CfProblem = { contestId?: number; index: string; name: string; rating?: number; tags: string[] };

const UA = "AlgoFrame/0.1 (+https://github.com/; problem card lookup)";
const CACHE = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" };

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
  if (gym) throw new Error("Gym problems can't be looked up. Fill in the details by hand.");
  // 2. The whole problemset (bigger, cached by the server for a day).
  const all = await getJson("https://codeforces.com/api/problemset.problems");
  if (all.status !== "OK") throw new Error("Codeforces didn't answer. Try again in a minute.");
  const p = (all.result.problems as CfProblem[]).find((x) => x.contestId === contestId && x.index.toUpperCase() === index);
  if (!p) throw new Error(`Couldn't find problem ${contestId}${index} on Codeforces.`);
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
  if (!q) throw new Error("Couldn't find that problem on LeetCode.");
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

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  const link = parseProblemUrl(url);
  if (!link) return fail("Paste a Codeforces or LeetCode problem link.");
  try {
    const data = link.platform === "cf" ? await codeforces(link.contestId, link.index, link.gym) : await leetcode(link.slug, link.cn);
    return NextResponse.json({ ...data, url }, { headers: CACHE });
  } catch (e) {
    const msg = e instanceof Error && !/^HTTP|fetch failed|aborted|timeout/i.test(e.message) ? e.message : null;
    const site = link.platform === "cf" ? "Codeforces" : "LeetCode";
    return fail(msg ?? `Couldn't reach ${site}. Fill in the details by hand, or try again.`, 502);
  }
}
