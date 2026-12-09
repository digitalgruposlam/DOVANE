import { useTheme } from "../theme/ThemeContext";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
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
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_TOKENS } from "../auth/session";
import { AppTab, FloatingTabBar } from "../components/FloatingTabBar";
import { ClosetSkeleton } from "../components/ClosetSkeleton";
import { OutfitLookboard } from "../components/OutfitLookboard";
import { ScanProgressBadge } from "../components/ScanProgressBadge";
import { PillButton } from "../components/ScreenShell";
import { PlanOutfitModal } from "../components/PlanOutfitModal";
import { MenuIcon } from "../components/TabIcons";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { SavedToast } from "../components/SavedToast";
import { SideDrawer } from "../components/SideDrawer";
import { VaneChat } from "../components/VaneChat";
import { useKeyboardHeight } from "../hooks/useKeyboardHeight";
import { RootStackParamList } from "../navigation/types";
import { PlanDayOption } from "../outfit/planDays";
import { planSavedOutfit, saveOutfit as persistOutfit } from "../outfit/savedOutfits";
import { GARMENT_LABELS, GarmentCategory } from "../outfit/types";
import { readAvailableWardrobe } from "../outfit/userWardrobe";
import { WardrobeItem } from "../outfit/wardrobe";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";

const brandMark = require("../../assets/dovane-wordmark.png");

type Props = NativeStackScreenProps<RootStackParamList, "CreateOutfit">;
type CreateMode = "manual" | "vane";

const EMPTY_SLOTS: { category: GarmentCategory; hint: string }[] = [
  { category: "chaqueta", hint: "Sin prenda" },
  { category: "camiseta", hint: "Sin prenda" },
  { category: "pantalon", hint: "Sin prenda" },
  { category: "calzado", hint: "Sin prenda" },
  { category: "accesorios", hint: "Sin prenda" },
];

const SLOT_POS: Record<GarmentCategory, object> = {
  chaqueta: { top: "8%", right: "10%", width: "38%" },
  camiseta: { top: "12%", left: "10%", width: "36%" },
  pantalon: { top: "42%", left: "28%", width: "34%" },
  calzado: { bottom: "10%", left: "10%", width: "34%" },
  accesorios: { bottom: "12%", right: "12%", width: "28%" },
};

