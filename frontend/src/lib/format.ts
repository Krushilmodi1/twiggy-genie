export const OFFICIAL_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export interface CuisineMeta {
  name: string;
  desc: string;
  image: string;
  spots: number;
}

export const CUISINES: CuisineMeta[] = [
  {
    name: "South Indian",
    desc: "Crisp dosas, fluffy idlis & coastal sambar",
    image: "/images/south-indian.jpg",
    spots: 18,
  },
  {
    name: "North Indian",
    desc: "Slow-cooked dals, paneer & tandoor breads",
    image: "/images/north-indian.jpg",
    spots: 15,
  },
  {
    name: "Biryani",
    desc: "Saffron handi bowls with raita & salan",
    image: "/images/biryani.jpg",
    spots: 14,
  },
  {
    name: "Chinese",
    desc: "Wok-tossed noodles & crispy Indo-Chinese plates",
    image: "/images/chinese.jpg",
    spots: 15,
  },
  {
    name: "Street Food",
    desc: "Crisp pani puri, dahi chaat & spicy bites",
    image: "/images/street-food.jpg",
    spots: 15,
  },
  {
    name: "Healthy",
    desc: "Protein grain bowls, sprouts & fresh salads",
    image: "/images/healthy.jpg",
    spots: 15,
  },
  {
    name: "Seafood",
    desc: "Coastal prawn curries, appams & spiced grills",
    image: "/images/seafood.jpg",
    spots: 15,
  },
  {
    name: "Desserts",
    desc: "Warm gulab jamun, kulfi & saffron mithai",
    image: "/images/desserts.jpg",
    spots: 13,
  },
];

const CUISINE_IMAGE_MAP: Record<string, string> = Object.fromEntries(
  CUISINES.map((c) => [c.name.toLowerCase(), c.image])
);

export function getCuisineImage(cuisine?: string | null): string {
  if (!cuisine) return "/images/hero-feast.jpg";
  return CUISINE_IMAGE_MAP[cuisine.trim().toLowerCase()] || "/images/hero-feast.jpg";
}

const ALLERGEN_LABELS: Record<string, string> = {
  peanut: "Peanuts",
  peanuts: "Peanuts",
  dairy: "Dairy",
  milk: "Dairy",
  gluten: "Gluten",
  wheat: "Gluten",
  soy: "Soy",
  soya: "Soy",
  shellfish: "Shellfish",
  shrimp: "Shellfish",
  prawn: "Shellfish",
  tree_nut: "Tree nuts",
  "tree nut": "Tree nuts",
  "tree nuts": "Tree nuts",
  nut: "Tree nuts",
  egg: "Eggs",
  eggs: "Eggs",
};

export function formatAllergen(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (ALLERGEN_LABELS[key]) return ALLERGEN_LABELS[key];
  return raw
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatAllergenList(list?: string[] | null): string {
  if (!list || list.length === 0) return "None listed";
  return list.map(formatAllergen).join(", ");
}

export function formatDiet(diet?: string | null): string {
  switch ((diet || "").toLowerCase()) {
    case "veg":
      return "Vegetarian";
    case "jain":
      return "Jain";
    case "eggetarian":
      return "Eggetarian";
    case "nonveg":
      return "Non-veg";
    default:
      return "Any diet";
  }
}

export const ALLERGEN_OPTIONS = [
  { value: "peanut", label: "Peanuts" },
  { value: "dairy", label: "Dairy" },
  { value: "gluten", label: "Gluten" },
  { value: "soy", label: "Soy" },
  { value: "shellfish", label: "Shellfish" },
  { value: "tree_nut", label: "Tree nuts" },
  { value: "egg", label: "Eggs" },
] as const;

export const DIET_OPTIONS = [
  { value: "veg", label: "Vegetarian" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-veg" },
] as const;
