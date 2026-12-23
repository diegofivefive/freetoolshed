import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "hash-generator",
  title: "Free hash generator",
  intro:
    "Get the MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of text or files, and check a download against its checksum.",
  summary:
    "Drop in files of any size and compare them with the checksum the publisher gives. Files are read piece by piece on your own computer, so even a multi-gigabyte disk image doesn't have to fit in memory or leave your machine.",
  features: [
    {
      title: "Five hashes together",
      body: "MD5, SHA-1, SHA-256, SHA-384 and SHA-512, as hex in either case or as Base64.",
    },
    {
      title: "Check a download",
      body: "Paste the expected checksum in any common form. The tool recognizes which hash it is and says if it matches.",
    },
    {
      title: "Several files",
      body: "Hash a batch and save a checksum list that sha256sum and similar programs can check.",
    },
    {
      title: "HMAC",
      body: "Add a secret key as text, hex or Base64 to get a keyed hash, as used to sign webhooks and API calls.",
    },
  ],
  howToTitle: "How to check a file's checksum",
  steps: [
    { title: "Add the file", desc: "Choose Files and drop your download, or type text to hash that instead." },
    { title: "Paste the checksum", desc: "Copy it from the publisher's site into \"Expected checksum\"." },
    { title: "Read the result", desc: "A match means your copy is the same as the one that was published." },
  ],
  limits: [
    "MD5 and SHA-1 are broken for security: different files can be made with the same hash. Use them only to spot accidental damage or to match an old checksum.",
    "There is no fixed limit on file size, but time grows with it. Turn off the hashes you don't need to speed up large files.",
    "A matching checksum proves the file is the one the page describes. It can't tell you if that page is honest.",
    "Don't store passwords as plain hashes from any of these. Password storage needs a slow method such as Argon2 or bcrypt.",
    "Text is hashed as UTF-8, exactly as shown. A line break at the end changes the hash.",
  ],
  faqs: [
    {
      q: "Can I turn a hash back into the text?",
      a: "No. A hash works in one direction. Short or common texts can still be guessed by hashing many candidates, which is why a hash doesn't hide a password or phone number.",
    },
    {
      q: "Which hash should I use?",
      a: "SHA-256 is the usual choice. Use SHA-512 or SHA-384 when a system asks for it, and MD5 or SHA-1 only to compare with an existing checksum.",
    },
    {
      q: "Are my files uploaded?",
      a: "No. They are read and hashed by your browser on your device.",
    },
    {
      q: "Why is my hash different from the one a command gave me?",
      a: "Most often because of an invisible line break. In a terminal, echo adds one at the end; use printf or echo -n instead. Text files saved on Windows also have different line endings.",
    },
    {
      q: "What is an HMAC?",
      a: "A hash mixed with a secret key. Someone who knows the key can confirm that a message is genuine and unchanged. Many services sign their webhooks with HMAC-SHA256.",
    },
    {
      q: "What forms of checksum can I paste?",
      a: "Plain hex in either case, lines such as \"hash  filename\" or \"SHA256 (file) = hash\", hex with colons, and Base64 forms such as sha256-….",
    },
  ],
};
