import { useTheme } from "../theme/ThemeContext";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { trackProductVisit } from "../shop/visitedProducts";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "SavedShopProduct">;

export default function SavedShopProductView({ navigation, route }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const product = route.params;

  async function openStore() {
    if (!product.productUrl) return;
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
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Prenda guardada</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={[styles.body, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <Image source={{ uri: product.imageUri }} style={styles.photo} resizeMode="cover" />
        <View style={styles.card}>
          {product.store ? <Text style={styles.store}>{product.store}</Text> : null}
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{product.priceLabel}</Text>
          <Text style={styles.hint}>
            Link guardado de tu visita. Entrar abre la tienda sin gastar tokens ni nueva búsqueda.
          </Text>
          <PillButton
            label="Entrar"
            disabled={!product.productUrl}
            onPress={() => void openStore()}
          />
          {!product.productUrl ? (
            <Pressable
              onPress={() => navigation.navigate("Shop")}
              style={({ pressed }) => [styles.altLink, pressed && styles.pressed]}
            >
              <Text style={styles.altLinkText}>Buscar en compras</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    maxWidth: 430,
    width: "100%",
    alignSelf: "center",
  },
  topBar: {
    height: 48,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backChevron: {
    color: colors.label,
    fontSize: 34,
    lineHeight: 34,
    marginTop: -2,
  },
  topTitle: {
    ...type.headline,
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    gap: 14,
  },
  photo: {
    width: "100%",
    aspectRatio: 0.9,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceRaised,
  },
  card: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 8,
  },
  store: {
    ...type.caption,
    color: colors.secondary,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  name: {
    ...type.title2,
    fontSize: 22,
    lineHeight: 28,
  },
  price: {
    ...type.headline,
    fontSize: 18,
  },
  hint: {
    ...type.footnote,
    marginTop: 4,
    marginBottom: 6,
  },
  altLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  altLinkText: {
    ...type.callout,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
}));
