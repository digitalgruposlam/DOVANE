import { useTheme } from "../theme/ThemeContext";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { askVaneOutfit } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { useTrialNotice } from "../auth/TrialNotice";
import { useKeyboardHeight } from "../hooks/useKeyboardHeight";
import { WardrobeItem } from "../outfit/wardrobe";
import { readAvailableWardrobe } from "../outfit/userWardrobe";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";
import { OutfitLookboard } from "./OutfitLookboard";

const OPENING =
  "Hola, soy VANE. ¿Para qué quieres el outfit? Cuéntame si es algo especial, un evento, el clima o lo que buscas, y lo armo con tu armario.";

const QUICK_OPENING = "Voy a armar el mejor look con lo que tienes en el armario.";

const QUICK_PROMPT =
  "No hay ocasión ni contexto. Elige el mejor outfit posible usando solo mi armario: el más coherente, equilibrado y listo para usar hoy. Una prenda de arriba, una de abajo, un calzado y extras solo si suman. No preguntes nada.";

type ChatMsg = {
  id: string;
  role: "vane" | "user";
  text: string;
};

type Phase = "ask_context" | "review" | "ask_change" | "done";

type VaneChatProps = {
  onSaved: (items: WardrobeItem[]) => void;
  /** Si llega un id nuevo, VANE arma el look al instante, sin pedir contexto. */
  autoToken?: number | null;
  /** Devuelve false si ese outfit rápido ya se pidió. */
  claimQuick?: (stamp: number) => boolean;
};

