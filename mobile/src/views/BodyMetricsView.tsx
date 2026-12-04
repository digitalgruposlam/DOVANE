import { useTheme } from "../theme/ThemeContext";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { saveUserProfile } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { HeightPicker } from "../components/HeightPicker";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { WeightPicker } from "../components/WeightPicker";
import { RootStackParamList } from "../navigation/types";
import { colors, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "BodyMetrics">;
type Step = "height" | "weight" | "sizes";

const TOP_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const PANT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["24", "25", "26", "27", "28", "29", "30", "31", "32"];

const STEPS: Step[] = ["height", "weight", "sizes"];

export default function BodyMetricsView({ navigation, route }: Props) {
  useTheme();
  const { session, setSession } = useAuth();
  const name = route.params?.name || session?.name || "Usuario";
  const [step, setStep] = useState<Step>("height");
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(70);
  const [top, setTop] = useState("");
  const [pants, setPants] = useState("");
  const [shoes, setShoes] = useState("");

  const stepIndex = STEPS.indexOf(step);
  const sizesOk = Boolean(top) && Boolean(pants) && Boolean(shoes);

  const title =
    step === "height" ? "Estatura" : step === "weight" ? "Peso" : "Tus tallas";
  const subtitle =
    step === "height"
      ? "Elige cm o ft. Los milímetros van aparte."
      : step === "weight"
        ? "Elige kg o lb. Los gramos van aparte."
        : "Así sabemos qué te puede quedar bien.";

  const canContinue =
    step === "height" || step === "weight" ? true : sizesOk;

  async function finish() {
    if (!sizesOk) return;
    const nextSession = {
      name,
      email: session?.email,
      phone: session?.phone,
      birthDate: session?.birthDate,
      avatarUri: session?.avatarUri,
      tokens: session?.tokens,
      metrics: {
        heightCm,
        weightKg,
        topSize: top,
        pantsSize: pants,
        shoeSize: shoes,
      },
      onboarded: true,
    };
    await setSession(nextSession);
    if (session?.email) {
      try {
        await saveUserProfile({
          email: session.email,
          name,
          birthDate: session.birthDate,
          phone: session.phone,
          avatarUri: session.avatarUri,
          heightCm,
          weightKg,
          topSize: top,
          pantsSize: pants,
          shoeSize: shoes,
          tokens: session.tokens,
          onboarded: true,
        });
      } catch {
        // Local ya quedó; sync se reintenta en próximos guardados.
      }
    }
    navigation.reset({
      index: 0,
      routes: [{ name: "Home", params: { name } }],
    });
  }

  function goNext() {
    if (step === "height") setStep("weight");
    else if (step === "weight") setStep("sizes");
    else finish();
  }

  function goBack() {
    if (step === "weight") setStep("height");
    else if (step === "sizes") setStep("weight");
    else navigation.goBack();
  }

  return (
    <ScreenShell
      title={title}
      subtitle={subtitle}
      onBack={goBack}
      footer={
        <View style={styles.footer}>
          <View style={styles.progress}>
            {STEPS.map((key, index) => (
              <View
                key={key}
                style={[styles.dot, index <= stepIndex && styles.dotOn]}
              />
            ))}
          </View>
          <PillButton
            label={step === "sizes" ? "Entrar a DOVANE" : "Continuar"}
            disabled={!canContinue}
            onPress={goNext}
          />
        </View>
      }
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {step === "height" || step === "weight" ? (
          <View style={styles.scroll}>
            <View style={styles.pickerCard}>
              {step === "height" ? (
                <HeightPicker valueCm={heightCm} onChange={setHeightCm} />
              ) : (
                <WeightPicker valueKg={weightKg} onChange={setWeightKg} />
              )}
            </View>
          </View>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.sizesWrap}>
              <View style={styles.summary}>
                <SummaryRow label="Estatura" value={`${heightCm.toFixed(1)} cm`} />
                <SummaryRow label="Peso" value={`${weightKg.toFixed(1)} kg`} last />
              </View>
              <ChipBlock label="Arriba" required options={TOP_SIZES} value={top} onChange={setTop} />
              <ChipBlock label="Pantalón" required options={PANT_SIZES} value={pants} onChange={setPants} />
              <ChipBlock label="Tenis" required options={SHOE_SIZES} value={shoes} onChange={setShoes} />
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </ScreenShell>
  );
}

function SummaryRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.summaryRow, !last && styles.summaryBorder]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function ChipBlock({
  label,
  required,
  options,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> (Requerido)</Text> : null}
      </Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              style={[styles.chip, selected && styles.chipOn]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 18,
  },
  pickerCard: {
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  sizesWrap: {
    gap: 20,
  },
  summary: {
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  summaryRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
  },
  summaryBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  summaryLabel: {
    ...type.footnote,
    color: colors.secondary,
  },
  summaryValue: {
    ...type.body,
    fontSize: 16,
  },
  block: { gap: 8 },
  label: {
    ...type.headline,
    fontSize: 15,
  },
  required: {
    ...type.callout,
    fontSize: 15,
    color: colors.secondary,
    fontWeight: "400",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minWidth: 52,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  chipText: {
    ...type.headline,
    fontSize: 15,
    color: colors.label,
  },
  chipTextOn: {
    color: colors.bg,
  },
  footer: { gap: 14 },
  progress: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.separator,
  },
  dotOn: {
    backgroundColor: colors.label,
    width: 18,
  },
}));
