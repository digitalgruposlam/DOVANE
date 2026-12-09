import { useTheme } from "../theme/ThemeContext";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { askShopSearch, askShopVisualSearch } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { useTrialNotice } from "../auth/TrialNotice";
import { DEFAULT_TOKENS } from "../auth/session";
import { AnimatedShopPlaceholder } from "../components/AnimatedShopPlaceholder";
import { AppTab, FloatingTabBar } from "../components/FloatingTabBar";
import { ScanAnalyzingCard } from "../components/ScanAnalyzingCard";
import { ScanProgressBadge } from "../components/ScanProgressBadge";
import { ShopFiltersCoach } from "../components/ShopFiltersCoach";
import { ShopFiltersPanel } from "../components/ShopFiltersPanel";
import { ShopProductCatalog } from "../components/ShopProductCatalog";
import { CameraIcon, FiltersIcon, MenuIcon } from "../components/TabIcons";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { SideDrawer } from "../components/SideDrawer";
import { useKeyboardHeight } from "../hooks/useKeyboardHeight";
import { RootStackParamList } from "../navigation/types";
import { looksLikeOutfitRequest } from "../shop/outfitIntent";
import {
  countActiveShopFilters,
  DEFAULT_SHOP_FILTERS,
  readLocalShopFilters,
  writeLocalShopFilters,
  type ShopFilters,
} from "../shop/shopFilters";
import {
  readShopFiltersCoachSeen,
  writeShopFiltersCoachSeen,
} from "../shop/shopFiltersCoach";
import { readShopSessionCache, writeShopSessionCache } from "../shop/shopSessionCache";
import { OutfitSlotRole, ShopProduct } from "../shop/types";
import { readVisitedProducts } from "../shop/visitedProducts";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";
import { normalizeCapturedImage } from "../utils/normalizeImage";

const brandMark = require("../../assets/dovane-wordmark.png");

const OUTFIT_SLOT_ORDER: OutfitSlotRole[] = ["arriba", "abajo", "calzado", "extra"];

type Props = NativeStackScreenProps<RootStackParamList, "Shop">;
type ShopMode = "idle" | "recommend" | "search" | "outfit" | "visual";

