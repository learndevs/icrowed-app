import { notFound } from "next/navigation";
import { getAllCategories } from "@icrowd/database/queries";
import { CategoryForm } from "../../CategoryForm";

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Looked up in the short list, so an id that is not a valid one is simply not found.
  const category = (await getAllCategories()).find((row) => row.id === id);
  if (!category) notFound();
  return <CategoryForm category={category} />;
}
