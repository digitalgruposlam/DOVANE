import { useTheme } from "../theme/ThemeContext";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_TOKENS } from "../auth/session";
import { AppTab, FloatingTabBar } from "../components/FloatingTabBar";
import { HomeSkeleton } from "../components/ClosetSkeleton";
import { OutfitCatalog } from "../components/OutfitCatalog";
import { ScanProgressBadge } from "../components/ScanProgressBadge";
import { MenuIcon } from "../components/TabIcons";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { SavedToast } from "../components/SavedToast";
import { SideDrawer } from "../components/SideDrawer";
import { RootStackParamList } from "../navigation/types";
import { readTodayPlannedOutfit, SavedOutfit } from "../outfit/savedOutfits";
import { GarmentCategory, RecommendedOutfit } from "../outfit/types";
import { WardrobeItem } from "../outfit/wardrobe";
import { readVisitedProducts, VisitedProduct } from "../shop/visitedProducts";
import { colors, radius, type, liveStyles } from "../theme/ios";

const brandMark = require("../../assets/dovane-wordmark.png");

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

function pieceCategory(item: WardrobeItem): GarmentCategory {
  const text = `${item.subtype} ${item.name}`.toLowerCase();
  const jacket = /chamarra|chaqueta|jacket|abrigo|sudadera|hoodie/.test(text);
  if (item.step === "abajo") return "pantalon";
  if (item.step === "calzado") return "calzado";
  if (item.step === "extras") return jacket ? "chaqueta" : "accesorios";
  return jacket ? "chaqueta" : "camiseta";
}

function toHomeOutfit(entry: SavedOutfit): RecommendedOutfit {
  return {
    id: entry.id,
    title: entry.title,
    subtitle: "Lo que planeaste para hoy",
    pieces: entry.items.map((item) => ({
      id: item.id,
      category: pieceCategory(item),
      label: item.name,
      imageUri: item.imageUri || undefined,
    })),
  };
}

