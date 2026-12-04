import { useTheme } from "../theme/ThemeContext";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { askShopSearch } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_TOKENS } from "../auth/session";
import { AppTab, FloatingTabBar } from "../components/FloatingTabBar";
import { ShopProductCatalog } from "../components/ShopProductCatalog";
import { MenuIcon } from "../components/TabIcons";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { SideDrawer } from "../components/SideDrawer";
import { RootStackParamList } from "../navigation/types";
import { ShopProduct } from "../shop/types";
import { readVisitedProducts } from "../shop/visitedProducts";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";

const brandMark = require("../../assets/dovane-wordmark.png");

type Props = NativeStackScreenProps<RootStackParamList, "Shop">;
type ShopMode = "idle" | "recommend" | "search";

export default function ShopView({ navigation, route }: Props) {
  const { mode: themeMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();
  const [tab, setTab] = useState<AppTab>("shop");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<ShopMode>("idle");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [error, setError] = useState("");

  const fullName = session?.name?.trim() || "";
  const shortName = fullName.split(/\s+/)[0] || "Usuario";

  useEffect(() => {
    const start = route.params?.mode;
    if (start === "recommend") {
      void runRecommend();
    }
  }, [route.params?.mode]);

  async function handleSignOut() {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });
  }

  function onSelectTab(next: AppTab) {
    setTab(next);
    if (next === "shop") return;
    if (next === "home") {
      navigation.navigate("Home");
      return;
    }
    if (next === "outfits") {
      navigation.navigate("CreateOutfit");
      return;
    }
    if (next === "closet") {
      navigation.navigate("Closet");
      return;
    }
  }

  async function loadContext() {
    const visited = await readVisitedProducts();
    return {
      profile: {
        name: session?.name,
        heightCm: session?.metrics?.heightCm,
        weightKg: session?.metrics?.weightKg,
        topSize: session?.metrics?.topSize,
        pantsSize: session?.metrics?.pantsSize,
        shoeSize: session?.metrics?.shoeSize,
      },
      visited: visited.slice(0, 8).map((item) => ({
        name: item.name,
        priceLabel: item.priceLabel,
      })),
    };
  }

  async function runRecommend() {
    setMode("recommend");
    setBusy(true);
    setError("");
    setProducts([]);
    setReply("");
    try {
      const context = await loadContext();
      const result = await askShopSearch({
        mode: "recommend",
        ...context,
      });
      setReply(result.reply);
      setProducts(result.products);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo buscar en tiendas reales.");
    } finally {
      setBusy(false);
    }
  }

  async function runSearch() {
    const text = query.trim();
    if (text.length < 2 || busy) return;
    setMode("search");
    setBusy(true);
    setError("");
    setProducts([]);
    setReply("");
    try {
      const context = await loadContext();
      const result = await askShopSearch({
        mode: "search",
        query: text,
        ...context,
      });
      setReply(result.reply);
      setProducts(result.products);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo buscar en tiendas reales.");
    } finally {
      setBusy(false);
    }
  }

  const exact = products.filter((item) => item.match === "exact");
  const similar = products.filter((item) => item.match === "similar");

  return (
    <View style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topBar}>
          <Pressable hitSlop={8} style={styles.topBtn} onPress={() => setMenuOpen(true)}>
            <MenuIcon size={22} color={colors.label} />
          </Pressable>
          <Image
            source={brandMark}
            style={[styles.brand, themeMode === "light" && styles.brandDark]}
            resizeMode="contain"
            accessibilityLabel="DOVANE"
          />
          <Pressable hitSlop={8} style={styles.topBtn} onPress={() => navigation.navigate("Profile")}>
            <ProfileAvatar uri={session?.avatarUri} name={fullName || shortName} size={34} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.kicker}>COMPRAS</Text>
          <Text style={styles.title}>Encuentra tu próxima prenda</Text>
          <Text style={styles.subtitle}>
            VANE recomienda según tu estilo, o dile qué buscas y te trae catálogo con precio y enlace.
          </Text>

          <Pressable
            onPress={() => void runRecommend()}
            disabled={busy}
            style={({ pressed }) => [
              styles.vaneBtn,
              busy && mode === "recommend" && styles.btnDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.vaneBtnText}>Recomendaciones de VANE</Text>
          </Pressable>

          <View style={styles.searchBox}>
            <Text style={styles.searchLabel}>¿Qué quieres?</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Ej. chamarra negra para frío, tenis blancos…"
              placeholderTextColor={colors.tertiary}
              style={styles.input}
              multiline
              maxLength={220}
              editable={!busy}
            />
            <Pressable
              onPress={() => void runSearch()}
              disabled={busy || query.trim().length < 2}
              style={({ pressed }) => [
                styles.searchBtn,
                (busy || query.trim().length < 2) && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.searchBtnText}>Buscar</Text>
            </Pressable>
          </View>

          {busy ? (
            <View style={styles.loading}>
              <ActivityIndicator color={vaneGold(themeMode).solid} />
              <Text style={styles.loadingText}>VANE está buscando prendas…</Text>
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {!busy && reply ? <Text style={styles.reply}>{reply}</Text> : null}

          {!busy && exact.length > 0 ? (
            <ShopProductCatalog
              title={mode === "search" ? "COINCIDENCIAS" : "RECOMENDADAS"}
              products={exact}
            />
          ) : null}

          {!busy && similar.length > 0 ? (
            <ShopProductCatalog title="SIMILARES" products={similar} />
          ) : null}
        </ScrollView>

        <FloatingTabBar active={tab} onChange={onSelectTab} />
      </View>

      <SideDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab={tab}
        onSelectTab={onSelectTab}
        userName={fullName || shortName}
        avatarUri={session?.avatarUri}
        tokens={session?.tokens ?? DEFAULT_TOKENS}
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
  brand: {
    width: 128,
    height: 24,
  },
  brandDark: {
    tintColor: "#000000",
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 120,
    gap: 14,
  },
  kicker: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.2,
    color: colors.secondary,
  },
  title: {
    ...type.title2,
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    ...type.callout,
  },
  vaneBtn: {
    height: 52,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: vaneGold(getThemeMode()).solid,
    alignItems: "center",
    justifyContent: "center",
  },
  vaneBtnText: {
    ...type.headline,
    color: colors.bg,
  },
  searchBox: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
  },
  searchLabel: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 0.8,
    color: colors.secondary,
  },
  input: {
    minHeight: 72,
    maxHeight: 120,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    color: colors.label,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...type.callout,
  },
  searchBtn: {
    height: 44,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnText: {
    ...type.headline,
    color: colors.bg,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  loadingText: {
    ...type.callout,
    color: vaneGold(getThemeMode()).solid,
  },
  reply: {
    ...type.callout,
    color: colors.secondary,
  },
  error: {
    ...type.footnote,
    color: colors.danger,
  },
  pressed: {
    opacity: 0.75,
  },
}));
