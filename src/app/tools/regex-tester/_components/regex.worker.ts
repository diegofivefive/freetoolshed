import { runRegex, type RegexInput } from "@/lib/regex-tester/run";
import { serveWorker } from "../../_text/use-worker-task";

serveWorker((input: RegexInput) => runRegex(input));