export default function HomeView({ navigation, route }: Props) {
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();
  const [tab, setTab] = useState<AppTab>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [visited, setVisited] = useState<VisitedProduct[]>([]);
  const [outfit, setOutfit] = useState<RecommendedOutfit | null>(null);
  const [booting, setBooting] = useState(true);
  const fullName = session?.name?.trim() || route.params?.name?.trim() || "";
  const name = fullName.split(/\s+/)[0] || "Usuario";
  const tokens = session?.tokens ?? DEFAULT_TOKENS;
  const featured = visited[0] ?? null;

  useEffect(() => {
    const flash = route.params?.flashMessage;
    if (!flash) return;
    setToastMessage(flash);
    navigation.setParams({ flashMessage: undefined });
  }, [route.params?.flashMessage, navigation]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([readVisitedProducts(), readTodayPlannedOutfit()])
        .then(([list, planned]) => {
          if (!alive) return;
          setVisited(list);
          setOutfit(planned ? toHomeOutfit(planned) : null);
        })
        .catch(() => {
          if (!alive) return;
          setVisited([]);
          setOutfit(null);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  function onSelectTab(next: AppTab) {
    setTab(next);
    if (next === "outfits") {
      navigation.navigate("CreateOutfit");
      return;
    }
    if (next === "shop") {
      navigation.navigate("Shop");
      return;
    }
    if (next === "closet") {
      navigation.navigate("Closet");
      return;
    }
    if (next === "home") return;
  }

  async function handleSignOut() {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topBar}>
          <View style={styles.menuSide}>
            <Pressable hitSlop={8} style={styles.topBtn} onPress={() => setMenuOpen(true)}>
              <MenuIcon size={22} color={colors.label} />
            </Pressable>
            <ScanProgressBadge />
          </View>
          <Image
            source={brandMark}
            style={[styles.brand, mode === "light" && styles.brandDark]}
            resizeMode="contain"
            accessibilityLabel="DOVANE"
          />
          <Pressable hitSlop={8} style={styles.topBtn} onPress={() => navigation.navigate("Profile")}>
            <ProfileAvatar uri={session?.avatarUri} name={fullName || name} size={34} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.hello}>Hola {name}, te ves bien hoy</Text>

          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            onPress={() => navigation.navigate("CreateOutfit", { quickAt: Date.now() })}
          >
            <Text style={styles.primaryText}>CREAR OUTFIT RÁPIDO</Text>
          </Pressable>

          {booting ? (
            <HomeSkeleton />
          ) : outfit ? (
            <View style={styles.outfitBlock}>
              <View style={styles.outfitHead}>
                <Text style={styles.cardKicker}>OUTFIT RECOMENDADO</Text>
                <Text style={styles.cardTitle}>{outfit.title}</Text>
                <Text style={styles.cardBody}>{outfit.subtitle}</Text>
              </View>

              <OutfitCatalog pieces={outfit.pieces} />

              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                onPress={() => navigation.navigate("Planner")}
              >
                <Text style={styles.secondaryText}>PLANIFICADOR</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.outfitBlock}>
              <Text style={styles.cardKicker}>OUTFIT RECOMENDADO</Text>
              <Text style={styles.cardTitle}>Aún no hay outfit para hoy</Text>
              <Text style={styles.cardBody}>
                Cuando registres prendas y armes un look, aquí verás la composición con tus fotos reales.
              </Text>
              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                onPress={() => navigation.navigate("Planner")}
              >
                <Text style={styles.secondaryText}>PLANIFICADOR</Text>
              </Pressable>
            </View>
          )}

          {booting ? null : (
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Prendas para ti</Text>
            <Pressable
              onPress={() =>
                featured
                  ? navigation.navigate("RecentlyViewed")
                  : navigation.navigate("Shop")
              }
              hitSlop={8}
            >
              <Text style={styles.sectionLink}>
                {featured ? "Vista recientemente" : "Explorar"}
              </Text>
            </Pressable>
          </View>
          )}

          {booting ? null : featured ? (
            <>
              <Pressable
                style={({ pressed }) => [styles.feature, pressed && styles.pressed]}
                onPress={() =>
                  navigation.navigate("SavedShopProduct", {
                    id: featured.id,
                    name: featured.name,
                    priceLabel: featured.priceLabel,
                    imageUri: featured.imageUri,
                    store: featured.store,
                    productUrl: featured.productUrl,
                  })
                }
              >
                <Image
                  source={{ uri: featured.imageUri }}
                  style={styles.featurePhoto}
                  resizeMode="cover"
                />
                <View style={styles.featureMeta}>
                  <View style={styles.featureCopy}>
                    <Text style={styles.featureName} numberOfLines={2}>
                      {featured.name}
                    </Text>
                    <Text style={styles.featurePrice}>{featured.priceLabel}</Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </View>
              </Pressable>

              {visited.slice(1, 4).length > 0 ? (
                <View style={styles.visitedRow}>
                  {visited.slice(1, 4).map((item) => (
                    <Pressable
                      key={item.id}
                      style={({ pressed }) => [styles.visitedCard, pressed && styles.pressed]}
                      onPress={() =>
                        navigation.navigate("SavedShopProduct", {
                          id: item.id,
                          name: item.name,
                          priceLabel: item.priceLabel,
                          imageUri: item.imageUri,
                          store: item.store,
                          productUrl: item.productUrl,
                        })
                      }
                    >
                      <Image
                        source={{ uri: item.imageUri }}
                        style={styles.visitedPhoto}
                        resizeMode="cover"
                      />
                      <Text style={styles.visitedName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.exploreCard, pressed && styles.pressed]}
              onPress={() => navigation.navigate("Shop")}
            >
              <Text style={styles.exploreTitle}>Explora y descubre lo que tenemos para ti</Text>
              <Text style={styles.exploreBody}>
                Las recomendaciones se basan en prendas que ya visitaste. Cuando explores compras,
                aquí verás ideas parecidas a lo que te gustó.
              </Text>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => [styles.softBtn, pressed && styles.pressed]}
            onPress={() => navigation.navigate("Closet")}
          >
            <Text style={styles.softText}>ACTUALIZA TU ARMARIO</Text>
          </Pressable>
        </ScrollView>

        <FloatingTabBar active={tab} onChange={onSelectTab} />
      </View>

      <SavedToast
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ""}
        onHide={() => setToastMessage(null)}
      />

      <SideDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab={tab}
        onSelectTab={onSelectTab}
        userName={fullName || name}
        avatarUri={session?.avatarUri}
        tokens={tokens}
        onSignOut={handleSignOut}
        onSelectSetting={(key) => {
          if (key === "profile") navigation.navigate("Profile");
          if (key === "settings") navigation.navigate("Settings");
          if (key === "terms") navigation.navigate("TermsPrivacy");
        }}
        onSelectMyOutfits={() => navigation.navigate("MyOutfits")}
        onSelectPlanner={() => navigation.navigate("Planner")}
        onSelectRecentlyViewed={() => navigation.navigate("RecentlyViewed")}
      />
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
  },
  column: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
  },
  topBar: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  menuSide: {
    minWidth: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  brand: {
    width: 128,
    height: 24,
  },
  brandDark: {
    tintColor: "#000000",
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 120,
    gap: 18,
  },
  hello: {
    ...type.largeTitle,
    fontSize: 32,
    lineHeight: 38,
  },
  primaryBtn: {
    height: 52,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    ...type.headline,
    color: colors.bg,
    letterSpacing: 0.6,
  },
  outfitBlock: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 12,
  },
  outfitHead: {
    gap: 4,
    paddingHorizontal: 2,
  },
  cardKicker: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.2,
    color: colors.secondary,
  },
  cardTitle: {
    ...type.headline,
  },
  cardBody: {
    ...type.callout,
  },
  secondaryBtn: {
    height: 42,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    ...type.headline,
    fontSize: 14,
    letterSpacing: 0.5,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: {
    ...type.title2,
    fontSize: 20,
  },
  sectionLink: {
    ...type.footnote,
    color: colors.secondary,
  },
  feature: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  featurePhoto: {
    width: "100%",
    height: 220,
    backgroundColor: colors.surfaceRaised,
  },
  exploreCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 10,
    minHeight: 160,
    justifyContent: "center",
  },
  exploreTitle: {
    ...type.headline,
    fontSize: 20,
    lineHeight: 26,
  },
  exploreBody: {
    ...type.callout,
  },
  visitedRow: {
    flexDirection: "row",
    gap: 10,
  },
  visitedCard: {
    flex: 1,
    gap: 6,
  },
  visitedPhoto: {
    width: "100%",
    aspectRatio: 0.82,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  visitedName: {
    ...type.caption,
    color: colors.label,
    fontWeight: "600",
  },
  featureMeta: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureCopy: {
    flex: 1,
    gap: 2,
  },
  featureName: {
    ...type.headline,
  },
  featurePrice: {
    ...type.callout,
  },
  chevron: {
    color: colors.secondary,
    fontSize: 28,
    lineHeight: 28,
  },
  softBtn: {
    height: 50,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  softText: {
    ...type.headline,
    letterSpacing: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
}));
