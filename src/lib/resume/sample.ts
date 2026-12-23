import { createDefaultResumeData } from "./constants";
import type { ResumeData, ResumeSection } from "./types";

const sections: ResumeSection[] = [
  {
    id: "s1",
    type: "summary",
    visible: true,
    sortOrder: 0,
    content:
      "Operations manager with nine years in food distribution. Runs a warehouse team of 24 and has cut late deliveries by a third through better route planning.",
  },
  {
    id: "s2",
    type: "experience",
    visible: true,
    sortOrder: 1,
    items: [
      {
        id: "e1",
        title: "Operations Manager",
        company: "Harbor Foods",
        location: "Portland, ME",
        startDate: "2021-03",
        endDate: "",
        isCurrentRole: true,
        bullets: [
          "Lead 24 people across receiving, packing and dispatch",
          "Cut late deliveries from 9% to 6% with a new route plan",
          "Moved stock records from paper to a barcode system in four months",
        ],
      },
      {
        id: "e2",
        title: "Warehouse Supervisor",
        company: "Elm Street Supply",
        location: "Boston, MA",
        startDate: "2017-06",
        endDate: "2021-02",
        isCurrentRole: false,
        bullets: ["Trained 15 new pickers and wrote the training guide", "Ran the yearly stock count with two outside auditors"],
      },
    ],
  },
  {
    id: "s3",
    type: "education",
    visible: true,
    sortOrder: 2,
    items: [
      {
        id: "d1",
        school: "University of Southern Maine",
        degree: "BS",
        field: "Business Administration",
        startDate: "2013-09",
        endDate: "2017-05",
        gpa: "",
        description: "",
      },
    ],
  },
  {
    id: "s4",
    type: "skills",
    visible: true,
    sortOrder: 3,
    items: ["Route planning", "Inventory control", "Excel", "Team leadership", "Forklift certified"].map((name, i) => ({
      id: `k${i}`,
      name,
      proficiency: (["expert", "advanced", "advanced", "expert", "intermediate"] as const)[i],
    })),
  },
  {
    id: "s5",
    type: "languages",
    visible: true,
    sortOrder: 4,
    items: [
      { id: "l1", name: "English", proficiency: "native" },
      { id: "l2", name: "Spanish", proficiency: "professional" },
    ],
  },
];

const base = createDefaultResumeData();

/** Content for the template thumbnails and the "Load an example" button. */
export const SAMPLE_RESUME: ResumeData = {
  ...base,
  personalInfo: {
    ...base.personalInfo,
    name: "Jordan Avery",
    title: "Operations Manager",
    email: "jordan@example.com",
    phone: "(555) 010-4477",
    location: "Portland, ME",
    linkedin: "linkedin.com/in/example",
  },
  sections,
};
