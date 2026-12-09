import { useTheme } from "../theme/ThemeContext";
import { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListSkeleton } from "../components/ClosetSkeleton";
import { RootStackParamList } from "../navigation/types";
import { readVisitedProducts, VisitedProduct } from "../shop/visitedProducts";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "RecentlyViewed">;

export default function RecentlyViewedView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<VisitedProduct[]>([]);
  const [booting, setBooting] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readVisitedProducts()
        .then((list) => {
          if (alive) setItems(list);
        })
        .catch(() => {
          if (alive) setItems([]);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  function openItem(item: VisitedProduct) {
    navigation.navigate("SavedShopProduct", {
      id: item.id,
      name: item.name,
      priceLabel: item.priceLabel,
      imageUri: item.imageUri,
      store: item.store,
      productUrl: item.productUrl,
    });
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Vistos recientemente</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
      >
        {booting ? (
          <ListSkeleton />
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Aún no hay visitas</Text>
            <Text style={styles.emptyBody}>Las prendas que veas en Compras aparecen aquí.</Text>
            <Pressable
              onPress={() => navigation.navigate("Shop")}
              style={({ pressed }) => [styles.exploreBtn, pressed && styles.pressed]}
            >
              <Text style={styles.exploreBtnText}>Ir a compras</Text>
            </Pressable>
          </View>
        ) : (
          items.map((item) => (
            <Pressable
              key={`${item.id}-${item.visitedAt}`}
              onPress={() => openItem(item)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <Image source={{ uri: item.imageUri }} style={styles.photo} resizeMode="cover" />
              <View style={styles.meta}>
                {item.store ? <Text style={styles.store}>{item.store}</Text> : null}
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.price}>{item.priceLabel}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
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
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 12,
  },
  empty: {
    marginTop: 28,
    padding: 20,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    gap: 10,
  },
  emptyTitle: {
    ...type.headline,
  },
  emptyBody: {
    ...type.callout,
  },
  exploreBtn: {
    marginTop: 6,
    height: 44,
    borderRadius: radius.control,
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  exploreBtnText: {
    ...type.headline,
    color: colors.bg,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 10,
  },
  photo: {
    width: 72,
    height: 88,
    borderRadius: 10,
    backgroundColor: colors.surfaceRaised,
  },
  meta: {
    flex: 1,
    gap: 3,
  },
  store: {
    ...type.caption,
    color: colors.secondary,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  name: {
    ...type.headline,
    fontSize: 15,
    lineHeight: 19,
  },
  price: {
    ...type.callout,
  },
  chevron: {
    color: colors.secondary,
    fontSize: 26,
    lineHeight: 26,
  },
  pressed: {
    opacity: 0.75,
  },
}));
