import type { Metadata } from "next";
import "./globals.css";
import { TopBar } from "@/components/topbar";
import { ExamAlert } from "@/components/exam-alert";
import { db } from "@/lib/db";
import { ALERT_WITHIN_DAYS } from "@/lib/exams";
import { notionConfigured, notionUrl } from "@/lib/notion";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "stack404",
  description: "Learn. Explain. Give Back.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + ALERT_WITHIN_DAYS + 1);
  const soon = await db.exam.findFirst({
    where: { kind: "EXAM", date: { gte: start, lt: end } },
    orderBy: { date: "asc" },
  });

  const notionHome = notionConfigured() ? notionUrl(process.env.NOTION_PARENT_PAGE_ID!) : null;

  return (
    <html lang="en">
      <body className="antialiased">
        <div className="p-4">
          <div className="cozy-window overflow-hidden min-h-[calc(100vh-2rem)]">
            <TopBar notionUrl={notionHome} />
            <main className="px-8 py-6 max-w-6xl mx-auto w-full">{children}</main>
          </div>
        </div>
        <ExamAlert
          exam={soon ? { id: soon.id, title: soon.title, date: soon.date.toISOString() } : null}
        />
      </body>
    </html>
  );
}
