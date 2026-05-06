"use client";

import { useMemo } from "react";
import DOMPurify from "dompurify";

function markdownToHtml(md: string): string {
  let html = md
    // Code blocks (must be before inline code)
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="bg-muted rounded-xl p-4 overflow-x-auto my-6"><code class="text-sm">$2</code></pre>')
    // Headings with IDs
    .replace(/^### (.+)$/gm, (_, title) => {
      const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return `<h3 id="${id}" class="text-xl font-bold text-foreground mt-10 mb-4 scroll-mt-24">${title}</h3>`;
    })
    .replace(/^## (.+)$/gm, (_, title) => {
      const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return `<h2 id="${id}" class="text-2xl font-bold text-foreground mt-12 mb-4 scroll-mt-24">${title}</h2>`;
    })
    // Bold and italic
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>')
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    // Inline code
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-sm font-mono">$1</code>')
    // Links
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" class="text-primary hover:underline">$1</a>')
    // Images
    .replace(/!\[(.+?)\]\((.+?)\)/g, '<img src="$2" alt="$1" class="rounded-xl my-8 w-full" />')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li class="ml-4 pl-2">$1</li>')
    // Ordered lists
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 pl-2 list-decimal">$1</li>')
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-4 border-primary pl-4 italic text-muted-foreground my-6">$1</blockquote>')
    // Horizontal rules
    .replace(/^---$/gm, '<hr class="my-8 border-border" />')
    // Paragraphs (lines that aren't already wrapped)
    .replace(/^(?!<[a-z])((?!^\s*$).+)$/gm, '<p class="text-base text-muted-foreground leading-relaxed mb-4">$1</p>');

  // Wrap consecutive li elements in ul
  html = html.replace(/((?:<li[^>]*>.*<\/li>\s*)+)/g, '<ul class="list-disc space-y-2 my-4">$1</ul>');

  return html;
}

export function BlogArticleContent({ content }: { content: string }) {
  const html = useMemo(() => {
    const raw = markdownToHtml(content);
    return typeof window !== "undefined" ? DOMPurify.sanitize(raw) : raw;
  }, [content]);

  return (
    <article
      className="prose-custom max-w-none"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
