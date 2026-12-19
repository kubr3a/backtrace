"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  BookOpen,
  GraduationCap,
  NotebookPen,
  HeartHandshake,
  Upload,
  CalendarDays,
  ExternalLink,
} from "lucide-react";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Search History", icon: Search },
  { href: "/courses", label: "My Courses", icon: BookOpen },
  { href: "/studio", label: "Learning Studio", icon: GraduationCap },
  { href: "/notes", label: "My Notes", icon: NotebookPen },
  { href: "/exams", label: "Exam Calendar", icon: CalendarDays },
  { href: "/give-back", label: "Give Back", icon: HeartHandshake },
];

export function TopBar({ notionUrl }: { notionUrl: string | null }) {
  const pathname = usePathname();
  return (
    <div>
      <div className="flex items-end gap-1.5 px-4 pt-3 bg-[#d6c3f0] border-b-[3px] border-frame">
        <Link href="/" className="flex items-center gap-2 pr-3 pb-1.5 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/logo.png"
            alt=""
            className="h-10 w-10"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/stack404-logo.png" alt="stack404" className="h-9 w-auto" />
        </Link>
        {nav.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              className={`shrink-0 flex items-center gap-1.5 px-3 xl:px-3.5 text-sm font-bold rounded-t-2xl border-[3px] border-frame transition-colors ${
                active
                  ? "py-2 -mb-[3px] border-b-0 bg-[#fffdfb] text-plum"
                  : "py-1.5 mb-0 bg-[#e4d5f6] text-plum hover:bg-[#ecdffa] hover:text-plum"
              }`}
            >
              <Icon size={14} />
              <span className={active ? "" : "hidden xl:inline"}>{label}</span>
            </Link>
          );
        })}
        {notionUrl && (
          <a
            href={notionUrl}
            target="_blank"
            rel="noreferrer"
            title="Open in Notion"
            className="shrink-0 flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 text-sm font-bold rounded-t-2xl border-[3px] border-frame bg-[#e4d5f6] text-plum hover:bg-[#ecdffa]"
          >
            <ExternalLink size={14} />
            <span className="hidden xl:inline">Open in Notion</span>
          </a>
        )}
        <Link
          href="/import"
          className="ml-auto mb-1.5 shrink-0 flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1 text-sm font-bold text-white hover:opacity-90"
        >
          <Upload size={14} />
          <span className="hidden lg:inline">Import Chats</span>
        </Link>
      </div>
    </div>
  );
}