export default function CreateOutfitView({ navigation, route }: Props) {
  const { mode: themeMode } = useTheme();
  const gold = vaneGold(themeMode);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { session, signOut } = useAuth();
  const [tab, setTab] = useState<AppTab>("outfits");
  const [menuOpen, setMenuOpen] = useState(false);
  const openedQuick = route.params?.quickAt ?? null;
  const consumedQuick = useRef<number | null>(null);
  const [mode, setMode] = useState<CreateMode>(openedQuick ? "vane" : "manual");
  const [autoToken, setAutoToken] = useState<number | null>(openedQuick);
  const [quickCopy, setQuickCopy] = useState(Boolean(openedQuick));

  function claimQuick(stamp: number) {
    if (consumedQuick.current === stamp) return false;
    consumedQuick.current = stamp;
    return true;
  }
  const [builtItems, setBuiltItems] = useState<WardrobeItem[]>(route.params?.builtItems ?? []);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [hasData, setHasData] = useState(false);
  const [booting, setBooting] = useState(true);
  const isVane = mode === "vane";

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readAvailableWardrobe()
        .then((list) => {
          if (!alive) return;
          setHasData(list.length > 0);
        })
        .catch(() => {
          if (!alive) return;
          setHasData(false);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  function leaveCreator(message?: string) {
    setPlanOpen(false);
    setToastMessage(null);
    navigation.reset({
      index: 0,
      routes: [
        {
          name: "Home",
          params: {
            name: session?.name,
            flashMessage: message,
          },
        },
      ],
    });
  }

  async function persistAndPlan(items: WardrobeItem[], source: "manual" | "vane") {
    const saved = await persistOutfit({ items, source });
    setLastSavedId(saved.id);
    setBuiltItems(items);
    setToastMessage(null);
    setPlanOpen(true);
  }

  function saveOutfit() {
    if (builtItems.length === 0) return;
    void persistAndPlan(builtItems, "manual");
  }

  function finishAfterSave() {
    leaveCreator("Outfit guardado");
  }

  async function planOutfit(day: PlanDayOption) {
    if (lastSavedId) {
      await planSavedOutfit({
        id: lastSavedId,
        plannedDate: day.date,
        plannedLabel: day.label,
      });
    }
    leaveCreator(`Planificado para ${day.label.toLowerCase()}`);
  }

  useEffect(() => {
    if (route.params?.builtItems) {
      setBuiltItems(route.params.builtItems);
      setMode("manual");
    }
  }, [route.params?.builtItems]);

  useEffect(() => {
    const stamp = route.params?.quickAt;
    if (!stamp || consumedQuick.current === stamp) return;
    setMode("vane");
    setQuickCopy(true);
    setAutoToken(stamp);
  }, [route.params?.quickAt]);

  const fullName = session?.name?.trim() || "";
  const shortName = fullName.split(/\s+/)[0] || "Usuario";

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(18)).current;
  const slotAnims = useRef(EMPTY_SLOTS.map(() => new Animated.Value(0))).current;
  const modeAnim = useRef(new Animated.Value(0)).current;
  const vaneTheme = useRef(new Animated.Value(0)).current;
  const vaneEnter = useRef(new Animated.Value(0)).current;
  const vanePulse = useRef(new Animated.Value(0)).current;
  const [modeWidth, setModeWidth] = useState(300);

  useEffect(() => {
    fade.setValue(0);
    rise.setValue(18);
    slotAnims.forEach((anim) => anim.setValue(0));

    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.spring(rise, { toValue: 0, friction: 8, tension: 80, useNativeDriver: true }),
    ]).start();

    Animated.stagger(
      70,
      slotAnims.map((anim) =>
        Animated.spring(anim, {
          toValue: 1,
          friction: 7,
          tension: 90,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [mode, hasData, fade, rise, slotAnims]);

  useEffect(() => {
    Animated.spring(modeAnim, {
      toValue: mode === "manual" ? 0 : 1,
      useNativeDriver: true,
      friction: 8,
      tension: 120,
    }).start();
  }, [mode, modeAnim]);

  useEffect(() => {
    Animated.timing(vaneTheme, {
      toValue: isVane ? 1 : 0,
      duration: 520,
      useNativeDriver: false,
    }).start();

    if (isVane) {
      vaneEnter.setValue(0);
      Animated.sequence([
        Animated.timing(vaneEnter, { toValue: 1, duration: 480, useNativeDriver: true }),
      ]).start();
    } else {
      vaneEnter.setValue(0);
    }
  }, [isVane, vaneTheme, vaneEnter]);

  useEffect(() => {
    if (!hasData || mode === "vane") {
      vanePulse.stopAnimation();
      vanePulse.setValue(0);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(vanePulse, {
          toValue: 1,
          duration: 1700,
          useNativeDriver: true,
        }),
        Animated.timing(vanePulse, {
          toValue: 0,
          duration: 1700,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [hasData, mode, vanePulse]);

  async function handleSignOut() {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });
  }

  function onSelectTab(next: AppTab) {
    setTab(next);
    if (next === "outfits") return;
    if (next === "home") {
      navigation.navigate("Home");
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
  }

  const thumbW = (modeWidth - 8) / 2;
  const modeThumbX = modeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 4 + thumbW],
  });

  const vaneGlowOpacity = vanePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.28, 0.85],
  });
  const vaneLabelOpacity = vanePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
  });

  const logoWhiteOpacity = vaneTheme.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const logoGoldOpacity = vaneTheme.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const accentColor = vaneTheme.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.label, gold.solid],
  });
  const secondaryAccent = vaneTheme.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.secondary, gold.dim],
  });
  const vaneContentOpacity = vaneEnter.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const vaneContentY = vaneEnter.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });
  const vaneContentScale = vaneEnter.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });

  const iconColor = isVane ? gold.solid : colors.label;
  const tabAccent = isVane ? gold.solid : colors.label;
  const brandIdleTint = themeMode === "light" ? "#000000" : undefined;

  return (
    <View style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topBar}>
          <View style={styles.menuSide}>
            <Pressable hitSlop={8} style={styles.topBtn} onPress={() => setMenuOpen(true)}>
              <MenuIcon size={22} color={iconColor} />
            </Pressable>
            <ScanProgressBadge />
          </View>
          <View style={styles.brandWrap}>
            <Animated.Image
              source={brandMark}
              style={[
                styles.brand,
                { opacity: logoWhiteOpacity, tintColor: brandIdleTint },
              ]}
              resizeMode="contain"
              accessibilityLabel="DOVANE"
            />
            <Animated.Image
              source={brandMark}
              style={[
                styles.brand,
                styles.brandOverlay,
                { opacity: logoGoldOpacity, tintColor: gold.solid },
              ]}
              resizeMode="contain"
              accessibilityLabel="DOVANE"
            />
          </View>
          <Pressable hitSlop={8} style={styles.topBtn} onPress={() => navigation.navigate("Profile")}>
            <ProfileAvatar uri={session?.avatarUri} name={fullName || shortName} size={34} />
          </Pressable>
        </View>

        <Animated.View
          style={[
            styles.body,
            {
              opacity: fade,
              transform: [{ translateY: rise }],
            },
          ]}
        >
          {hasData && isVane ? (
            <View style={styles.vaneShell}>
              <View style={styles.vaneHeader}>
                <View style={styles.kickerRow}>
                  <Animated.Text style={[styles.kicker, styles.kickerFlex, { color: secondaryAccent }]}>
                    VANE · IA
                  </Animated.Text>
                  <Pressable
                    onPress={() => navigation.navigate("MyOutfits")}
                    style={({ pressed }) => [
                      styles.myOutfitsBtn,
                      styles.myOutfitsBtnGold,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.myOutfitsText, styles.myOutfitsTextGold]}>Mis outfits</Text>
                  </Pressable>
                </View>
                <Animated.Text style={[styles.title, { color: accentColor }]}>
                  {quickCopy ? "Outfit rápido" : "Tu stylist personal"}
                </Animated.Text>
                <Animated.Text style={[styles.subtitle, { color: secondaryAccent }]}>
                  {quickCopy ? "Look con tu armario." : "Di el plan y VANE arma el look."}
                </Animated.Text>

                <View
                  style={[
                    styles.modeToggle,
                    { borderColor: isVane ? gold.line : colors.separator },
                  ]}
                  onLayout={(e) => setModeWidth(e.nativeEvent.layout.width)}
                >
                  <Animated.View
                    style={[
                      styles.modeThumb,
                      {
                        width: thumbW,
                        backgroundColor: isVane ? gold.glow : colors.surfaceRaised,
                        transform: [{ translateX: modeThumbX }],
                      },
                    ]}
                  />
                  <Pressable style={styles.modeBtn} onPress={() => setMode("manual")}>
                    <Text style={[styles.modeText, isVane && { color: gold.dim }]}>Manual</Text>
                  </Pressable>
                  <Pressable style={styles.modeBtn} onPress={() => setMode("vane")}>
                    <Text style={[styles.modeText, styles.modeTextOn, { color: gold.solid }]}>
                      VANE · IA
                    </Text>
                  </Pressable>
                </View>
                <Text style={[styles.sectionLabelGold, { color: gold.solid }]}>CHAT CON VANE</Text>
              </View>

              <Animated.View
                style={[
                  styles.vaneChatGrow,
                  {
                    opacity: vaneContentOpacity,
                    transform: [{ translateY: vaneContentY }, { scale: vaneContentScale }],
                  },
                ]}
              >
                <VaneChat
                  key="vane-chat"
                  autoToken={autoToken}
                  claimQuick={claimQuick}
                  onSaved={(items) => {
                    void persistAndPlan(items, "vane");
                  }}
                />
              </Animated.View>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
            >
              {booting ? (
                <ClosetSkeleton count={6} />
              ) : !hasData ? (
                <>
                  <Text style={styles.kicker}>NUEVO LOOK</Text>
                  <Text style={styles.title}>Tu composición está vacía</Text>
                  <Text style={styles.subtitle}>Agrega prendas al armario para armar looks.</Text>

                  <View style={styles.canvas}>
                    {EMPTY_SLOTS.map((slot, index) => (
                      <Animated.View
                        key={slot.category}
                        style={[
                          styles.slot,
                          SLOT_POS[slot.category],
                          {
                            opacity: slotAnims[index],
                            transform: [
                              {
                                scale: slotAnims[index].interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0.86, 1],
                                }),
                              },
                              {
                                translateY: slotAnims[index].interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [12, 0],
                                }),
                              },
                            ],
                          },
                        ]}
                      >
                        <View style={styles.slotGhost} />
                        <Text style={styles.slotLabel}>{GARMENT_LABELS[slot.category]}</Text>
                        <Text style={styles.slotHint}>{slot.hint}</Text>
                      </Animated.View>
                    ))}
                  </View>

                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>Aún no hay datos</Text>
                    <Text style={styles.emptyBody}>
                      Escanea o sube camiseta, pantalón, calzado, chaqueta y accesorios para empezar a crear.
                    </Text>
                  </View>

                  <PillButton label="Actualiza tu armario" onPress={() => navigation.navigate("Closet")} />
                </>
              ) : (
                <>
                  <View style={styles.kickerRow}>
                    <Animated.Text style={[styles.kicker, styles.kickerFlex, { color: secondaryAccent }]}>
                      CREAR OUTFIT
                    </Animated.Text>
                    <Pressable
                      onPress={() => navigation.navigate("MyOutfits")}
                      style={({ pressed }) => [styles.myOutfitsBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.myOutfitsText}>Mis outfits</Text>
                    </Pressable>
                  </View>
                  <Animated.Text style={[styles.title, { color: accentColor }]}>
                    ¿Cómo lo armas?
                  </Animated.Text>
                  <Animated.Text style={[styles.subtitle, { color: secondaryAccent }]}>
                    Manual o VANE.
                  </Animated.Text>

                  <View
                    style={[
                      styles.modeToggle,
                      { borderColor: isVane ? gold.line : colors.separator },
                    ]}
                    onLayout={(e) => setModeWidth(e.nativeEvent.layout.width)}
                  >
                    <Animated.View
                      style={[
                        styles.modeThumb,
                        {
                          width: thumbW,
                          backgroundColor: isVane ? gold.glow : colors.surfaceRaised,
                          transform: [{ translateX: modeThumbX }],
                        },
                      ]}
                    />
                    <Pressable style={styles.modeBtn} onPress={() => setMode("manual")}>
                      <Text style={[styles.modeText, styles.modeTextOn]}>Manual</Text>
                    </Pressable>
                    <Pressable style={styles.modeBtn} onPress={() => setMode("vane")}>
                      <Animated.View
                        pointerEvents="none"
                        style={[styles.vaneSoftGlow, { opacity: vaneGlowOpacity }]}
                      />
                      <Animated.Text
                        style={[styles.modeText, styles.vaneIdleText, { opacity: vaneLabelOpacity }]}
                      >
                        VANE · IA
                      </Animated.Text>
                    </Pressable>
                  </View>

                  {builtItems.length > 0 ? (
                    <>
                      <Text style={styles.sectionLabel}>Tu look</Text>
                      <View style={styles.lookCard}>
                        <OutfitLookboard items={builtItems} />
                      </View>
                      <PillButton label="Guardar outfit" onPress={saveOutfit} />
                      <Pressable
                        onPress={() => navigation.navigate("ManualOutfitBuilder")}
                        style={({ pressed }) => [styles.secondaryLink, pressed && styles.pressed]}
                      >
                        <Text style={styles.secondaryLinkText}>Editar selección</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={styles.sectionLabel}>Manual</Text>
                      <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>Arma tu outfit a mano</Text>
                        <Text style={styles.emptyBody}>
                          Elige torso, pantalones, calzado y extras con las fotos de tu armario.
                        </Text>
                      </View>
                      <PillButton
                        label="Crear outfit"
                        onPress={() => navigation.navigate("ManualOutfitBuilder")}
                      />
                    </>
                  )}
                </>
              )}
            </ScrollView>
          )}
        </Animated.View>

        {keyboardHeight > 0 ? null : (
          <FloatingTabBar active={tab} onChange={onSelectTab} accent={tabAccent} />
        )}
      </View>

      <PlanOutfitModal
        visible={planOpen}
        onSkip={finishAfterSave}
        onPlan={planOutfit}
        showSavedToast
        title="¿Lo quieres planificar?"
        subtitle="Elige el día o hazlo después."
      />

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
  menuSide: {
    minWidth: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  brandWrap: {
    width: 128,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    width: 128,
    height: 24,
  },
  brandOverlay: {
    position: "absolute",
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  vaneShell: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  vaneHeader: {
    gap: 10,
    paddingBottom: 8,
  },
  vaneChatGrow: {
    flex: 1,
    minHeight: 0,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 120,
    gap: 14,
  },
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  kicker: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.2,
    color: colors.secondary,
  },
  kickerFlex: {
    flex: 1,
  },
  title: {
    ...type.title2,
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    ...type.callout,
    marginBottom: 4,
  },
  modeToggle: {
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
    flexDirection: "row",
    position: "relative",
    overflow: "hidden",
    marginTop: 4,
  },
  modeThumb: {
    position: "absolute",
    top: 4,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceRaised,
  },
  modeBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    overflow: "hidden",
  },
  modeText: {
    ...type.headline,
    fontSize: 15,
    color: colors.secondary,
  },
  modeTextOn: {
    color: colors.label,
  },
  vaneIdleText: {
    color: vaneGold(getThemeMode()).solid,
    letterSpacing: 0.8,
    fontWeight: "600",
  },
  vaneSoftGlow: {
    ...StyleSheet.absoluteFill,
    margin: 6,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: vaneGold(getThemeMode()).soft,
  },
  sectionLabel: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1,
    color: colors.secondary,
    marginTop: 4,
  },
  sectionLabelGold: {
    ...type.footnote,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: vaneGold(getThemeMode()).solid,
    marginTop: 4,
  },
  myOutfitsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  myOutfitsBtnGold: {
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: vaneGold(getThemeMode()).soft,
  },
  myOutfitsText: {
    ...type.caption,
    fontWeight: "700",
    letterSpacing: 0.2,
    color: colors.label,
  },
  myOutfitsTextGold: {
    color: vaneGold(getThemeMode()).solid,
  },
  lookCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  secondaryLinkText: {
    ...type.callout,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
  vaneCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 10,
    overflow: "hidden",
  },
  vaneAura: {
    ...StyleSheet.absoluteFill,
    backgroundColor: vaneGold(getThemeMode()).soft,
  },
  vaneEyebrow: {
    ...type.footnote,
    fontWeight: "700",
    letterSpacing: 2.4,
    color: vaneGold(getThemeMode()).solid,
  },
  vaneTitle: {
    ...type.headline,
    fontSize: 22,
    color: vaneGold(getThemeMode()).solid,
  },
  vaneBody: {
    ...type.callout,
    color: vaneGold(getThemeMode()).dim,
  },
  vaneHint: {
    ...type.footnote,
    textAlign: "center",
    color: vaneGold(getThemeMode()).dim,
  },
  canvas: {
    width: "100%",
    aspectRatio: 0.9,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: "#141414",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    overflow: "hidden",
    marginTop: 4,
  },
  slot: {
    position: "absolute",
    alignItems: "center",
    gap: 4,
  },
  slotGhost: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  slotLabel: {
    ...type.caption,
    color: colors.label,
    fontWeight: "600",
  },
  slotHint: {
    ...type.caption,
    fontSize: 11,
    color: colors.tertiary,
  },
  emptyCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    ...type.headline,
  },
  emptyBody: {
    ...type.callout,
  },
}));
