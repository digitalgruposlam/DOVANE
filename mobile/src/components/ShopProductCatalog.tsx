import { useTheme } from "../theme/ThemeContext";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { trackProductVisit } from "../shop/visitedProducts";
import { ShopProduct } from "../shop/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

type ShopProductCatalogProps = {
  products: ShopProduct[];
  title?: string;
};

export function ShopProductCatalog({ products, title }: ShopProductCatalogProps) {
  useTheme();
  if (!products.length) return null;

  async function openProduct(product: ShopProduct) {
    await trackProductVisit({
      id: product.id,
      name: product.name,
      priceLabel: product.priceLabel,
      imageUri: product.imageUri,
      store: product.store,
      productUrl: product.productUrl,
    });
    try {
      await Linking.openURL(product.productUrl);
    } catch {
      // ignore
    }
  }

  return (
    <View style={styles.wrap}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View style={styles.grid}>
        {products.map((product) => (
          <View key={product.id} style={styles.card}>
            <Image source={{ uri: product.imageUri }} style={styles.photo} resizeMode="cover" />
            <View style={styles.meta}>
              <Text style={styles.store}>{product.store}</Text>
              <Text style={styles.name} numberOfLines={2}>
                {product.name}
              </Text>
              <Text style={styles.price}>{product.priceLabel}</Text>
              <Pressable
                onPress={() => void openProduct(product)}
                style={({ pressed }) => [styles.enterBtn, pressed && styles.pressed]}
              >
                <Text style={styles.enterText}>Entrar</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    gap: 12,
  },
  title: {
    ...type.footnote,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.secondary,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47.5%",
    borderRadius: 16,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  photo: {
    width: "100%",
    height: 150,
    backgroundColor: colors.surfaceRaised,
  },
  meta: {
    padding: 10,
    gap: 4,
  },
  store: {
    ...type.caption,
    color: colors.secondary,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  name: {
    ...type.headline,
    fontSize: 15,
    lineHeight: 19,
  },
  price: {
    ...type.callout,
    color: colors.label,
    marginTop: 2,
  },
  enterBtn: {
    marginTop: 8,
    height: 36,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  enterText: {
    ...type.headline,
    fontSize: 13,
    color: colors.bg,
  },
  pressed: {
    opacity: 0.75,
  },
}));
