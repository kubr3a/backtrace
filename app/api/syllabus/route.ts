import { NextRequest, NextResponse } from "next/server";
import { importSyllabus, SYLLABUS_TYPES } from "@/lib/syllabus";

const MAX_BYTES = 20 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const mediaType = SYLLABUS_TYPES[ext];
    if (!mediaType) {
      return NextResponse.json(
        { error: "Syllabus must be a PDF or an image (PNG, JPG, WEBP)." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File is too large (max 20 MB)." }, { status: 400 });
    }
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const result = await importSyllabus({ mediaType, base64 });
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Syllabus import failed" },
      { status: 500 }
    );
  }
}
