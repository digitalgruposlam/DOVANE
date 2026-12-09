import { WardrobeStep } from "./wardrobe";

/** Solo fija la zona. El tipo lo escribe la IA libre y el usuario lo puede editar. */
export function placeGarment(
  step: WardrobeStep | undefined,
  subtype: string | undefined,
  name: string | undefined,
): { step: WardrobeStep; subtype: string } | null {
  const free = (subtype ?? "").trim();
  const text = `${name ?? ""} ${free}`.toLowerCase();

  let nextStep: WardrobeStep | undefined;
  if (/lente|gafas|anteojo|bufanda|cinturon|cinturón|corbata|pañuelo|arete|collar|pulsera|scarf|belt|watch/.test(text)) {
    nextStep = "extras";
  } else if (/chamarra|chaqueta|jacket|abrigo|blazer|cazadora|coat|parka/.test(text)) {
    nextStep = "extras";
  } else if (/gorra|cachucha|gorro|\bcap\b|beanie|hat\b/.test(text)) {
    nextStep = "extras";
  } else if (/bolso|mochila|cartera|bag\b|backpack|purse/.test(text)) {
    nextStep = "extras";
  } else if (/reloj/.test(text)) {
    nextStep = "extras";
  } else if (/bota|chancla|sandalia|zapato|tac[oó]n|oxford|mocas|tenis|sneaker|zapatilla|shoe|boot|heel/.test(text)) {
    nextStep = "calzado";
  } else if (/short|jogger|jean|pantal|falda|legging|pants|trousers|chino|skirt|cargo/.test(text)) {
    nextStep = "abajo";
  } else if (
    /hoodie|sudadera|su[eé]ter|sweater|camisa|blusa|playera|camiseta|polo|\btop\b|shirt|tee\b|t-shirt|blouse|dress|vestido/.test(
      text,
    )
  ) {
    nextStep = "arriba";
  } else if (step === "arriba" || step === "abajo" || step === "calzado" || step === "extras") {
    nextStep = step;
  }

  if (!nextStep) return null;
  return {
    step: nextStep,
    subtype: free || (name ?? "").trim() || "Prenda",
  };
}
