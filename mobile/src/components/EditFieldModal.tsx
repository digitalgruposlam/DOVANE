import { useTheme } from "../theme/ThemeContext";
import { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, type, liveStyles } from "../theme/ios";

type EditFieldModalProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  error?: string;
  busy?: boolean;
  saveLabel?: string;
  onClose: () => void;
  onSave: () => void;
  saveDisabled?: boolean;
  children: ReactNode;
};

export function EditFieldModal({
  visible,
  title,
  subtitle,
  error,
  busy = false,
  saveLabel = "Guardar",
  onClose,
  onSave,
  saveDisabled = false,
  children,
}: EditFieldModalProps) {
  useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              disabled={busy}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              disabled={busy || saveDisabled}
              style={({ pressed }) => [
                styles.btn,
                styles.btnPrimary,
                (busy || saveDisabled) && styles.btnDisabled,
                pressed && !busy && !saveDisabled && styles.pressed,
              ]}
            >
              <Text style={styles.btnPrimaryText}>{busy ? "Guardando…" : saveLabel}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  title: {
    ...type.headline,
    fontSize: 18,
  },
  subtitle: {
    ...type.callout,
  },
  body: {
    gap: 12,
    paddingTop: 4,
  },
  error: {
    ...type.footnote,
    color: colors.danger,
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
    backgroundColor: "transparent",
  },
  btnGhostText: {
    ...type.headline,
    fontSize: 15,
  },
  btnPrimary: {
    backgroundColor: colors.label,
  },
  btnPrimaryText: {
    ...type.headline,
    fontSize: 15,
    color: colors.bg,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.75,
  },
}));
