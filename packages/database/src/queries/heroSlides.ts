import { asc, eq } from "drizzle-orm";
import { db } from "../db";
import { heroSlides } from "../schema";

export type HeroSlideRow = typeof heroSlides.$inferSelect;
export type HeroSlideInput = Omit<typeof heroSlides.$inferInsert, "id" | "createdAt" | "updatedAt">;

export function getActiveHeroSlides() {
  return db.select().from(heroSlides).where(eq(heroSlides.isActive, true)).orderBy(asc(heroSlides.sortOrder));
}

export function getAllHeroSlides() {
  return db.select().from(heroSlides).orderBy(asc(heroSlides.sortOrder));
}

export async function getHeroSlide(id: string) {
  const [row] = await db.select().from(heroSlides).where(eq(heroSlides.id, id));
  return row ?? null;
}

export async function createHeroSlide(data: HeroSlideInput) {
  const [row] = await db.insert(heroSlides).values(data).returning();
  return row;
}

export async function updateHeroSlide(id: string, data: Partial<HeroSlideInput>) {
  const [row] = await db
    .update(heroSlides)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(heroSlides.id, id))
    .returning();
  return row ?? null;
}

export async function deleteHeroSlide(id: string) {
  const [row] = await db.delete(heroSlides).where(eq(heroSlides.id, id)).returning();
  return row ?? null;
}
