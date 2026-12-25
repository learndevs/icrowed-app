import { notFound } from "next/navigation";
import { getAllBrands } from "@icrowd/database/queries";
import { BrandForm } from "../../BrandForm";

export default async function EditBrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Looked up in the short list, so an id that is not a valid one is simply not found.
  const brand = (await getAllBrands()).find((row) => row.id === id);
  if (!brand) notFound();
  return <BrandForm brand={brand} />;
}
