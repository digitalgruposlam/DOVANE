import { useTheme } from "../theme/ThemeContext";
import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { trackProductVisit } from "../shop/visitedProducts";
import { ShopProduct } from "../shop/types";
import { SaveProductIcon } from "./TabIcons";
import { colors, radius, type, liveStyles } from "../theme/ios";

type ShopProductCatalogProps = {
  products: ShopProduct[];
  title?: string;
};

export function ShopProductCatalog({ products, title }: ShopProductCatalogProps) {
  useTheme();
  const [savedIds, setSavedIds] = useState<Record<string, true>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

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
    setSavedIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      await Linking.openURL(product.productUrl);
    } catch {
      // ignore
    }
  }

  async function saveProduct(product: ShopProduct) {
    if (savingId === product.id) return;
    setSavingId(product.id);
    try {
      await trackProductVisit({
        id: product.id,
        name: product.name,
        priceLabel: product.priceLabel,
        imageUri: product.imageUri,
        store: product.store,
        productUrl: product.productUrl,
      });
      setSavedIds((prev) => ({ ...prev, [product.id]: true }));
    } catch {
      // ignore
    } finally {
      setSavingId(null);
    }
  }

  return (
    <View style={styles.wrap}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View style={styles.grid}>
        {products.map((product) => {
          const saved = Boolean(savedIds[product.id]);
          return (
            <View key={product.id} style={styles.card}>
              <Image source={{ uri: product.imageUri }} style={styles.photo} resizeMode="cover" />
              <View style={styles.meta}>
                <Text style={styles.store}>{product.store}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {product.name}
                </Text>
                <Text style={styles.price}>{product.priceLabel}</Text>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => void openProduct(product)}
                    style={({ pressed }) => [styles.enterBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.enterText}>Entrar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={saved ? "Guardado en vistos" : "Guardar en vistos"}
                    onPress={() => void saveProduct(product)}
                    style={({ pressed }) => [
                      styles.saveBtn,
                      saved && styles.saveBtnSaved,
                      pressed && styles.pressed,
                    ]}
                  >
                    <SaveProductIcon
                      size={16}
                      color={saved ? colors.bg : colors.label}
                      filled={saved}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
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
    actions: {
      marginTop: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    enterBtn: {
      flex: 1,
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
    saveBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnSaved: {
      backgroundColor: colors.label,
      borderColor: colors.label,
    },
    pressed: {
      opacity: 0.75,
    },
  }),
);