function fallbackPick(
  message: string,
  wardrobe: WardrobeItem[],
): {
  items: WardrobeItem[];
  reply: string;
  score: number;
  reasons: string[];
} {
  const poolSource = wardrobe;
  const lower = message.toLowerCase();
  const cold = /fr[ií]o|noche|invierno|lluvia/.test(lower);
  const formal = /boda|formal|oficina|entrevista|evento|gala/.test(lower);
  const casual = /universidad|paseo|caf[eé]|cita|finde|casual/.test(lower);

  const pick = (step: WardrobeItem["step"], prefer: string[]) => {
    const pool = poolSource.filter((item) => item.step === step);
    return (
      prefer.map((sub) => pool.find((item) => item.subtype === sub)).find(Boolean) ?? pool[0]
    );
  };

  const arriba = formal
    ? pick("arriba", ["Camisa", "Suéter"])
    : cold
      ? pick("arriba", ["Hoodie", "Suéter"])
      : pick("arriba", ["Playera", "Camisa"]);
  const abajo = formal
    ? pick("abajo", ["Pantalón", "Jeans"])
    : casual
      ? pick("abajo", ["Jeans", "Shorts"])
      : pick("abajo", ["Jeans", "Jogger"]);
  const calzado = formal
    ? pick("calzado", ["Zapatos", "Botas"])
    : cold
      ? pick("calzado", ["Botas", "Tenis"])
      : pick("calzado", ["Tenis", "Chanclas"]);
  const extras = cold || formal ? [pick("extras", ["Chamarra", "Reloj"])].filter(Boolean) : [];

  const items = [arriba, abajo, calzado, ...extras].filter(Boolean) as WardrobeItem[];
  return {
    items,
    reply:
      "Tomé tu contexto y armé un look con tu armario: equilibrio de color, proporción y ocasión.",
    score: 76,
    reasons: ["Ajuste a la ocasión", "Armonía de color", "Proporción arriba/abajo"],
  };
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function VaneChat({ onSaved, autoToken = null, claimQuick }: VaneChatProps) {
  const { mode } = useTheme();
  const gold = vaneGold(mode);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { session } = useAuth();
  const { noteSpend, explainTrial, guardTokens } = useTrialNotice();
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: "open", role: "vane", text: autoToken ? QUICK_OPENING : OPENING },
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<Phase>("ask_context");
  const [context, setContext] = useState("");
  const [resultItems, setResultItems] = useState<WardrobeItem[] | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    let alive = true;
    readAvailableWardrobe().then((list) => {
      if (alive) setWardrobe(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages, resultItems, busy, phase, keyboardHeight]);

  async function generateLook(userText: string, isRevision: boolean, closetOverride?: WardrobeItem[]) {
    if (guardTokens(2)) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const closet = closetOverride ?? wardrobe;
    if (!closet.length) {
      setMessages((current) => [
        ...current,
        {
          id: uid("v"),
          role: "vane",
          text: "No tengo prendas listas en tu armario. La ropa sucia no entra en los looks. Agrega o saca alguna y lo armamos.",
        },
      ]);
      setBusy(false);
      return;
    }
    try {
      const prompt = isRevision
        ? `Contexto original del outfit: ${context}\nCambio pedido o prenda no disponible: ${userText}\nRehaz el outfit respetando lo que pide.`
        : userText;

      const response = await askVaneOutfit({
        email: session?.email,
        message: prompt,
        wardrobe: closet.map((item) => ({
          id: item.id,
          name: item.name,
          step: item.step,
          subtype: item.subtype,
        })),
        profile: {
          name: session?.name,
          heightCm: session?.metrics?.heightCm,
          weightKg: session?.metrics?.weightKg,
          topSize: session?.metrics?.topSize,
          pantsSize: session?.metrics?.pantsSize,
          shoeSize: session?.metrics?.shoeSize,
          dressPreference: session?.dressPreference,
        },
      });

      const items = response.itemIds
        .map((id) => closet.find((item) => item.id === id))
        .filter(Boolean) as WardrobeItem[];
      const safeItems = items.length >= 3 ? items : fallbackPick(prompt, closet).items;

      setMessages((current) => [
        ...current,
        { id: uid("v"), role: "vane", text: response.reply },
      ]);
      setResultItems(safeItems);
      setScore(response.score);
      setReasons(response.reasons ?? []);
      await noteSpend(response.tokens);
      setPhase("review");
    } catch (cause) {
      if (explainTrial(cause)) return;
      const fallback = fallbackPick(userText, closet);
      setMessages((current) => [
        ...current,
        { id: uid("v"), role: "vane", text: fallback.reply },
      ]);
      setResultItems(fallback.items);
      setScore(fallback.score);
      setReasons(fallback.reasons);
      setPhase("review");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (autoToken == null || claimQuick?.(autoToken) === false) return;
    setMessages([{ id: "open", role: "vane", text: QUICK_OPENING }]);
    setPhase("ask_context");
    setResultItems(null);
    setScore(null);
    setReasons([]);
    setContext(QUICK_PROMPT);
    setDraft("");
    setBusy(true);
    readAvailableWardrobe().then((list) => {
      setWardrobe(list);
      void generateLook(QUICK_PROMPT, false, list);
    });
  }, [autoToken]);

  async function send() {
    const text = draft.trim();
    if (!text || busy || phase === "review" || phase === "done") return;

    setDraft("");
    setMessages((current) => [...current, { id: uid("u"), role: "user", text }]);

    if (phase === "ask_context") {
      setContext(text);
      setResultItems(null);
      setScore(null);
      setReasons([]);
      await generateLook(text, false);
      return;
    }

    if (phase === "ask_change") {
      setResultItems(null);
      setScore(null);
      setReasons([]);
      await generateLook(text, true);
    }
  }

  function chooseYes() {
    if (busy || phase !== "review" || !resultItems) return;
    setMessages((current) => [
      ...current,
      { id: uid("u"), role: "user", text: "Sí" },
      {
        id: uid("v"),
        role: "vane",
        text: "Dime qué cambiar: una prenda, el vibe, o si algo no está disponible.",
      },
    ]);
    setPhase("ask_change");
  }

  function chooseNo() {
    if (busy || phase !== "review" || !resultItems) return;
    const items = resultItems;
    setMessages((current) => [
      ...current,
      { id: uid("u"), role: "user", text: "No" },
      {
        id: uid("v"),
        role: "vane",
        text: "Listo. Ya está guardado en Mis outfits.",
      },
    ]);
    setPhase("done");
    onSaved(items);
  }

  const composerEnabled = phase === "ask_context" || phase === "ask_change";
  const showChoices = phase === "review" && !busy;
  const placeholder =
    phase === "ask_change"
      ? "Ej. cambia la chamarra, sin gorra…"
      : "Ej. cita de noche, hace fresco…";

  // Con teclado abierto: subir el composer. Sin teclado: dejar hueco para el tab bar.
  const footerPad =
    keyboardHeight > 0
      ? Math.max(10, keyboardHeight - Math.max(insets.bottom, 0) + 8)
      : Math.max(insets.bottom, 10) + 78;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.wrap}
      keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.thread}
        contentContainerStyle={styles.threadContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {messages.map((msg) => (
          <View
            key={msg.id}
            style={[styles.bubble, msg.role === "vane" ? styles.bubbleVane : styles.bubbleUser]}
          >
            {msg.role === "vane" ? <Text style={styles.vaneTag}>VANE</Text> : null}
            <Text style={[styles.bubbleText, msg.role === "user" && styles.bubbleTextUser]}>
              {msg.text}
            </Text>
          </View>
        ))}

        {busy ? (
          <View style={[styles.bubble, styles.bubbleVane, styles.typing]}>
            <ActivityIndicator color={gold.solid} size="small" />
            <Text style={styles.typingText}>Armando tu look…</Text>
          </View>
        ) : null}

        {resultItems && phase !== "ask_context" ? (
          <View style={styles.resultCard}>
            <View style={styles.resultHead}>
              <Text style={styles.resultTitle}>Tu look</Text>
              {score != null ? <Text style={styles.score}>{score}/100</Text> : null}
            </View>
            {reasons.length > 0 ? (
              <Text style={styles.reasons}>{reasons.join(" · ")}</Text>
            ) : null}
            <OutfitLookboard items={resultItems} />
          </View>
        ) : null}
      </ScrollView>

      {(showChoices || composerEnabled) && phase !== "done" ? (
        <View style={[styles.dock, { paddingBottom: footerPad }]}>
          {showChoices ? (
            <View style={styles.changeBlock}>
              <View style={[styles.bubble, styles.bubbleVane, styles.dockBubble]}>
                <Text style={styles.vaneTag}>VANE</Text>
                <Text style={styles.bubbleText}>¿Quieres cambiar algo?</Text>
              </View>
              <View style={styles.choiceRow}>
                <Pressable
                  onPress={chooseYes}
                  style={({ pressed }) => [styles.choiceBtn, styles.choiceYes, pressed && styles.pressed]}
                >
                  <Text style={styles.choiceYesText}>Sí</Text>
                </Pressable>
                <Pressable
                  onPress={chooseNo}
                  style={({ pressed }) => [styles.choiceBtn, styles.choiceNo, pressed && styles.pressed]}
                >
                  <Text style={styles.choiceNoText}>No</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {composerEnabled ? (
            <View style={styles.composer}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={placeholder}
                placeholderTextColor={gold.placeholder}
                style={styles.input}
                multiline
                maxLength={400}
                editable={!busy}
                onSubmitEditing={send}
              />
              <Pressable
                onPress={send}
                disabled={busy || !draft.trim()}
                style={({ pressed }) => [
                  styles.send,
                  (!draft.trim() || busy) && styles.sendDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.sendText}>Enviar</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 0,
  },
  thread: {
    flex: 1,
    minHeight: 0,
  },
  threadContent: {
    gap: 10,
    paddingBottom: 16,
    flexGrow: 1,
  },
  bubble: {
    maxWidth: "92%",
    borderRadius: 16,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  bubbleVane: {
    alignSelf: "flex-start",
    backgroundColor: vaneGold(getThemeMode()).soft,
    borderWidth: 1,
    borderColor: vaneGold(getThemeMode()).line,
  },
  bubbleUser: {
    alignSelf: "flex-end",
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  vaneTag: {
    ...type.caption,
    color: vaneGold(getThemeMode()).solid,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  bubbleText: {
    ...type.callout,
    color: vaneGold(getThemeMode()).dim,
  },
  bubbleTextUser: {
    color: colors.label,
  },
  typing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  typingText: {
    ...type.footnote,
    color: vaneGold(getThemeMode()).solid,
  },
  resultCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
  },
  resultHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resultTitle: {
    ...type.headline,
    color: vaneGold(getThemeMode()).solid,
  },
  score: {
    ...type.footnote,
    color: vaneGold(getThemeMode()).solid,
    fontWeight: "700",
  },
  reasons: {
    ...type.footnote,
    color: vaneGold(getThemeMode()).dim,
  },
  dock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: vaneGold(getThemeMode()).line,
    backgroundColor: colors.bg,
    paddingTop: 12,
    paddingHorizontal: 0,
    gap: 10,
  },
  dockBubble: {
    maxWidth: "100%",
  },
  changeBlock: {
    gap: 10,
  },
  choiceRow: {
    flexDirection: "row",
    gap: 10,
  },
  choiceBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.control,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  choiceYes: {
    backgroundColor: vaneGold(getThemeMode()).solid,
  },
  choiceYesText: {
    ...type.headline,
    color: colors.bg,
  },
  choiceNo: {
    borderWidth: 1,
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: vaneGold(getThemeMode()).soft,
  },
  choiceNoText: {
    ...type.headline,
    color: vaneGold(getThemeMode()).solid,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: vaneGold(getThemeMode()).line,
    backgroundColor: colors.surface,
    color: vaneGold(getThemeMode()).solid,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...type.callout,
  },
  send: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: vaneGold(getThemeMode()).solid,
    alignItems: "center",
    justifyContent: "center",
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendText: {
    ...type.headline,
    fontSize: 14,
    color: colors.bg,
  },
  pressed: {
    opacity: 0.75,
  },
}));
