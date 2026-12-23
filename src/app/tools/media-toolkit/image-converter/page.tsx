import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { ImageConverterLoader } from "./_components/image-converter-loader";

const toolConfig = {
  name: "Image Converter",
  description:
    "Convert images between PNG, JPG, WebP, and AVIF with quality controls. Bulk convert, resize, and download — free, no sign-up, 100% browser-based.",
  slug: "media-toolkit/image-converter",
  paidAlternative: "Adobe Photoshop",
};

export const metadata = generateToolMetadata(toolConfig);

export default function ImageConverterPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Convert Images",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Can I convert PNG to WebP for free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Drop your PNG files in, select WebP as the output format, set quality, and click Convert. All processing happens in your browser — no sign-up or uploads needed.",
        },
      },
      {
        "@type": "Question",
        name: "Does converting to JPG remove transparency?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. JPG doesn't support transparency. Transparent areas are filled with white. If you need transparency, use PNG or WebP instead.",
        },
      },
      {
        "@type": "Question",
        name: "What is WebP and why should I use it?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "WebP is a modern image format by Google that offers 25-35% smaller file sizes than JPG at the same quality. It supports both lossy and lossless compression plus transparency. All modern browsers support it.",
        },
      },
      {
        "@type": "Question",
        name: "Is AVIF better than WebP?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "AVIF typically achieves 20% smaller files than WebP at similar quality, with better handling of fine detail. However, AVIF encoding is slower and browser support is slightly less universal. Both are excellent modern formats.",
        },
      },
      {
        "@type": "Question",
        name: "Can I resize images while converting?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Set a max dimension (e.g. 1920px) and images larger than that will be scaled down proportionally. Smaller images are left at their original size.",
        },
      },
      {
        "@type": "Question",
        name: "Is there a file size limit?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No hard limit. Since everything runs in your browser, the only constraint is your device's available memory. Most devices handle images up to 50-100 megapixels without issues.",
        },
      },
      {
        "@type": "Question",
        name: "Are my images uploaded anywhere?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. The converter runs entirely in your browser using the Canvas API. Your images never leave your device — there are no server uploads at all.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/image-converter"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Image Converter" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Image Converter
        </>
      }
      intro={
        <>
          Bulk convert images between PNG, JPG, WebP, and AVIF — a free
          alternative to Adobe Photoshop&apos;s batch export. No sign-up required.
        </>
      }
      tool={<ImageConverterLoader />}
      summary={
        <>
          Bulk-convert images between PNG, JPG, WebP, AVIF, and GIF with per-image
          quality settings. Runs in your browser using Canvas and the
          browser&apos;s native encoders — no upload, no account, no batch-size
          fee. A free alternative to XnConvert and Adobe Photoshop&apos;s Save for
          Web for the common &quot;convert this folder of images&quot; use case.
        </>
      }
      features={[
        {
          title: <>4 Output Formats</>,
          body: (
            <>
              Convert to PNG, JPG, WebP, or AVIF. Lossy formats include quality
              control.
            </>
          ),
        },
        {
          title: <>Batch Convert</>,
          body: (
            <>
              Drop multiple images and convert them all at once. Download
              individually or all at once.
            </>
          ),
        },
        {
          title: <>Resize on Convert</>,
          body: (
            <>
              Optionally set a max dimension to scale down large images while
              preserving aspect ratio.
            </>
          ),
        },
        {
          title: <>100% Client-Side</>,
          body: (
            <>
              Uses browser Canvas API — your images never leave your device. No
              uploads, no file limits.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
