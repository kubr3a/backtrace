"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Volume2, X } from "lucide-react";
import { daysLabel, daysUntil } from "@/lib/exams";

export const EXAM_SONG = "/audio/kanimiz-dondu.mp3";

export function ExamAlert({ exam }: { exam: { id: string; title: string; date: string } | null }) {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [dismissed, setDismissed] = useState(true);
  const [needsTap, setNeedsTap] = useState(false);
  const [hasSong, setHasSong] = useState(true);

  const dismissKey = exam ? `exam-alert-dismissed-${exam.id}-${new Date().toDateString()}` : "";
  const show = Boolean(exam) && pathname === "/" && !dismissed;

  useEffect(() => {
    if (!exam) return;
    setDismissed(Boolean(sessionStorage.getItem(dismissKey)));
  }, [exam, dismissKey]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (show) {
      audio.play().catch(() => setNeedsTap(true));
    } else {
      audio.pause();
    }
  }, [show]);

  function close() {
    sessionStorage.setItem(dismissKey, "1");
    setDismissed(true);
  }

  if (!exam) return null;
  const n = daysUntil(exam.date);

  return (
    <>
      <audio ref={audioRef} src={EXAM_SONG} preload="auto" loop onError={() => setHasSong(false)} />
      {show && (
        <div className="fixed bottom-4 right-4 z-50 w-72 cozy-card border-2 border-frame bg-warning-soft p-4 shadow-lg">
          <button
            onClick={close}
            aria-label="Close"
            className="absolute top-2 right-2 rounded-full bg-white/80 p-1 text-ink-soft hover:text-ink"
          >
            <X size={14} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/kanimiz-dondu.png"
            alt=""
            className="mx-auto mb-3 h-36 w-auto rounded-xl border-2 border-frame bg-white"
          />
          <div className="text-sm font-bold text-warning">Kanımız dondu! 🥶</div>
          <div className="text-sm text-ink mt-1">
            <span className="font-semibold">{exam.title}</span> is {daysLabel(n)}.
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Link
              href="/studio"
              onClick={close}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Start studying
            </Link>
            {needsTap && hasSong && (
              <button
                onClick={() => {
                  audioRef.current?.play();
                  setNeedsTap(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium hover:bg-accent-soft/60"
              >
                <Volume2 size={13} /> Play the song
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
