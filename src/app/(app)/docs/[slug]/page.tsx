import { notFound } from "next/navigation";
import { DocsArticle } from "@/components/docs/docs-article";
import { DOC_PAGES, getDocPage } from "@/lib/docs/catalog";

export const dynamic = "force-static";

export default async function DocsSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "overview") notFound();

  const page = getDocPage(slug);
  if (!page) notFound();

  return <DocsArticle page={page} />;
}

export function generateStaticParams() {
  return [{ slug: "demo" }];
}
