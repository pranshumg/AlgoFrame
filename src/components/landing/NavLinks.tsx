// The links of the navbar, shared by the site's bar and the studio's.

import Link from "next/link";

export type Page = "frames" | "scenes" | "markdown" | "vscode" | "studio";

export const PAGES: { id: Page; href: string; label: string; badge?: string }[] = [
  { id: "frames", href: "/frames", label: "Frames" },
  { id: "scenes", href: "/scenes", label: "Backgrounds", badge: "live" },
  { id: "markdown", href: "/markdown", label: "Markdown", badge: "new" },
  { id: "vscode", href: "/vscode", label: "VS Code" },
  { id: "studio", href: "/studio", label: "Studio" },
];

/** The two galleries can carry the studio's work there and back, as a share link. */
export const hrefOf = (p: { id: Page; href: string }, work?: string) =>
  work && (p.id === "frames" || p.id === "scenes") ? `${p.href}#s=${work}` : p.href;

export function NavBadge({ children }: { children: string }) {
  return (
    <b className="pix rounded-[4px] bg-[var(--ac)] px-1.5 py-1 text-[9px] uppercase leading-none tracking-[0.04em] text-[var(--ink)]">
      {children}
    </b>
  );
}

/** `tight`: the studio's bar holds its own buttons too, so the links take less room there. */
export function NavLinks({ active, work, tight }: { active?: Page; work?: string; tight?: boolean }) {
  return PAGES.map((p) => (
    <Link
      key={p.id}
      href={hrefOf(p, work)}
      aria-current={active === p.id ? "page" : undefined}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] py-2 font-[550] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)] ${
        tight ? "px-2.5 text-[14px] min-[1500px]:px-3" : "px-3 text-[15px] xl:px-4"
      } ${active === p.id ? "bg-[var(--panel-2)] text-[var(--text)]" : "text-[var(--nav)]"}`}
    >
      {p.label}
      {p.badge && (
        <span className={tight ? "hidden min-[1440px]:contents" : "contents"}>
          <NavBadge>{p.badge}</NavBadge>
        </span>
      )}
    </Link>
  ));
}
