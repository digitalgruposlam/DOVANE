import { useTheme } from "../theme/ThemeContext";
import { useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  clearAccountData,
  confirmAccountDelete,
  startAccountDelete,
} from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { EditFieldModal } from "../components/EditFieldModal";
import { ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "TermsPrivacy">;

const CONTACT = "digital.grupo.slam@gmail.com";
const UPDATED = "3 de diciembre de 2026";

const SECTIONS: { title: string; paragraphs: string[] }[] = [
  {
    title: "1. Quiénes somos",
    paragraphs: [
      "DOVANE es una aplicación de moda digital creada por Grupo SLAM. Te ayuda a registrar tu armario, armar outfits, recibir recomendaciones de estilo y explorar ideas de compra según tu cuerpo, gusto y prendas.",
      "Al crear una cuenta o usar DOVANE aceptas estos Términos de uso y esta Política de privacidad. Si no estás de acuerdo, no uses la app.",
    ],
  },
  {
    title: "2. Edad y cuenta",
    paragraphs: [
      "Debes tener al menos 13 años. Si eres menor de 18, usas DOVANE con autorización de tu madre, padre o tutor.",
      "Eres responsable de la veracidad de tus datos, de cuidar tu contraseña y de todo lo que ocurra en tu cuenta. Avísanos si detectas un acceso no autorizado.",
      "Podemos suspender o eliminar cuentas que incumplan estos términos, usen la app de forma abusiva o pongan en riesgo a otros usuarios o al servicio.",
    ],
  },
  {
    title: "3. Qué hace DOVANE",
    paragraphs: [
      "DOVANE puede incluir, entre otras funciones: registro de prendas con foto, composición visual de outfits tipo catálogo, recomendaciones de look, métricas corporales y tallas, planificación de outfits y filtros de compra.",
      "Las recomendaciones, puntuaciones de estilo y sugerencias de compra son orientativas. No garantizan resultado estético, encaje real de una prenda, disponibilidad en tiendas ni precios.",
      "DOVANE no vende la ropa directamente salvo que se indique lo contrario. Los enlaces o filtros hacia tiendas de terceros son solo referencias; cualquier compra la haces bajo tus propias condiciones con ese vendedor.",
    ],
  },
  {
    title: "4. Fotos, armarios y contenido del usuario",
    paragraphs: [
      "Puedes subir fotos de perfil, outfits y prendas. Declaras que tienes derecho a usar esas imágenes y que no vulneran derechos de terceros ni contienen material ilegal, ofensivo o de menores en contextos inapropiados.",
      "Nos concedes una licencia limitada, no exclusiva y revocable para alojar, procesar, analizar y mostrar tu contenido solo con el fin de operar DOVANE (por ejemplo: quitar fondos, revisar si una foto sirve, armar composiciones y personalizar recomendaciones).",
      "No usaremos tus fotos para anunciarte a terceros como modelo ni las venderemos como banco de imágenes. Sigues siendo dueño de tu contenido.",
      "Puedes borrar prendas u outfits desde la app cuando esa función esté disponible. Al eliminar tu cuenta pediremos el borrado de tus datos asociados, salvo lo que la ley nos obligue a conservar.",
    ],
  },
  {
    title: "5. Inteligencia artificial y automatización",
    paragraphs: [
      "Algunas funciones pueden usar modelos de IA o visión por computadora para revisar fotos, etiquetar prendas o sugerir combinaciones. Esos sistemas pueden equivocarse.",
      "No debes basar decisiones médicas, de seguridad o compras importantes solo en la salida automática de DOVANE. Siempre decide tú.",
    ],
  },
  {
    title: "6. Uso permitido y prohibido",
    paragraphs: [
      "Usa DOVANE de forma lícita y respetuosa. Está prohibido: intentar hackear o sobrecargar el servicio; scrapear datos de otros usuarios; suplantar identidades; subir malware; usar la app para acoso, fraude o spam; o revender el acceso sin autorización.",
      "También está prohibido cargar contenido que infrinja propiedad intelectual, privacidad o leyes aplicables.",
    ],
  },
  {
    title: "7. Propiedad de DOVANE",
    paragraphs: [
      "La marca DOVANE, el diseño, el código, los textos y los elementos visuales de la app pertenecen a Grupo SLAM o a sus licenciantes. No puedes copiarlos, modificarlos ni explotarlos fuera del uso normal de la aplicación.",
    ],
  },
  {
    title: "8. Disponibilidad y cambios",
    paragraphs: [
      "Hacemos esfuerzos razonables para que DOVANE funcione bien, pero el servicio se ofrece “tal cual” y “según disponibilidad”. Puede haber interrupciones, errores o funciones en prueba.",
      "Podemos actualizar, limitar o discontinuar funciones. Si cambiamos estos términos de forma relevante, lo reflejaremos en la app con una fecha de actualización. Seguir usando DOVANE después de ese cambio implica aceptación.",
    ],
  },
  {
    title: "9. Limitación de responsabilidad",
    paragraphs: [
      "En la máxima medida permitida por la ley, Grupo SLAM y DOVANE no serán responsables por daños indirectos, lucro cesante, pérdida de datos, compras fallidas en tiendas externas, ni por decisiones de estilo o vestimenta tomadas a partir de la app.",
      "Si en algún caso se nos atribuyera responsabilidad directa, esta quedará limitada al monto que hayas pagado por DOVANE en los 3 meses anteriores al reclamo, o a cero si el uso es gratuito.",
      "Nada de esto limita derechos que la ley no permita renunciar, especialmente de consumidores.",
    ],
  },
  {
    title: "10. Política de privacidad — datos que tratamos",
    paragraphs: [
      "Podemos tratar: nombre, correo electrónico, contraseña (almacenada de forma cifrada/hasheada), teléfono si lo agregas, fecha de nacimiento, foto de perfil, métricas (estatura, peso, tallas), fotos de prendas y outfits, preferencias de estilo, datos técnicos del dispositivo y registros de uso necesarios para seguridad y mejora del servicio.",
      "La base principal del tratamiento es la prestación del servicio que solicitas, tu consentimiento cuando corresponda (por ejemplo, cámara/galería) y nuestro interés legítimo en mantener la app segura y mejorar la experiencia.",
    ],
  },
  {
    title: "11. Para qué usamos tus datos",
    paragraphs: [
      "Usamos tus datos para: crear y autenticar tu cuenta; personalizar recomendaciones y tallas; mostrar composiciones de outfit; enviarte códigos de verificación; dar soporte; prevenir fraude o abuso; y cumplir obligaciones legales.",
      "No vendemos tu información personal. No compartimos tus fotos de armario con anunciantes con fines de marketing de terceros.",
    ],
  },
  {
    title: "12. Encargados y terceros",
    paragraphs: [
      "Para operar DOVANE podemos usar proveedores de infraestructura, base de datos, almacenamiento de imágenes, correo transaccional y servicios de IA. Estos actúan como encargados o procesadores solo para lo necesario y bajo obligaciones de confidencialidad.",
      "Si sales de DOVANE hacia una tienda o red social, aplican las políticas de ese sitio, no las nuestras.",
    ],
  },
  {
    title: "13. Conservación, seguridad y tus derechos",
    paragraphs: [
      "Conservamos tus datos mientras tengas cuenta activa y el tiempo adicional que exija la ley o la defensa de reclamos. Aplicamos medidas técnicas y organizativas razonables; ningún sistema es 100 % invulnerable.",
      "Puedes solicitar acceso, corrección, actualización, limitación u eliminación de tus datos personales escribiendo a digital.grupo.slam@gmail.com desde el correo de tu cuenta. También puedes cerrar sesión en la app y pedir la baja de la cuenta.",
      "Si otorgaste permisos de cámara o fotos en el sistema operativo, puedes revocarlos en la configuración de tu dispositivo; algunas funciones dejarán de estar disponibles.",
    ],
  },
  {
    title: "14. Menores",
    paragraphs: [
      "No dirigimos DOVANE a niños menores de 13 años. Si creemos que se registró un menor sin autorización, eliminaremos la cuenta y sus datos asociados tras la verificación correspondiente.",
    ],
  },
  {
    title: "15. Ley aplicable",
    paragraphs: [
      "Estos términos se interpretan conforme a las leyes aplicables en México, sin perjuicio de normas imperativas de protección al consumidor que te correspondan por tu lugar de residencia.",
      "Antes de cualquier disputa, procura contactarnos para resolverlo de buena fe.",
    ],
  },
];

type DangerModal = "clear" | "delete-code" | null;

export default function TermsPrivacyView({ navigation }: Props) {
  useTheme();
  const { session, setSession, signOut } = useAuth();
  const [modal, setModal] = useState<DangerModal>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");

  function closeModal() {
    if (busy) return;
    setModal(null);
    setPassword("");
    setCode("");
    setError("");
    setInfo("");
  }

  async function handleClearData() {
    if (!session?.email || busy) return;
    if (!password) {
      setError("Escribe tu contraseña.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await clearAccountData({ email: session.email, password });
      await setSession({
        name: session.name,
        email: session.email,
        birthDate: session.birthDate,
        onboarded: session.onboarded,
        phone: undefined,
        avatarUri: undefined,
        metrics: undefined,
      });
      setBusy(false);
      setModal(null);
      setPassword("");
      setError("");
      setInfo("Tus datos de uso se borraron. Tu cuenta sigue activa.");
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "No se pudieron borrar los datos.");
    }
  }

  async function handleStartDelete() {
    if (!session?.email || busy) return;
    setBusy(true);
    setError("");
    try {
      await startAccountDelete({ email: session.email });
      setModal("delete-code");
      setCode("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo enviar el código.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!session?.email || busy) return;
    if (code.trim().length !== 6) {
      setError("Escribe el código de 6 dígitos.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await confirmAccountDelete({ email: session.email, code: code.trim() });
      await signOut();
      navigation.reset({
        index: 0,
        routes: [{ name: "Welcome" }],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo borrar la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenShell title="Términos y privacidad" onBack={() => navigation.goBack()}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>Última actualización: {UPDATED}</Text>
        <Text style={styles.intro}>
          Documento oficial de uso y privacidad de DOVANE. Léelo con calma: define cómo funciona
          la app, qué datos usamos y hasta dónde llega nuestra responsabilidad.
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.title} style={styles.block}>
            <Text style={styles.heading}>{section.title}</Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph.slice(0, 48)} style={styles.body}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}

        <View style={styles.block}>
          <Text style={styles.heading}>16. Contacto</Text>
          <Text style={styles.body}>
            Para dudas sobre estos términos, privacidad, seguridad o eliminación de cuenta,
            escríbenos a:
          </Text>
          <Pressable
            onPress={() => Linking.openURL(`mailto:${CONTACT}`)}
            style={({ pressed }) => [styles.mailBtn, pressed && styles.pressed]}
          >
            <Text style={styles.mailText}>{CONTACT}</Text>
          </Pressable>
          <Text style={styles.body}>
            Grupo SLAM · DOVANE. Responderemos lo antes posible en días hábiles.
          </Text>
        </View>

        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Tu información</Text>
          <Text style={styles.body}>
            Borrar datos limpia foto, teléfono, métricas y contenido de uso. Tu cuenta (nombre,
            correo y fecha de nacimiento) se queda. Borrar cuenta elimina todo de forma
            permanente.
          </Text>
          {info ? <Text style={styles.info}>{info}</Text> : null}

          <Pressable
            style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
            onPress={() => {
              setInfo("");
              setError("");
              setPassword("");
              setModal("clear");
            }}
          >
            <Text style={styles.clearText}>Borrar datos</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
            onPress={() => {
              setInfo("");
              setError("");
              setCode("");
              handleStartDelete();
            }}
          >
            <Text style={styles.deleteText}>{busy && !modal ? "Enviando código…" : "Borrar cuenta"}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <EditFieldModal
        visible={modal === "clear"}
        title="Borrar datos"
        subtitle="Se borrarán foto, teléfono, métricas y datos de uso. Tu cuenta no se elimina."
        error={error}
        busy={busy}
        saveLabel="Borrar datos"
        saveDisabled={password.length < 1}
        onClose={closeModal}
        onSave={handleClearData}
      >
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Tu contraseña"
          placeholderTextColor={colors.tertiary}
          secureTextEntry
          style={styles.input}
          selectionColor={colors.label}
          autoFocus
        />
      </EditFieldModal>

      <EditFieldModal
        visible={modal === "delete-code"}
        title="Borrar cuenta"
        subtitle={
          session?.email
            ? `Enviamos un código a ${session.email}. Al confirmar, tu cuenta se elimina para siempre.`
            : "Confirma el código para borrar tu cuenta."
        }
        error={error}
        busy={busy}
        saveLabel="Eliminar cuenta"
        saveDisabled={code.trim().length !== 6}
        onClose={closeModal}
        onSave={handleConfirmDelete}
      >
        <TextInput
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
          placeholder="Código de 6 dígitos"
          placeholderTextColor={colors.tertiary}
          keyboardType="number-pad"
          style={styles.input}
          selectionColor={colors.label}
          autoFocus
        />
      </EditFieldModal>
    </ScreenShell>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 18,
  },
  kicker: {
    ...type.footnote,
    color: colors.secondary,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  intro: {
    ...type.callout,
    color: colors.secondary,
    lineHeight: 22,
  },
  block: {
    gap: 8,
  },
  heading: {
    ...type.headline,
  },
  body: {
    ...type.callout,
    color: colors.secondary,
    lineHeight: 22,
  },
  mailBtn: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  mailText: {
    ...type.headline,
    fontSize: 15,
    color: colors.link,
  },
  dangerZone: {
    marginTop: 8,
    gap: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  dangerTitle: {
    ...type.headline,
  },
  info: {
    ...type.footnote,
    color: colors.success,
  },
  clearBtn: {
    height: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  clearText: {
    ...type.headline,
    fontSize: 15,
  },
  deleteBtn: {
    height: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,69,58,0.35)",
    backgroundColor: "rgba(255,69,58,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteText: {
    ...type.headline,
    fontSize: 15,
    color: colors.danger,
  },
  input: {
    ...type.body,
    minHeight: 52,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.bg,
    paddingHorizontal: 16,
    color: colors.label,
  },
  pressed: {
    opacity: 0.7,
  },
}));
