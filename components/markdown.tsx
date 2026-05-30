"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Safe by default: react-markdown does not render raw HTML, so model output can't inject scripts.
export default function Markdown({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>;
}
