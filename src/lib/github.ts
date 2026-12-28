// Opens a README straight from GitHub. The browser asks GitHub itself, so nothing goes through this site.

/** `slug` is the link without the github.com part. `file` is "branch/path/to/file.md", `dir` is "branch/path". */
export type RepoLink = { slug: string; repo: string; file?: string; dir?: string };

/** Reads a link to a repo, a folder in it or one file. Null if it's something else. */
export function parseRepoLink(input: string): RepoLink | null {
  let s = input.trim().replace(/^https?:\/\//i, "").replace(/[?#].*$/, "");
  try {
    s = decodeURIComponent(s);
  } catch {
    // a lone % in the name: use it as it is
  }
  const raw = /^raw\.githubusercontent\.com\//i.test(s);
  const parts = s.replace(/^(?:(?:www\.)?github\.com|raw\.githubusercontent\.com)\//i, "").split("/").filter(Boolean);
  const [owner = "", name = "", kind, ...rest] = parts;
  const repoName = name.replace(/\.git$/i, "");
  if (!/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(owner) || !/^[\w.-]+$/.test(repoName) || /^\.*$/.test(repoName) || parts.includes("..")) return null;
  const repo = `${owner}/${repoName}`;
  if (raw) {
    const file = parts.slice(2).join("/");
    return parts.length > 3 ? { slug: `${repo}/blob/${file}`, repo, file } : null;
  }
  const path = rest.join("/");
  if (/^(blob|raw|edit)$/.test(kind ?? "") && rest.length > 1) return { slug: `${repo}/blob/${path}`, repo, file: path };
  if (kind === "tree" && path) return { slug: `${repo}/tree/${path}`, repo, dir: path };
  return { slug: repo, repo }; // the front page, or its issues, releases and so on
}

const encode = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** Stands in for the slug of a file that VS Code sent. No repo is called this: they all have a "/". */
export const VSCODE = "vscode";

/** The address of the Markdown page with this repo, or the file from VS Code, open. */
export const repoPath = (slug: string | null) => (!slug ? "/markdown" : slug === VSCODE ? `/markdown?from=${VSCODE}` : `/markdown?repo=${encode(slug)}`);

async function get(url: string): Promise<Response | null> {
  let r: Response;
  try {
    r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error("Couldn't reach GitHub. Try again.");
  }
  if (r.status === 404) return null;
  if (r.status === 403 || r.status === 429) throw new Error("GitHub is busy right now. Try again in a few minutes.");
  if (!r.ok) throw new Error("GitHub couldn't open that. Try again.");
  return r;
}

/** Downloads what the link points at. The message of an error is meant to be shown. */
export async function fetchMarkdown(link: RepoLink): Promise<{ name: string; text: string }> {
  const base = `https://raw.githubusercontent.com/${link.repo}/`;
  if (link.file) {
    const r = await get(base + encode(link.file));
    if (!r) throw new Error("Couldn't find that file. Is the repo public?");
    return { name: link.file.split("/").pop()!, text: await r.text() };
  }
  const dir = link.dir ?? "HEAD";
  const r = await get(`${base}${encode(dir)}/README.md`);
  if (r) return { name: "README.md", text: await r.text() };
  // It may be called readme.md or live in docs/. GitHub knows, but only answers 60 times an hour.
  const [ref, ...sub] = dir.split("/");
  const found = await get(`https://api.github.com/repos/${link.repo}/readme${sub.length ? `/${encode(sub.join("/"))}` : ""}${link.dir ? `?ref=${encodeURIComponent(ref)}` : ""}`);
  if (!found) throw new Error("Couldn't find a README there. Is the repo public?");
  const { name, download_url: url } = (await found.json()) as { name: string; download_url: string };
  if (!/\.(md|markdown|mdx)$/i.test(name)) throw new Error("That repo's README isn't a Markdown file.");
  const file = await get(url);
  if (!file) throw new Error("Couldn't find a README there. Is the repo public?");
  return { name, text: await file.text() };
}
