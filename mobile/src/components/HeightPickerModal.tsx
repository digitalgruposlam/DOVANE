import { useTheme } from "../theme/ThemeContext";
import { useEffect, useState } from "react";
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
import { HeightPicker } from "./HeightPicker";

type HeightPickerModalProps = {
  visible: boolean;
  valueCm: number;
  onClose: () => void;
  onSave: (cm: number) => void;
};

export function HeightPickerModal({
  visible,
  valueCm,
  onClose,
  onSave,
}: HeightPickerModalProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(valueCm || 170);

  useEffect(() => {
    if (visible) setDraft(valueCm || 170);
  }, [visible, valueCm]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <Text style={styles.title}>Estatura</Text>
          <HeightPicker valueCm={draft} onChange={setDraft} />
          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={() => onSave(draft)}
              style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}
            >
              <Text style={styles.btnPrimaryText}>Guardar</Text>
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
    gap: 14,
  },
  title: {
    ...type.headline,
    fontSize: 18,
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
  pressed: {
    opacity: 0.75,
  },
}));
