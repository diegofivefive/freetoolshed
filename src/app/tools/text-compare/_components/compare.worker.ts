import { compareTexts, makePatch, type CompareInput } from "@/lib/text-compare/diff";
import { serveWorker } from "../../_text/use-worker-task";

export interface PatchInput {
  patch: true;
  left: string;
  right: string;
  leftName: string;
  rightName: string;
}

serveWorker((input: CompareInput | PatchInput) =>
  "patch" in input
    ? makePatch(input.left, input.right, input.leftName, input.rightName)
    : compareTexts(input),
);