export default function ShopView({ navigation, route }: Props) {
  const { mode: themeMode } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { session, signOut } = useAuth();
  const { noteSpend, explainTrial, guardTokens } = useTrialNotice();
  const [tab, setTab] = useState<AppTab>("shop");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<ShopMode>("idle");
  const [query, setQuery] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [error, setError] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoSize, setPhotoSize] = useState<{ width?: number; height?: number }>({});
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [scanCaption, setScanCaption] = useState("Analizando prenda…");
  const [filters, setFilters] = useState<ShopFilters>(DEFAULT_SHOP_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersReady, setFiltersReady] = useState(false);
  const [coachVisible, setCoachVisible] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const searchY = useRef(0);

  const fullName = session?.name?.trim() || "";
  const shortName = fullName.split(/\s+/)[0] || "Usuario";
  const keyboardOpen = keyboardHeight > 0;
  const scrollBottomPad =
    120 + (keyboardOpen ? Math.max(0, keyboardHeight - Math.max(insets.bottom, 0)) : 0);
  const activeFilterCount = countActiveShopFilters(filters);
  const showAnimatedPlaceholder = query.trim().length === 0 && !inputFocused;

  useEffect(() => {
    void (async () => {
      const cached = readShopSessionCache();
      const local = await readLocalShopFilters();
      if (cached) {
        setMode(cached.mode);
        setQuery(cached.query);
        setReply(cached.reply);
        setProducts(cached.products);
        setError(cached.error);
        setPhotoUri(cached.photoUri);
        setFilters(cached.filters ?? local);
      } else {
        setFilters(local);
      }
      setFiltersReady(true);
      const seen = await readShopFiltersCoachSeen();
      if (!seen && !cached?.products.length) setCoachVisible(true);
    })();
  }, []);

  async function dismissCoach() {
    setCoachVisible(false);
    await writeShopFiltersCoachSeen();
  }

  useEffect(() => {
    if (!filtersReady) return;
    void writeLocalShopFilters(filters);
  }, [filters, filtersReady]);

  useEffect(() => {
    if (!filtersReady) return;
    writeShopSessionCache({
      mode,
      query,
      reply,
      products,
      error,
      photoUri,
      filters,
    });
  }, [mode, query, reply, products, error, photoUri, filters, filtersReady]);

  useEffect(() => {
    const start = route.params?.mode;
    if (start === "recommend") {
      void runRecommendPieces();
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
    const profile = {
      name: session?.name,
      heightCm: session?.metrics?.heightCm,
      weightKg: session?.metrics?.weightKg,
      topSize: filters.useMySizes ? session?.metrics?.topSize : undefined,
      pantsSize: filters.useMySizes ? session?.metrics?.pantsSize : undefined,
      shoeSize: filters.useMySizes ? session?.metrics?.shoeSize : undefined,
      dressPreference: session?.dressPreference,
    };
    return {
      profile,
      filters: {
        maxBudgetMxn: filters.maxBudgetMxn,
        sort: filters.sort,
        condition: filters.condition,
        useMySizes: filters.useMySizes,
      },
      visited: visited.slice(0, 8).map((item) => ({
        name: item.name,
        priceLabel: item.priceLabel,
      })),
    };
  }

  async function runRecommendPieces() {
    if (guardTokens(4)) return;
    setMode("recommend");
    setBusy(true);
    setError("");
    setPhotoUri(null);
    setProducts([]);
    setReply("");
    try {
      const context = await loadContext();
      const result = await askShopSearch({
        email: session?.email,
        mode: "recommend",
        ...context,
      });
      await noteSpend(result.tokens);
      setReply(result.reply);
      setProducts(result.products);
    } catch (cause) {
      if (explainTrial(cause)) {
        setError("");
        return;
      }
      setError(cause instanceof Error ? cause.message : "No se pudo buscar en tiendas reales.");
    } finally {
      setBusy(false);
    }
  }

  async function runOutfit(contextQuery?: string) {
    if (guardTokens(4)) return;
    setMode("outfit");
    setBusy(true);
    setError("");
    setPhotoUri(null);
    setProducts([]);
    setReply("");
    try {
      const context = await loadContext();
      const result = await askShopSearch({
        email: session?.email,
        mode: "outfit",
        query: contextQuery?.trim() || undefined,
        ...context,
      });
      await noteSpend(result.tokens);
      setReply(result.reply);
      setProducts(result.products);
    } catch (cause) {
      if (explainTrial(cause)) {
        setError("");
        return;
      }
      setError(cause instanceof Error ? cause.message : "No se pudo armar el outfit.");
    } finally {
      setBusy(false);
    }
  }

  async function runSearch() {
    const text = query.trim();
    if (text.length < 2 || busy) return;
    if (guardTokens(4)) return;

    if (looksLikeOutfitRequest(text)) {
      await runOutfit(text);
      return;
    }

    setMode("search");
    setBusy(true);
    setError("");
    setPhotoUri(null);
    setProducts([]);
    setReply("");
    try {
      const context = await loadContext();
      const result = await askShopSearch({
        email: session?.email,
        mode: "search",
        query: text,
        ...context,
      });
      await noteSpend(result.tokens);
      setReply(result.reply);
      setProducts(result.products);
    } catch (cause) {
      if (explainTrial(cause)) {
        setError("");
        return;
      }
      setError(cause instanceof Error ? cause.message : "No se pudo buscar en tiendas reales.");
    } finally {
      setBusy(false);
    }
  }

  function togglePhotoMenu() {
    if (busy) return;
    setPhotoMenuOpen((open) => !open);
  }

  async function runVisualSearch(source: "library" | "camera") {
    if (busy) return;
    if (guardTokens(8)) return;
    setPhotoMenuOpen(false);
    setError("");

    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError("Necesitas permitir la cámara para buscar por foto.");
        return;
      }
    } else {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Necesitas permitir la galería para buscar por foto.");
        return;
      }
    }

    const picked =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.8,
            exif: true,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.8,
            exif: true,
            base64: true,
          });

    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];

    setMode("visual");
    setBusy(true);
    setAnalyzingPhoto(true);
    setScanCaption("Analizando prenda…");
    setProducts([]);
    setReply("");
    setPhotoUri(asset.uri);
    setPhotoSize({ width: asset.width, height: asset.height });

    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, searchY.current - 24), animated: true });
    });

    try {
      const normalized = await normalizeCapturedImage({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        exif: asset.exif as Record<string, unknown> | undefined,
      });
      setPhotoUri(normalized.uri);
      setPhotoSize({ width: normalized.width, height: normalized.height });
      const imageBase64 = normalized.base64 ?? (await readUriAsBase64(normalized.uri));
      setScanCaption("Leyendo el look…");
      const context = await loadContext();
      setScanCaption("Buscando prendas parecidas…");
      const result = await askShopVisualSearch({
        email: session?.email,
        imageBase64,
        mimeType: normalized.mimeType,
        profile: context.profile,
        filters: context.filters,
      });
      await noteSpend(result.tokens);
      setReply(result.reply || "Encontré prendas parecidas a tu foto.");
      setProducts(result.products);
      const labels = Array.from(
        new Set(result.products.map((item) => item.slotLabel).filter(Boolean)),
      );
      if (labels.length) {
        setQuery(labels.slice(0, 3).join(" · "));
      }
    } catch (cause) {
      if (explainTrial(cause)) {
        setError("");
        setProducts([]);
        return;
      }
      setError(cause instanceof Error ? cause.message : "No se pudo buscar con esa foto.");
      setProducts([]);
    } finally {
      setAnalyzingPhoto(false);
      setBusy(false);
    }
  }

  const exact = products.filter((item) => item.match === "exact" && !item.slot);
  const similar = products.filter((item) => item.match === "similar" && !item.slot);

  const lookSections = useMemo(() => {
    if (mode !== "outfit" && mode !== "visual") return [];
    // Una sección por label (gorra y bolso no se mezclan aunque ambos sean "extra").
    const order: string[] = [];
    const map = new Map<string, { role: OutfitSlotRole; label: string; items: ShopProduct[] }>();
    for (const item of products) {
      if (!item.slot) continue;
      const label = (item.slotLabel || roleLabel(item.slot)).trim() || roleLabel(item.slot);
      const key = `${item.slot}::${label.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
        continue;
      }
      order.push(key);
      map.set(key, { role: item.slot, label, items: [item] });
    }
    return order
      .map((key) => map.get(key)!)
      .sort(
        (a, b) =>
          OUTFIT_SLOT_ORDER.indexOf(a.role) - OUTFIT_SLOT_ORDER.indexOf(b.role) ||
          a.label.localeCompare(b.label, "es"),
      );
  }, [mode, products]);

  function focusSearch() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(0, searchY.current - 24),
        animated: true,
      });
    });
  }

  useEffect(() => {
    if (keyboardOpen) focusSearch();
  }, [keyboardOpen]);

  const loadingLabel =
    mode === "outfit"
      ? "VANE está armando tu outfit…"
      : mode === "visual"
        ? "VANE está buscando prendas parecidas…"
        : "VANE está buscando prendas…";

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
          <View style={styles.topBar}>
            <View style={[styles.topSide, styles.menuSide]}>
              <Pressable hitSlop={8} style={styles.topBtn} onPress={() => setMenuOpen(true)}>
                <MenuIcon size={22} color={colors.label} />
              </Pressable>
              <ScanProgressBadge />
            </View>
            <Image
              source={brandMark}
              style={[styles.brand, themeMode === "light" && styles.brandDark]}
              resizeMode="contain"
              accessibilityLabel="DOVANE"
            />
            <View style={[styles.topSide, styles.topRight]}>
              <Pressable
                hitSlop={8}
                accessibilityLabel="Filtros de compra"
                style={({ pressed }) => [
                  styles.filterBtn,
                  coachVisible && styles.filterBtnGlow,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  if (coachVisible) void dismissCoach();
                  setFiltersOpen(true);
                }}
              >
                <FiltersIcon size={20} color={colors.label} />
                {activeFilterCount > 0 ? (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                  </View>
                ) : null}
              </Pressable>
              <Pressable hitSlop={8} style={styles.topBtn} onPress={() => navigation.navigate("Profile")}>
                <ProfileAvatar uri={session?.avatarUri} name={fullName || shortName} size={34} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.scroll, { paddingBottom: scrollBottomPad }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
          >
            <Text style={styles.kicker}>COMPRAS</Text>
            <Text style={styles.title}>Encuentra tu próxima prenda</Text>
            <Text style={styles.subtitle}>Busca, pide ideas a VANE o sube una foto.</Text>

            <Pressable
              onPress={() => {
                if (coachVisible) void dismissCoach();
                setFiltersOpen(true);
              }}
              style={({ pressed }) => [
                styles.filterHint,
                coachVisible && styles.filterHintGlow,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.filterHintText}>
                {filters.maxBudgetMxn != null
                  ? `Hasta $${filters.maxBudgetMxn.toLocaleString("es-MX")} MXN`
                  : "Presupuesto"}
              </Text>
              <Text style={styles.filterHintLink}>Ajustar</Text>
            </Pressable>

            <Pressable
              onPress={() => void runOutfit()}
              disabled={busy}
              style={({ pressed }) => [
                styles.vaneBtn,
                busy && mode === "outfit" && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.vaneBtnText}>Outfit de VANE</Text>
            </Pressable>

            <Pressable
              onPress={() => void runRecommendPieces()}
              disabled={busy}
              style={({ pressed }) => [
                styles.secondaryBtn,
                busy && mode === "recommend" && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Prendas para ti</Text>
            </Pressable>

            <View
              style={styles.searchBox}
              onLayout={(event) => {
                searchY.current = event.nativeEvent.layout.y;
              }}
            >
              <Text style={styles.searchLabel}>Dile a VANE qué buscas</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder=""
                  placeholderTextColor={colors.tertiary}
                  style={styles.input}
                  multiline
                  maxLength={220}
                  editable={!busy}
                  onFocus={() => {
                    setInputFocused(true);
                    focusSearch();
                  }}
                  onBlur={() => setInputFocused(false)}
                />
                <AnimatedShopPlaceholder visible={showAnimatedPlaceholder} />
              </View>

              <View style={styles.searchActions}>
                <Pressable
                  onPress={togglePhotoMenu}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.photoBtn,
                    (photoMenuOpen || analyzingPhoto) && styles.photoBtnOn,
                    busy && styles.btnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <CameraIcon size={18} color={colors.label} />
                  <Text style={styles.photoBtnText}>Foto</Text>
                </Pressable>
                <Pressable
                  onPress={() => void runSearch()}
                  disabled={busy || query.trim().length < 2}
                  style={({ pressed }) => [
                    styles.searchBtn,
                    styles.searchBtnFlex,
                    (busy || query.trim().length < 2) && styles.btnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.searchBtnText}>Buscar</Text>
                </Pressable>
              </View>

              {photoMenuOpen ? (
                <View style={styles.photoMenu}>
                  <Pressable
                    disabled={busy}
                    onPress={() => void runVisualSearch("library")}
                    style={({ pressed }) => [styles.photoMenuBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.photoMenuTitle}>Galería</Text>
                    <Text style={styles.photoMenuSub}>Pinterest, screenshots o fotos</Text>
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={() => void runVisualSearch("camera")}
                    style={({ pressed }) => [styles.photoMenuBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.photoMenuTitle}>Cámara</Text>
                    <Text style={styles.photoMenuSub}>Tomar foto de la prenda</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {photoUri && (analyzingPhoto || mode === "visual") ? (
              <ScanAnalyzingCard
                uri={photoUri}
                width={photoSize.width}
                height={photoSize.height}
                analyzing={analyzingPhoto}
                caption={
                  analyzingPhoto
                    ? scanCaption
                    : error
                      ? "Revisa la foto e intenta de nuevo"
                      : "Listo"
                }
              />
            ) : null}

            {busy && !analyzingPhoto ? (
              <View style={styles.loading}>
                <ActivityIndicator color={vaneGold(themeMode).solid} />
                <Text style={styles.loadingText}>{loadingLabel}</Text>
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {!busy && reply ? <Text style={styles.reply}>{reply}</Text> : null}

            {!busy && (mode === "outfit" || mode === "visual")
              ? lookSections.map((section) => (
                  <ShopProductCatalog
                    key={`${section.role}-${section.label}`}
                    title={section.label.toUpperCase()}
                    products={section.items}
                  />
                ))
              : null}

            {!busy &&
            (mode === "outfit" || mode === "visual") &&
            lookSections.length === 0 &&
            products.length > 0 ? (
              <ShopProductCatalog
                title={mode === "visual" ? "PARECIDAS A TU FOTO" : "OUTFIT"}
                products={products}
              />
            ) : null}

            {!busy && mode !== "outfit" && mode !== "visual" && exact.length > 0 ? (
              <ShopProductCatalog
                title={mode === "search" ? "COINCIDENCIAS" : "RECOMENDADAS"}
                products={exact}
              />
            ) : null}

            {!busy && mode !== "outfit" && mode !== "visual" && similar.length > 0 ? (
              <ShopProductCatalog title="SIMILARES" products={similar} />
            ) : null}
          </ScrollView>

          {!keyboardOpen ? <FloatingTabBar active={tab} onChange={onSelectTab} /> : null}
        </View>
      </KeyboardAvoidingView>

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

      <ShopFiltersPanel
        visible={filtersOpen}
        filters={filters}
        activeCount={activeFilterCount}
        onChange={setFilters}
        onClose={() => setFiltersOpen(false)}
      />

      <ShopFiltersCoach
        visible={coachVisible && !filtersOpen && !menuOpen}
        topInset={insets.top}
        onDismiss={() => void dismissCoach()}
        onOpenFilters={() => {
          void dismissCoach();
          setFiltersOpen(true);
        }}
      />
    </View>
  );
}

function roleLabel(role: OutfitSlotRole) {
  if (role === "arriba") return "Arriba";
  if (role === "abajo") return "Abajo";
  if (role === "calzado") return "Calzado";
  return "Extra";
}

async function readUriAsBase64(uri: string) {
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.readAsDataURL(blob);
  });
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
  },
  flex: {
    flex: 1,
    width: "100%",
  },
  column: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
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
  topSide: {
    width: 88,
    flexDirection: "row",
    alignItems: "center",
  },
  topRight: {
    justifyContent: "flex-end",
    gap: 0,
  },
  filterBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  filterBtnGlow: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: vaneGold(getThemeMode()).solid,
    zIndex: 50,
  },
  filterBadge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: vaneGold(getThemeMode()).solid,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    color: colors.bg,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  menuSide: {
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
    paddingTop: 12,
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
  filterHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterHintGlow: {
    borderColor: vaneGold(getThemeMode()).solid,
    borderWidth: 1.5,
    zIndex: 50,
  },
  filterHintText: {
    ...type.footnote,
    color: colors.secondary,
    flex: 1,
  },
  filterHintLink: {
    ...type.footnote,
    fontWeight: "700",
    color: colors.label,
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
  secondaryBtn: {
    height: 48,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    ...type.headline,
    color: colors.label,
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
  inputWrap: {
    position: "relative",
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
  searchActions: {
    flexDirection: "row",
    gap: 8,
  },
  photoBtn: {
    height: 44,
    minWidth: 92,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  photoBtnOn: {
    borderColor: colors.label,
  },
  photoBtnText: {
    ...type.headline,
    fontSize: 14,
    color: colors.label,
  },
  photoMenu: {
    gap: 8,
  },
  photoMenuBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 2,
  },
  photoMenuTitle: {
    ...type.headline,
    fontSize: 15,
  },
  photoMenuSub: {
    ...type.caption,
    color: colors.secondary,
  },
  searchBtn: {
    height: 44,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnFlex: {
    flex: 1,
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
