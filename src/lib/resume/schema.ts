import type { ResumeData } from "./types";

export interface ResumeProblem {
  /** id of the form control to focus. */
  fieldId: string;
  message: string;
}

export function validateResume({ personalInfo }: ResumeData): ResumeProblem[] {
  return personalInfo.name.trim() ? [] : [{ fieldId: "resume-name", message: "Add your name" }];
}
