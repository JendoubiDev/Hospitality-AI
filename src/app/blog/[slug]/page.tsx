import { notFound } from "next/navigation";
import Link from "next/link";
import { getAllPosts, getPostBySlug } from "@/lib/blog/posts";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { CTASection } from "@/components/marketing/CTASection";
import { BlogHero } from "@/components/ui/blog-hero";
import { BlogToc } from "@/components/ui/blog-toc";
import { BlogArticleContent } from "./article-content";
import { ArrowLeft } from "lucide-react";

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};

  return {
    title: `${post.title} — Bedly Blog`,
    description: post.excerpt,
    alternates: {
      canonical: `https://bedly.io/blog/${slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url: `https://bedly.io/blog/${slug}`,
      type: "article",
      publishedTime: post.date,
      authors: [post.author.name],
      images: [
        {
          url: post.image,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

function extractHeadings(content: string): Array<{ id: string; title: string; level: number }> {
  const headingRegex = /^(#{2,3})\s+(.+)$/gm;
  const headings: Array<{ id: string; title: string; level: number }> = [];
  let match;
  while ((match = headingRegex.exec(content)) !== null) {
    const level = match[1].length;
    const title = match[2].trim();
    const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    headings.push({ id, title, level });
  }
  return headings;
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const headings = extractHeadings(post.content);

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            image: post.image,
            datePublished: post.date,
            author: { "@type": "Person", name: post.author.name },
            publisher: { "@type": "Organization", name: "Bedly" },
          }),
        }}
      />
      <MarketingNav />

      {/* Back to blog */}
      <div className="mx-auto max-w-4xl px-6 pt-20 lg:pt-28 pb-0">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft size={14} />
          Back to Blog
        </Link>
      </div>

      <BlogHero
        title={post.title}
        excerpt={post.excerpt}
        image={post.image}
        category={post.category}
        date={post.date}
        readTime={post.readTime}
        author={post.author}
        className="pt-6 lg:pt-6"
      />

      {/* Article body + ToC sidebar */}
      <div className="mx-auto max-w-4xl px-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-12">
          <BlogArticleContent content={post.content} />
          <BlogToc items={headings} />
        </div>
      </div>

      <CTASection
        title="Ready to try Bedly?"
        subtitle="Set up your booking page in 15 minutes. Free forever for 1 room."
        cta={{ label: "Start free", href: "/signup" }}
      />

      <MarketingFooter />
    </div>
  );
}
