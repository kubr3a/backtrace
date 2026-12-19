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
} from "lucide-react";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Search History", icon: Search },
  { href: "/courses", label: "My Courses", icon: BookOpen },
  { href: "/studio", label: "Learning Studio", icon: GraduationCap },
  { href: "/notes", label: "My Notes", icon: NotebookPen },
  { href: "/give-back", label: "Give Back", icon: HeartHandshake },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-60 shrink-0 border-r border-line bg-surface/70 px-4 py-6 flex flex-col gap-1 sticky top-0 h-screen">
      <div className="px-3 pb-6 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/cats/listen.jpg" alt="" className="h-10 w-10 rounded-full object-cover border-2 border-accent-soft" />
        <div>
          <div className="text-lg font-bold tracking-tight text-ink leading-none">backtrace</div>
          <div className="text-xs text-ink-soft mt-1">Learn. Explain. Give Back.</div>
        </div>
      </div>
      {nav.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
              active
                ? "bg-accent-soft text-accent font-medium"
                : "text-ink-soft hover:bg-accent-soft/50 hover:text-ink"
            }`}
          >
            <Icon size={16} />
            {label}
          </Link>
        );
      })}
      <div className="mt-auto">
        <Link
          href="/import"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm bg-accent text-white hover:opacity-90 transition-opacity justify-center font-medium"
        >
          <Upload size={15} />
          Import Chats
        </Link>
      </div>
    </aside>
  );
}
