import { useEffect, useRef, useState } from "react";
import { BlurView } from "expo-blur";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppTab } from "./FloatingTabBar";
import {
  ClosetIcon,
  HomeIcon,
  MyOutfitsIcon,
  OutfitsIcon,
  PlannerIcon,
  RecentlyViewedIcon,
  ShopIcon,
} from "./TabIcons";
import { ProfileAvatar } from "./ProfileAvatar";
import { useTheme } from "../theme/ThemeContext";
import { colors, type, liveStyles } from "../theme/ios";

const NAV_ITEMS: { key: AppTab; label: string; Icon: typeof HomeIcon }[] = [
  { key: "home", label: "Inicio", Icon: HomeIcon },
  { key: "closet", label: "Armario", Icon: ClosetIcon },
  { key: "outfits", label: "Outfits", Icon: OutfitsIcon },
  { key: "shop", label: "Compras", Icon: ShopIcon },
];

const SETTINGS_ITEMS = [
  { key: "profile", label: "Perfil" },
  { key: "settings", label: "Configuración" },
  { key: "terms", label: "Términos" },
] as const;

type SideDrawerProps = {
  open: boolean;
  onClose: () => void;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  userName: string;
  avatarUri?: string | null;
  tokens?: number;
  onSignOut: () => void;
  onSelectSetting?: (key: (typeof SETTINGS_ITEMS)[number]["key"]) => void;
  onSelectMyOutfits?: () => void;
  onSelectPlanner?: () => void;
  onSelectRecentlyViewed?: () => void;
};

export function SideDrawer({
  open,
  onClose,
  activeTab,
  onSelectTab,
  userName,
  avatarUri,
  tokens = 0,
  onSignOut,
  onSelectSetting,
  onSelectMyOutfits,
  onSelectPlanner,
  onSelectRecentlyViewed,
}: SideDrawerProps) {
  const insets = useSafeAreaInsets();
  const { mode } = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(open);
  const iconIdle = colors.secondary;
  const iconActive = colors.label;

  useEffect(() => {
    if (open) setVisible(true);
    Animated.spring(progress, {
      toValue: open ? 1 : 0,
      useNativeDriver: true,
      friction: 9,
      tension: 70,
    }).start(({ finished }) => {
      if (finished && !open) setVisible(false);
    });
  }, [open, progress]);

  const panelX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-320, 0],
  });
  const backdrop = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.panel,
            {
              paddingTop: insets.top + 12,
              paddingBottom: Math.max(insets.bottom, 18),
              transform: [{ translateX: panelX }],
            },
          ]}
        >
          {Platform.OS !== "web" ? (
            <BlurView
              intensity={86}
              tint={mode === "dark" ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View pointerEvents="none" style={styles.panelTint} />
          <View style={styles.panelInner}>
            <View style={styles.header}>
              <ProfileAvatar uri={avatarUri} name={userName} size={52} />
              <View style={styles.headerCopy}>
                <Text style={styles.hello}>Hola</Text>
                <Text style={styles.userName} numberOfLines={1}>
                  {userName || "Usuario"}
                </Text>
              </View>
            </View>

            <View style={styles.tokenCard}>
              <Text style={styles.tokenLabel}>Tokens</Text>
              <Text style={styles.tokenValue}>{tokens}</Text>
            </View>

            <View style={styles.section}>
              {NAV_ITEMS.map(({ key, label, Icon }) => {
                const active = activeTab === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      onSelectTab(key);
                      onClose();
                    }}
                    style={[styles.row, active && styles.rowActive]}
                  >
                    <Icon size={20} color={active ? iconActive : iconIdle} />
                    <Text style={[styles.rowLabel, active && styles.rowLabelActive]}>{label}</Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => {
                  onSelectMyOutfits?.();
                  onClose();
                }}
                style={styles.row}
              >
                <MyOutfitsIcon size={20} color={iconIdle} />
                <Text style={styles.rowLabel}>Mis outfits</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onSelectPlanner?.();
                  onClose();
                }}
                style={styles.row}
              >
                <PlannerIcon size={20} color={iconIdle} />
                <Text style={styles.rowLabel}>Planificador</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onSelectRecentlyViewed?.();
                  onClose();
                }}
                style={styles.row}
              >
                <RecentlyViewedIcon size={20} color={iconIdle} />
                <Text style={styles.rowLabel}>Vistos recientemente</Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>Ajustes</Text>
            <View style={styles.section}>
              {SETTINGS_ITEMS.map(({ key, label }) => (
                <Pressable
                  key={key}
                  onPress={() => {
                    onSelectSetting?.(key);
                    onClose();
                  }}
                  style={styles.row}
                >
                  <Text style={styles.rowLabel}>{label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.spacer} />

            <Pressable
              onPress={() => {
                onClose();
                onSignOut();
              }}
              style={styles.signOut}
            >
              <Text style={styles.signOutText}>Cerrar sesión</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
  },
  panel: {
    width: 300,
    maxWidth: "86%",
    height: "100%",
    paddingHorizontal: 18,
    overflow: "hidden",
    backgroundColor: colors.glass,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.glassBorder,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(40px)",
          WebkitBackdropFilter: "blur(40px)",
        } as object)
      : null),
  },
  panelTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.glass,
  },
  panelInner: {
    flex: 1,
    zIndex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 22,
    paddingHorizontal: 4,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  hello: {
    ...type.footnote,
    color: colors.secondary,
  },
  userName: {
    ...type.headline,
    fontSize: 18,
  },
  tokenCard: {
    marginBottom: 18,
    marginHorizontal: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tokenLabel: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.1,
    color: colors.secondary,
  },
  tokenValue: {
    ...type.headline,
    fontSize: 20,
  },
  section: {
    gap: 4,
  },
  sectionTitle: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.1,
    color: colors.secondary,
    marginBottom: 8,
    marginTop: 4,
    paddingHorizontal: 10,
  },
  row: {
    minHeight: 46,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowActive: {
    backgroundColor: colors.surfaceRaised,
  },
  rowLabel: {
    ...type.body,
    fontSize: 16,
    color: colors.secondary,
  },
  rowLabelActive: {
    color: colors.label,
    fontWeight: "600",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
    marginVertical: 16,
  },
  spacer: {
    flex: 1,
  },
  signOut: {
    minHeight: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,69,58,0.35)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,69,58,0.08)",
  },
  signOutText: {
    ...type.headline,
    color: colors.danger,
  },
}));
