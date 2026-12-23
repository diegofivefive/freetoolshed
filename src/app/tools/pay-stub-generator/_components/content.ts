import type { ToolGuideSection } from "@/components/shared/tool-guide";
import type { DocumentToolContent } from "@/components/shared/document/document-tool-page";

export const CONTENT: DocumentToolContent = {
  slug: "pay-stub-generator",
  title: "Free pay stub generator",
  description: "Make pay stubs with earnings, deductions and year-to-date totals, and a live PDF preview.",
  intro: "Record what an employee was paid and download a clear pay stub, with the finished PDF shown beside the form.",
  summary:
    "Made for small employers who pay people and need to give them a record. It adds up hours, overtime, salary and deductions, and carries the year to date into the next period. You supply the tax amounts: it does not work out withholding.",
  features: [
    { title: "Hourly or salary", body: "Hours times rate with overtime at time and a half, or a yearly salary split over the pay periods." },
    { title: "Year to date that keeps up", body: "Change an amount and its yearly total moves with it. Next period carries the totals forward and restarts them in a new year." },
    { title: "Saved employees", body: "Keep each person's details and usual deductions, then fill a new stub with one click." },
    { title: "Letter or A4", body: "Three templates on either paper size. Put every stub in your history into one PDF for printing." },
  ],
  howToTitle: "How to make a pay stub",
  steps: [
    { title: "Enter who is paid", desc: "Add the employer and the employee. Save both to skip this next time." },
    { title: "Set the pay period", desc: "Choose how often you pay and the first day. The last day fills in." },
    { title: "Add pay and deductions", desc: "Enter hours and rate, or a salary, then the taxes and deductions from your payroll records." },
    { title: "Check and download", desc: "Compare the net pay with what was paid, then download or print. A copy stays in history." },
  ],
  limits: [
    "It does not calculate tax withholding, file taxes or pay anyone. Take tax amounts from your payroll records, a tax table or an accountant.",
    "A percentage is a plain share of gross pay. It does not know about wage limits, pre-tax benefits or tax brackets.",
    "Some places set what a pay stub must show, such as leave balances or the employer's registration. Check your local rules.",
    "Pay stubs and employees are kept in this browser only. Do not save them on a shared computer, and export a backup of what you need.",
    "PDF text covers Western European letters. Other scripts print as question marks.",
  ],
  faqs: [
    { q: "Who is this for?", a: "Employers, including household employers, who need a written record of pay that was really paid. Using an invented pay stub to get a loan, a lease or benefits is fraud." },
    { q: "Does it calculate taxes?", a: "No. You enter each tax. You can set a deduction as a percentage of gross pay, and Social Security and Medicare start at 6.2% and 1.45%, but the result ignores wage limits and pre-tax benefits and needs checking." },
    { q: "How does year to date work?", a: "Enter the total so far, including this period, once. After that, changing the current amount moves the total by the same difference, and Next period adds the new period. When the pay date moves into a new year the totals start again." },
    { q: "What does Next period do?", a: "It moves the dates to the following pay period, keeps the hours, rates and deductions, and adds them to the year to date. Then you change what is different." },
    { q: "Is employee information uploaded?", a: "No. The PDF is made on your device and everything is stored in this browser. Only the last four digits of a Social Security number are ever asked for, and you can leave them off." },
    { q: "Can I print stubs for several employees at once?", a: "Yes. Save each stub to history, then choose All in one PDF there. Every stub starts on its own page." },
  ],
};

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  { title: "Set up once", content: "Save as my defaults keeps the employer, logo, currency and design. Save employee keeps a person's details and deductions." },
  { title: "Enter pay", content: "Regular hourly pay and overtime are hours times rate. Bonus, commission, tips and other pay are plain amounts.", steps: ["Choose Hourly or Salary", "Enter hours and rate, or the yearly salary", "Add overtime, a bonus or other pay as its own row"] },
  { title: "Enter deductions", content: "Usual US deductions adds the common rows. Type an amount from your records, or a percentage that follows gross pay. Typing an amount turns the percentage off." },
  { title: "Work with rows", content: "Press Enter in a row to add one below it. Drag the handle, or focus it and use the up and down arrow keys, to change the order." },
  { title: "Move to the next period", content: "Next period moves the dates on, keeps the amounts and adds them to the year to date. In History, the copy button does the same for a saved stub." },
  { title: "Print several stubs", content: "In History, All in one PDF puts every saved stub into one file. Export backup saves them as data you can import on another computer." },
];
