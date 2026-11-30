import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrintProduct } from "@/lib/printful/catalog";
import { PrintVariantPicker } from "@/components/prints/PrintVariantPicker";

export const revalidate = 600;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ variant?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await getPrintProduct(Number(id));
  if (!product) return { title: "Print" };
  return {
    title: product.name,
    description: `${product.name}, printed to order from an original painting by Deona Hawaii Art.`,
    openGraph: { images: [product.thumbnailUrl] },
  };
}

export default async function PrintProductPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { variant } = await searchParams;
  const product = await getPrintProduct(Number(id));
  if (!product) notFound();

  return (
    <section className="py-20 px-6 bg-sand-light">
      <div className="max-w-5xl mx-auto grid gap-10 md:grid-cols-2">
        <div className="relative aspect-square bg-sand/30">
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            className="object-contain"
            sizes="(max-width: 768px) 100vw, 50vw"
            priority
          />
        </div>
        <div>
          <Link href="/prints" className="text-sm text-turquoise-deep">
            ← All prints
          </Link>
          <h1 className="font-heading text-4xl text-ocean-deep mt-4 mb-2">
            {product.name}
          </h1>
          <p className="text-ocean-deep/60 text-sm mb-6">
            Printed to order from an original painting. Ships in about 1 to 2 weeks.
          </p>
          <PrintVariantPicker
            productName={product.name}
            variants={product.variants}
            initialProductId={variant ? `pf-${variant}` : undefined}
          />
        </div>
      </div>
    </section>
  );
}
