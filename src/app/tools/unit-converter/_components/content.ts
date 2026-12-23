import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import { CATEGORY_COUNT, UNIT_COUNT } from "@/lib/unit-converter/categories";

export const STEPS: HowToStep[] = [
  {
    title: "Type a value",
    desc: "Enter a number, a fraction such as 1/2, scientific notation such as 1e3, or a mixed amount such as 5 ft 3 in.",
  },
  {
    title: "Pick the units",
    desc: "Open the From and To units and search by name or symbol. Typing 5 miles to km in the value box sets both at once.",
  },
  {
    title: "Read the result",
    desc: "The answer updates as you type. The table under it shows the same value in every unit of the category.",
  },
  {
    title: "Copy or save the pair",
    desc: "Copy the plain number, set the precision you need, and star a pair to keep it one click away.",
  },
];

export const FAQS: FaqItem[] = [
  {
    q: "How many units does it convert?",
    a: `${UNIT_COUNT} units in ${CATEGORY_COUNT} categories. Everyday ones such as length, weight, temperature, volume and cooking come first, followed by engineering ones such as torque, flow rate, viscosity and thermal conductivity.`,
  },
  {
    q: "How accurate are the conversions?",
    a: "Units with an exact legal definition, such as the inch, pound and US gallon, use that definition. The rest use standard published factors. Results are calculated in double precision, which is about 15 significant digits, and shown with 8 unless you choose another precision.",
  },
  {
    q: "Which gallon, pint and ton does it use?",
    a: "Both. US and imperial gallons, quarts, pints and fluid ounces are separate units, and so are the US short ton, the imperial long ton and the metric ton. The full name in the unit list says which one you have.",
  },
  {
    q: "Why can't I convert centistokes to centipoise?",
    a: "They measure different things. Centipoise is dynamic viscosity and centistokes is kinematic viscosity. Going from one to the other needs the density of the fluid: centipoise = centistokes × density in g/cm³.",
  },
  {
    q: "Can I convert a whole column of numbers?",
    a: "Yes. Choose Many values, paste one value per line from a spreadsheet, and copy the results back or download them as a CSV file.",
  },
  {
    q: "Where are my favorites stored?",
    a: "In this browser, on this device. Nothing you type is sent anywhere. Clearing the browser's site data removes the favorites and recent pairs.",
  },
];

export const LIMITS = [
  "A month counts as 30 days and a year as 365 days, unless you pick the average year of 365.2425 days.",
  "Cooking units measure volume. Turning cups into grams depends on the ingredient, so the tool doesn't guess.",
  "Currency is not included, because exchange rates change and this tool works without a server.",
  "Data sizes use 1,000 for KB, MB and GB, and 1,024 for KiB, MiB and GiB.",
];
