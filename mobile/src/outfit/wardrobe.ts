export type WardrobeStep = "arriba" | "abajo" | "calzado" | "extras";

export type WardrobeItem = {
  id: string;
  name: string;
  step: WardrobeStep;
  subtype: string;
  /** Foto de la prenda (galería / Cloudinary). */
  imageUri: string;
};

export const WARDROBE_STEPS: {
  key: WardrobeStep;
  title: string;
  subtitle: string;
  required: boolean;
  subtypes: string[];
}[] = [
  {
    key: "arriba",
    title: "Torso",
    subtitle: "Elige camisa, playera, suéter u otra prenda del torso.",
    required: true,
    subtypes: ["Todos", "Playera", "Camisa", "Suéter", "Hoodie"],
  },
  {
    key: "abajo",
    title: "Pantalones",
    subtitle: "Elige pantalón, jeans, shorts u otra prenda de abajo.",
    required: true,
    subtypes: ["Todos", "Pantalón", "Jeans", "Shorts", "Jogger"],
  },
  {
    key: "calzado",
    title: "Calzado",
    subtitle: "Elige tenis, zapatos, chanclas u otro calzado.",
    required: true,
    subtypes: ["Todos", "Tenis", "Zapatos", "Chanclas", "Botas"],
  },
  {
    key: "extras",
    title: "Extras",
    subtitle: "Opcional: elige una o más — chamarra, gorra u otros.",
    required: false,
    subtypes: ["Todos", "Chamarra", "Gorra", "Bolso", "Reloj"],
  },
];

/** Armario demo con fotos. Luego se reemplaza por las prendas reales del usuario. */
export const DEMO_WARDROBE: WardrobeItem[] = [
  {
    id: "up-1",
    name: "Playera ivory",
    step: "arriba",
    subtype: "Playera",
    imageUri: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "up-2",
    name: "Camisa negra",
    step: "arriba",
    subtype: "Camisa",
    imageUri: "https://images.unsplash.com/photo-1596755094514-f87e34085b85?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "up-3",
    name: "Suéter gris",
    step: "arriba",
    subtype: "Suéter",
    imageUri: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "up-4",
    name: "Hoodie arena",
    step: "arriba",
    subtype: "Hoodie",
    imageUri: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "dn-1",
    name: "Jeans lavados",
    step: "abajo",
    subtype: "Jeans",
    imageUri: "https://images.unsplash.com/photo-1542272454315-7f6b6f660d2b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "dn-2",
    name: "Pantalón negro",
    step: "abajo",
    subtype: "Pantalón",
    imageUri: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "dn-3",
    name: "Shorts beige",
    step: "abajo",
    subtype: "Shorts",
    imageUri: "https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "dn-4",
    name: "Jogger carbón",
    step: "abajo",
    subtype: "Jogger",
    imageUri: "https://images.unsplash.com/photo-1506629082955-511b1aa78283?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "sh-1",
    name: "Tenis blancos",
    step: "calzado",
    subtype: "Tenis",
    imageUri: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "sh-2",
    name: "Zapatos café",
    step: "calzado",
    subtype: "Zapatos",
    imageUri: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "sh-3",
    name: "Chanclas negras",
    step: "calzado",
    subtype: "Chanclas",
    imageUri: "https://images.unsplash.com/photo-1603484477859-abe6a73f9366?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "sh-4",
    name: "Botas Chelsea",
    step: "calzado",
    subtype: "Botas",
    imageUri: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "ex-1",
    name: "Bomber negra",
    step: "extras",
    subtype: "Chamarra",
    imageUri: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "ex-2",
    name: "Gorra beige",
    step: "extras",
    subtype: "Gorra",
    imageUri: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "ex-3",
    name: "Bolso tote",
    step: "extras",
    subtype: "Bolso",
    imageUri: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "ex-4",
    name: "Reloj plata",
    step: "extras",
    subtype: "Reloj",
    imageUri: "https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=600&q=80",
  },
];
