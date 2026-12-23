import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "password-generator",
  title: "Free password generator",
  intro:
    "Strong random passwords, passphrases, PINs and UUIDs, made by your browser's secure random source and never stored.",
  summary:
    "Choose a kind and a length and copy the result. The strength shown is worked out from the number of passwords your settings could produce, not from how complicated one looks.",
  features: [
    {
      title: "Passwords your way",
      body: "4 to 128 characters, with capitals, digits and your own list of symbols. Leave out look-alikes such as l, 1 and I.",
    },
    {
      title: "Passphrases you can type",
      body: "Three to ten random words from a list of 1,680, with the separator, capitals and digit a site may ask for.",
    },
    {
      title: "PINs and UUIDs",
      body: "PINs of 4 to 12 digits that skip 0000 and 1234, plus random (v4) and time-ordered (v7) UUIDs.",
    },
    {
      title: "Up to 500 at once",
      body: "Make a batch, copy it or save it as a text file.",
    },
  ],
  howToTitle: "How to make a strong password",
  steps: [
    { title: "Choose a kind", desc: "A password for a password manager, a passphrase for something you type yourself." },
    { title: "Set the length", desc: "Length adds the most strength. 16 characters or six words suits most accounts." },
    { title: "Copy it", desc: "Copy the result and paste it into the sign-up or change-password form." },
    { title: "Save it safely", desc: "Store it in a password manager. This page won't remember it." },
  ],
  limits: [
    "Nothing you generate is saved. Once you close the page or make a new one, it can't be brought back.",
    "This is a generator, not a password manager: it doesn't fill in or sync passwords.",
    "Copied passwords stay on your clipboard until you copy something else, and some systems keep a clipboard history.",
    "A PIN is short by nature. Use one only where a few wrong tries lock the device or card.",
    "UUIDs are identifiers, not secrets. Version 7 also shows when it was made.",
  ],
  faqs: [
    {
      q: "Is it safe to generate a password on a website?",
      a: "Here the password is made in your browser with crypto.getRandomValues, the random source meant for security, and it isn't sent or stored. You can disconnect from the internet after the page loads and it still works.",
    },
    {
      q: "How long should a password be?",
      a: "Use at least 16 random characters when a password manager remembers it for you. For one you type yourself, such as the password manager's own, six or more random words are easier and still strong.",
    },
    {
      q: "What do the bits mean?",
      a: "Bits count how many equally likely results your settings allow. Each extra bit doubles the number of guesses needed. Around 65 bits is good for online accounts, and 90 or more is good for anything.",
    },
    {
      q: "How is the guessing time worked out?",
      a: "It is the average time to find the password at 100 billion guesses a second, roughly what a powerful computer manages against a leaked list of poorly protected passwords. Guessing on a sign-in page is far slower.",
    },
    {
      q: "Is a passphrase really as strong as a password?",
      a: "Yes, when the words are picked at random. Each word here adds about 10.7 bits, so six words match about ten random characters. A sentence you make up yourself is much easier to guess.",
    },
    {
      q: "What is the difference between UUID v4 and v7?",
      a: "Version 4 is random. Version 7 starts with the current time, so new ones sort after old ones, which suits database keys. Choose v4 when the creation time should stay private.",
    },
  ],
};
