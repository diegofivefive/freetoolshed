"use client";

import { useMemo } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ProgressBar } from "@/components/shared/workspace";
import { AreaField } from "@/components/shared/document/fields";
import { checkReadability, type AtsKeyword, type AtsResult } from "@/lib/resume/ats-checker";
import type { ResumeData } from "@/lib/resume/types";

interface AtsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ResumeData;
  jobAd: string;
  onJobAdChange: (value: string) => void;
  /** Null until a job ad is pasted. */
  result: AtsResult | null;
}

function Keywords({ title, words }: { title: string; words: AtsKeyword[] }) {
  if (words.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <h4 className="font-medium">{title}</h4>
      <ul className="flex flex-wrap gap-1.5">
        {words.map(({ keyword, frequency }) => (
          <li key={keyword}>
            <Badge variant="outline">
              {keyword}
              {frequency > 1 && <span className="text-muted-foreground"> ×{frequency}</span>}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Compares the resume with a job ad, and checks what trips up hiring software. */
export function AtsSheet({ open, onOpenChange, data, jobAd, onJobAdChange, result }: AtsSheetProps) {
  const checks = useMemo(() => checkReadability(data), [data]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-[min(28rem,92vw)] data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>ATS check</SheetTitle>
          <SheetDescription>
            Applicant tracking systems read resumes for employers and search them for words from the job ad.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-1 pb-6 text-sm">
          <section aria-label="Match with a job ad" className="space-y-3">
            <AreaField
              id="job-ad"
              label="Job ad"
              hint="Stays in this tab. It is not saved or sent."
              placeholder="Paste the whole job ad"
              rows={6}
              className="max-h-56 min-h-32"
              value={jobAd}
              onChange={onJobAdChange}
            />
            {result && result.matched.length + result.missing.length > 0 && (
              <>
                <div className="space-y-1.5" role="status">
                  <p className="font-medium">
                    {result.matched.length} of {result.matched.length + result.missing.length} keywords are on your resume
                  </p>
                  <ProgressBar value={result.score / 100} label="Keywords found" />
                </div>
                <Keywords title="Missing" words={result.missing} />
                <Keywords title="Found" words={result.matched} />
                <p className="text-muted-foreground">
                  Add a missing word only where it is true. This counts words. It is not the score an employer&apos;s system gives.
                </p>
              </>
            )}
            {result && result.matched.length + result.missing.length === 0 && (
              <p className="text-muted-foreground">No keywords found. Paste more of the ad, including the requirements.</p>
            )}
          </section>
          <section className="space-y-2">
            <h3 className="font-medium">Easy to read by software</h3>
            <ul className="space-y-2">
              {checks.map(({ ok, text }) => (
                <li key={text} className="flex gap-2">
                  {ok ? (
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Good" />
                  ) : (
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Check this" />
                  )}
                  <span className="min-w-0">{text}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
