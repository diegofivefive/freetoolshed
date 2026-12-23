import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Choose the kind of loan", desc: "Mortgage and auto loans start from a price and a down payment. A personal loan starts from the amount borrowed." },
  { title: "Enter the rate and term", desc: "Use the yearly interest rate, not the APR, if your lender gives you both." },
  { title: "Add extra payments", desc: "Type an extra monthly, yearly or one-time amount to see the new payoff date and the interest saved." },
  { title: "Check the schedule", desc: "Open a year to see each payment, or save everything as a CSV file." },
];

export const LIMITS: string[] = [
  "Results are estimates for loans with a fixed rate and equal monthly payments. Variable rates, interest-only periods and balloon payments are not covered.",
  "Lenders round and count days in their own ways, so real figures can differ by a few cents a month. Your loan documents are what counts.",
  "Loan fees, points and mortgage insurance are not worked out for you. You can add them as other monthly costs if you know the amount.",
  "Tax and insurance are treated as the same every year, though they usually rise.",
];

export const FAQS: FaqItem[] = [
  {
    q: "How is the monthly payment worked out?",
    a: "With the standard formula for equal payments: P × r ÷ (1 − (1 + r)^−n), where P is the amount borrowed, r is the yearly rate divided by 12, and n is the number of months. Each month, interest is charged on what is still owed and the rest of the payment lowers the balance.",
  },
  {
    q: "Why is so much of the early payment interest?",
    a: "Interest is charged on the balance, and the balance is highest at the start. As it falls, less of each payment goes to interest and more goes to the loan itself.",
  },
  {
    q: "What do extra payments do?",
    a: "They go straight to the balance, so every later month is charged less interest and the loan ends sooner. The regular payment stays the same. Check that your lender applies extra money to the principal and charges no prepayment fee.",
  },
  {
    q: "Should I enter the interest rate or the APR?",
    a: "The interest rate. The APR also includes fees, so using it here would make the payment look higher than it is.",
  },
  {
    q: "Does it work for currencies other than dollars?",
    a: "Yes. The math is the same for any currency, and you can pick the symbol. Rules differ by country though. Canadian fixed-rate mortgages, for example, compound twice a year, which gives a slightly lower payment than this shows.",
  },
  {
    q: "Are my numbers sent anywhere?",
    a: "No. Everything is worked out in your browser. Your last entries are kept in this browser so you can come back to them.",
  },
];
