import { TWO_COLUMN_TEMPLATES } from "./constants";
import { resumeToText } from "./export-text";
import { buildOutline } from "./outline";
import type { ResumeData } from "./types";

/** Words that say nothing about a job. */
const STOP_WORDS = new Set([
  "a", "wanted", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "is",
  "was", "are", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "will", "would",
  "could", "should", "may", "might", "shall", "can", "need", "must", "this", "that", "these", "those", "it",
  "its", "we", "our", "you", "your", "they", "their", "them", "he", "she", "his", "her", "who", "which",
  "what", "when", "where", "how", "why", "all", "each", "every", "both", "few", "more", "most", "other",
  "some", "such", "no", "not", "only", "own", "same", "so", "than", "too", "very", "just", "about", "above",
  "after", "again", "also", "any", "because", "before", "between", "during", "if", "into", "over", "through",
  "under", "until", "up", "while", "able", "across", "along", "already", "among", "around", "become", "either",
  "etc", "get", "got", "include", "including", "like", "make", "making", "many", "much", "new", "per", "well",
  "within", "without", "work", "working", "using", "use", "used", "ensure", "strong", "preferred", "required",
  "plus", "ideal", "looking", "join", "team", "role", "position", "candidate", "company", "opportunity",
  "responsibilities", "qualifications", "requirements", "minimum", "experience", "years", "year", "month",
  "day", "time", "based", "related", "am", "us", "me", "my", "here", "there", "re", "ll", "ve", "don", "via",
  "e.g", "i.e", "apply", "applicant", "applicants", "applying", "job", "jobs", "employer", "employment",
  "salary", "benefits", "please", "help", "helping", "day-to-day", "ability", "skills", "skill", "knowledge",
  "excellent", "great", "good", "part", "full", "one", "two", "three", "first", "next", "days", "months",
  "week", "weeks", "hour", "hours", "want", "love", "seeking", "hiring", "offer", "offers", "provide",
  "providing", "includes", "must-have",
]);

/** Terms counted as one, written without hyphens or slashes. */
const COMPOUND_TERMS = [
  "machine learning", "deep learning", "natural language processing",
  "computer vision", "data science", "data engineering", "data analysis",
  "project management", "product management", "software engineering",
  "full stack", "front end", "back end", "ci cd",
  "version control", "unit testing", "integration testing",
  "object oriented", "functional programming", "test driven",
  "agile methodology", "scrum master", "user experience", "user interface",
  "graphic design", "quality assurance", "business intelligence",
  "supply chain", "customer service", "account management",
  "financial analysis", "risk management", "cloud computing",
  "distributed systems", "real time", "cross functional",
  "stakeholder management", "problem solving", "critical thinking",
  "communication skills", "team leadership",
  "rest api", "restful api", "web services", "microservices",
  "react native", "vue js", "next js", "node js", "ruby on rails",
  "spring boot", "asp net", "dot net",
  "amazon web services", "google cloud", "microsoft azure",
  "power bi", "google analytics", "adobe creative suite",
];

export interface AtsKeyword {
  keyword: string;
  /** How often the job ad uses it. */
  frequency: number;
}

export interface AtsResult {
  /** Share of the ad's keywords that are also in the resume, 0 to 100. */
  score: number;
  matched: AtsKeyword[];
  missing: AtsKeyword[];
}

const MAX_KEYWORDS = 40;

/** Lowercase words separated by single spaces. Keeps C++, C#, .NET and Node.js whole. */
const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\u2019']s\b/g, "")
    .replace(/[^\p{L}\p{N}\p{M}+#.]+/gu, " ")
    .split(" ")
    .map((word) => word.replace(/\.+$/, "").replace(/^\.+(?!net$)/, "").replace(/^[+#]+/, ""))
    .filter(Boolean)
    .join(" ");

/** So that "manager" matches "managers" and "company" matches "companies". */
const singular = (word: string): string => {
  if (word.length < 4 || /(ss|is|us)$/.test(word)) return word;
  return word.endsWith("ies") ? `${word.slice(0, -3)}y` : word.replace(/s$/, "");
};
const forMatching = (text: string): string => ` ${normalize(text).split(" ").map(singular).join(" ")} `;

/** The words a job ad uses most, without filler. */
export function extractKeywords(jobDescription: string): AtsKeyword[] {
  let text = ` ${normalize(jobDescription)} `;
  const counts = new Map<string, AtsKeyword>();
  for (const term of COMPOUND_TERMS) {
    const parts = text.split(` ${term} `);
    if (parts.length < 2) continue;
    counts.set(term, { keyword: term, frequency: parts.length - 1 });
    // Its words are only counted again where they stand alone.
    text = parts.join(" | ");
  }
  for (const word of text.split(" ")) {
    // "R" is the one language with a single letter.
    if (word.length < 2 && word !== "r") continue;
    if (STOP_WORDS.has(word) || /^[\d.+#]+[a-z]?$/.test(word)) continue;
    const key = singular(word);
    const found = counts.get(key);
    if (found) found.frequency += 1;
    else counts.set(key, { keyword: word, frequency: 1 });
  }
  return [...counts.values()].sort((a, b) => b.frequency - a.frequency).slice(0, MAX_KEYWORDS);
}

/** Compare a job ad with everything printed on the resume. */
export function checkAtsMatch(data: ResumeData, jobDescription: string): AtsResult {
  const text = forMatching(resumeToText(data));
  const matched: AtsKeyword[] = [];
  const missing: AtsKeyword[] = [];
  for (const entry of extractKeywords(jobDescription)) {
    (text.includes(forMatching(entry.keyword)) ? matched : missing).push(entry);
  }
  const total = matched.length + missing.length;
  return { score: total > 0 ? Math.round((matched.length / total) * 100) : 0, matched, missing };
}

export interface AtsCheck {
  ok: boolean;
  text: string;
}

/** Things that commonly trip up software that reads resumes. */
export function checkReadability(data: ResumeData): AtsCheck[] {
  const { personalInfo, sections, settings } = data;
  const { blocks } = buildOutline(data);
  const jobs = sections.flatMap((section) =>
    section.type === "experience" && section.visible ? section.items.filter((item) => item.title.trim() || item.company.trim()) : [],
  );
  const undated = jobs.filter((job) => !job.startDate).length;
  const check = (ok: boolean, good: string, bad: string): AtsCheck => ({ ok, text: ok ? good : bad });
  return [
    check(
      Boolean(personalInfo.email.trim() && personalInfo.phone.trim()),
      "Email and phone are filled in.",
      "Add both an email address and a phone number.",
    ),
    check(
      !TWO_COLUMN_TEMPLATES.has(settings.template),
      "The template is read from top to bottom in one column.",
      "This template has two columns, which some software reads in the wrong order. Pick a one-column template, or send the Word file.",
    ),
    check(jobs.length > 0, "There is a work experience section.", "Add at least one job under Work experience."),
    ...(jobs.length > 0
      ? [
          check(
            undated === 0,
            "Every job has a start date.",
            undated === 1 ? "One job has no start date." : `${undated} jobs have no start date.`,
          ),
        ]
      : []),
    check(
      blocks.some((block) => block.type === "skills"),
      "There is a skills section.",
      "Add a skills section and name the tools and methods you use.",
    ),
  ];
}
