export const SURF_YOGA_SLUG = "surf-yoga";

export const HOME_CATEGORY_CUBES = [
  { slug: "surf", name: "Surf" },
  { slug: "yoga", name: "Yoga" },
  { slug: SURF_YOGA_SLUG, name: "Surf & Yoga" },
  { slug: "wellness", name: "Wellness" },
  { slug: "fitness", name: "Fitness" },
  { slug: "creative", name: "Creative" },
  { slug: "womens", name: "Women's Retreat" },
  { slug: "mindfulness", name: "Mindfulness" },
] as const;

export function isSurfYogaType(type?: string) {
  return type === SURF_YOGA_SLUG;
}
