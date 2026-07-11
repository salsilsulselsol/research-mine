"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import ReactMarkdown from "react-markdown";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="absolute top-2 right-2 flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-[10px] text-muted-foreground opacity-0 transition-opacity hover:opacity-100 group-hover:opacity-60"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-500" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          Copy
        </>
      )}
    </button>
  );
}

export function MarkdownRenderer({
  content,
  label,
}: {
  content: string;
  label?: string;
}) {
  return (
    <div className="group relative">
      {label && (
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      )}
      <CopyButton text={content} />
      <div className="leading-relaxed">
        <ReactMarkdown
          components={{
            h1: ({ children }) => (
              <h1 className="text-base font-bold uppercase tracking-wide mt-5 mb-2 first:mt-0">
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className="text-sm font-bold uppercase tracking-wide mt-4 mb-2 first:mt-0">
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className="text-sm font-semibold mt-3 mb-1 first:mt-0">
                {children}
              </h3>
            ),
            p: ({ children }) => (
              <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
            ),
            ul: ({ children }) => (
              <ul className="list-disc pl-5 mb-2 space-y-1">{children}</ul>
            ),
            ol: ({ children }) => (
              <ol className="list-decimal pl-5 mb-2 space-y-1">{children}</ol>
            ),
            li: ({ children }) => <li className="leading-relaxed">{children}</li>,
            strong: ({ children }) => (
              <strong className="font-semibold">{children}</strong>
            ),
            code: ({ children }) => (
              <code className="rounded bg-muted px-1 py-0.5 text-xs font-mono">
                {children}
              </code>
            ),
            pre: ({ children }) => (
              <pre className="rounded-md bg-muted p-3 overflow-x-auto text-xs mb-3">
                {children}
              </pre>
            ),
            hr: () => <hr className="my-4 border-t" />,
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
    </div>
  );
}
