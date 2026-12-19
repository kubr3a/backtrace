import { db } from "@/lib/db";
import { StudioClient } from "@/components/studio-client";

export const dynamic = "force-dynamic";

export default async function StudioPage() {
  const courses = await db.course.findMany({
    include: { topics: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <StudioClient
      courses={courses.map((c) => ({
        id: c.id,
        name: c.name,
        topics: c.topics.map((t) => ({ id: t.id, title: t.title })),
      }))}
    />
  );
}
