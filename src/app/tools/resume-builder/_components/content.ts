import type { ToolGuideSection } from "@/components/shared/tool-guide";
import type { DocumentToolContent } from "@/components/shared/document/document-tool-page";

export const CONTENT: DocumentToolContent = {
  slug: "resume-builder",
  title: "Free resume builder",
  description: "Write a resume with a live PDF preview, 12 templates, an ATS keyword check, and PDF, Word and plain text export.",
  intro: "Write your resume beside the finished page, then download it as a PDF, a Word file or plain text.",
  summary:
    "Fill in your details once and switch between 12 templates without retyping. Drag sections into the order you want, watch the page count as you write, and compare the text with a job ad before you apply.",
  features: [
    { title: "The preview is the PDF", body: "What you see is the file you download, on US Letter or A4, with the page count kept up to date." },
    { title: "12 templates", body: "Nine keep everything in one column, which is the safest choice for hiring software. Three use a sidebar or two columns." },
    { title: "Job ad check", body: "Paste a job ad to see which of its keywords are missing from your resume, and what else could trip up the software." },
    { title: "PDF, Word and text", body: "Send the PDF, give a recruiter the Word file, or paste the plain text into an application form." },
  ],
  howToTitle: "How to make a resume",
  steps: [
    { title: "Add your details", desc: "Enter your name and contact details, then your jobs, education and skills. Press Enter in a bullet to start the next one." },
    { title: "Arrange the sections", desc: "Drag them into order, hide what this job does not need, and add others such as projects or certifications." },
    { title: "Pick a design", desc: "Open Design, choose a template, and set the color, font, margins and paper size." },
    { title: "Check and download", desc: "Compare it with the job ad in ATS check, then download the PDF. Save a copy in History for each job you apply to." },
  ],
  limits: [
    "The ATS check counts shared words. No tool can tell you how a particular employer's system will rank you.",
    "The Word file is a plain one-column version of the same content. It does not copy the PDF template.",
    "It cannot open an existing PDF or Word resume. You can paste text from one.",
    "Only the Modern and Creative templates print a photo.",
    "PDF text covers Western European letters. Other scripts print as question marks, but work in the Word and text files.",
    "Resumes are kept in this browser only. Export a backup before you clear site data or change computers.",
  ],
  faqs: [
    { q: "Which template is best for applicant tracking systems?", a: "Any of the one-column templates: Professional, Classic, Minimal, Compact, Bold, Elegant, Executive or Timeline. Technical also reads in order, with its headings in the margin. Modern, Creative and Columns place text side by side, which some systems read in the wrong order." },
    { q: "Is my resume uploaded?", a: "No. The files are made on your device and your resume is stored in this browser. The job ad you paste stays in the open tab and is not saved." },
    { q: "How long should a resume be?", a: "One page suits most people early in their career, and two pages are common with more experience. The page count is above the preview. To save space, try the Compact template, small text or narrow margins under Design." },
    { q: "Can I keep a version for each job?", a: "Yes. Open History, give the resume a name and save it. Change it for the next job and save it under another name." },
    { q: "Can I edit it in Word or Google Docs?", a: "Yes. Choose Word document under Other formats. It has real headings and bullets, so it is easy to change, but it looks plainer than the PDF." },
    { q: "Can I move my resume to another computer?", a: "Yes. In History, Export backup saves your resumes as a JSON file. Import that file in the other browser." },
  ],
};

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  { title: "Write the content", content: "Start with your name and contact details, then fill in the sections. Anything left empty is not printed.", steps: ["Press Enter in a bullet to add the next one", "Press Backspace in an empty bullet to remove it", "Paste a list of skills separated by commas to add them all"] },
  { title: "Format text", content: "Select text in a bullet or description and use the small toolbar, or press Ctrl or ⌘ with B for bold, I for italic and K for a link." },
  { title: "Arrange sections", content: "Drag a section by its handle, use the arrow buttons, or focus the handle and press the up and down arrow keys. The eye hides a section without deleting it." },
  { title: "Change the design", content: "Design has the templates, color, font, spacing and paper size. Save as my defaults starts every new resume the same way." },
  { title: "Check it against a job", content: "ATS check compares your words with a job ad. Add a missing word only if it is true of you, and use the ad's own spelling." },
  { title: "Keep versions", content: "In History, type a name and save. The same name updates that copy, and a new name makes another. Export backup saves everything to a file." },
  { title: "Send it", content: "Download PDF for most applications. Other formats has a Word file and plain text for online forms." },
];
