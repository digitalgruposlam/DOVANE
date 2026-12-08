import { useTheme } from "../theme/ThemeContext";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BUDGET_CHIPS,
  DEFAULT_SHOP_FILTERS,
  type ShopCondition,
  type ShopFilters,
  type ShopSort,
} from "../shop/shopFilters";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = {
  visible: boolean;
  filters: ShopFilters;
  onChange: (next: ShopFilters) => void;
  onClose: () => void;
  activeCount: number;
};

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipOn,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ShopFiltersPanel({
  visible,
  filters,
  onChange,
  onClose,
  activeCount,
}: Props) {
  useTheme();
  const insets = useSafeAreaInsets();

  function setBudget(value: number | null) {
    onChange({ ...filters, maxBudgetMxn: value });
  }

  function setSort(sort: ShopSort) {
    onChange({ ...filters, sort });
  }

  function setCondition(condition: ShopCondition) {
    onChange({ ...filters, condition });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>Filtros de compra</Text>
          <Text style={styles.subtitle}>
            Aplican a Buscar y a Recomendaciones de VANE · solo en este dispositivo
            {activeCount > 0 ? ` · ${activeCount} activo${activeCount === 1 ? "" : "s"}` : ""}
          </Text>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.label}>Presupuesto máximo (MXN)</Text>
            <View style={styles.budgetRow}>
              <Text style={styles.currency}>$</Text>
              <TextInput
                value={filters.maxBudgetMxn != null ? String(filters.maxBudgetMxn) : ""}
                onChangeText={(text) => {
                  const digits = text.replace(/\D/g, "").slice(0, 6);
                  setBudget(digits ? Number(digits) : null);
                }}
                placeholder="Sin límite"
                placeholderTextColor={colors.tertiary}
                keyboardType="number-pad"
                style={styles.budgetInput}
              />
            </View>
            <View style={styles.chips}>
              <Chip
                label="Sin límite"
                selected={filters.maxBudgetMxn == null}
                onPress={() => setBudget(null)}
              />
              {BUDGET_CHIPS.map((amount) => (
                <Chip
                  key={amount}
                  label={`$${amount.toLocaleString("es-MX")}`}
                  selected={filters.maxBudgetMxn === amount}
                  onPress={() => setBudget(amount)}
                />
              ))}
            </View>

            <Text style={[styles.label, styles.labelGap]}>Ordenar</Text>
            <View style={styles.chips}>
              <Chip
                label="Relevancia"
                selected={filters.sort === "relevance"}
                onPress={() => setSort("relevance")}
              />
              <Chip
                label="Precio ↑"
                selected={filters.sort === "price_asc"}
                onPress={() => setSort("price_asc")}
              />
              <Chip
                label="Precio ↓"
                selected={filters.sort === "price_desc"}
                onPress={() => setSort("price_desc")}
              />
            </View>

            <Text style={[styles.label, styles.labelGap]}>Condición</Text>
            <View style={styles.chips}>
              <Chip
                label="Cualquiera"
                selected={filters.condition === "any"}
                onPress={() => setCondition("any")}
              />
              <Chip
                label="Nuevo"
                selected={filters.condition === "new"}
                onPress={() => setCondition("new")}
              />
            </View>

            <Text style={[styles.label, styles.labelGap]}>Tallas</Text>
            <View style={styles.chips}>
              <Chip
                label="Usar mis tallas"
                selected={filters.useMySizes}
                onPress={() => onChange({ ...filters, useMySizes: true })}
              />
              <Chip
                label="Cualquier talla"
                selected={!filters.useMySizes}
                onPress={() => onChange({ ...filters, useMySizes: false })}
              />
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              onPress={() => onChange({ ...DEFAULT_SHOP_FILTERS })}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>Limpiar</Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}
            >
              <Text style={styles.btnPrimaryText}>Listo</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "flex-end",
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.overlay,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderCurve: "continuous",
      paddingTop: 10,
      paddingHorizontal: 20,
      maxHeight: "86%",
      gap: 10,
    },
    handle: {
      alignSelf: "center",
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.separator,
      marginBottom: 4,
    },
    title: {
      ...type.title2,
      fontSize: 22,
      lineHeight: 28,
    },
    subtitle: {
      ...type.footnote,
      color: colors.secondary,
      marginTop: -4,
    },
    scroll: {
      flexGrow: 0,
    },
    body: {
      gap: 8,
      paddingTop: 4,
      paddingBottom: 8,
    },
    label: {
      ...type.footnote,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: colors.secondary,
    },
    labelGap: {
      marginTop: 10,
    },
    budgetRow: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      borderRadius: 12,
      paddingHorizontal: 12,
      minHeight: 46,
    },
    currency: {
      ...type.callout,
      color: colors.secondary,
      marginRight: 4,
    },
    budgetInput: {
      flex: 1,
      ...type.callout,
      color: colors.label,
      paddingVertical: 10,
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      borderRadius: radius.pill,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    chipOn: {
      borderColor: colors.label,
      backgroundColor: colors.label,
    },
    chipText: {
      ...type.footnote,
      color: colors.secondary,
      fontWeight: "600",
    },
    chipTextOn: {
      color: colors.bg,
    },
    actions: {
      flexDirection: "row",
      gap: 10,
      paddingTop: 4,
    },
    btn: {
      flex: 1,
      height: 48,
      borderRadius: radius.control,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
    btnGhost: {
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
    },
    btnGhostText: {
      ...type.headline,
      color: colors.secondary,
    },
    btnPrimary: {
      backgroundColor: colors.label,
    },
    btnPrimaryText: {
      ...type.headline,
      color: colors.bg,
    },
    pressed: { opacity: 0.85 },
  }),
);
