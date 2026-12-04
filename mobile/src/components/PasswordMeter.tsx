import { useTheme } from "../theme/ThemeContext";
import { StyleSheet, Text, View } from "react-native";
import { passwordLabel, passwordRules, passwordScore } from "../auth/passwordRules";
import { colors, type, liveStyles } from "../theme/ios";

const COLORS = ["#FF453A", "#FF9F0A", "#FFD60A", "#30D158"];

export function PasswordMeter({ password }: { password: string }) {
  useTheme();
  const rules = passwordRules(password);
  const score = passwordScore(password);
  const active = Math.max(score, password.length > 0 ? 1 : 0);

  return (
    <View style={styles.wrap}>
      <View style={styles.barRow}>
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              styles.segment,
              { backgroundColor: index < active ? COLORS[active - 1] : colors.surfaceRaised },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: active ? COLORS[active - 1] : colors.secondary }]}>
        {password.length === 0 ? "Seguridad" : passwordLabel(score)}
      </Text>
      <View style={styles.rules}>
        {rules.map((rule) => (
          <View key={rule.id} style={styles.rule}>
            <View style={[styles.mark, rule.passed && styles.markOn]}>
              {rule.passed ? <Text style={styles.check}>✓</Text> : null}
            </View>
            <Text style={[styles.ruleText, rule.passed && styles.ruleTextOn]}>{rule.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    marginTop: 16,
    paddingHorizontal: 4,
    gap: 10,
  },
  barRow: {
    flexDirection: "row",
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  label: {
    ...type.footnote,
    fontWeight: "600",
  },
  rules: {
    gap: 8,
  },
  rule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mark: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: colors.tertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  markOn: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  check: {
    color: colors.bg,
    fontSize: 11,
    fontWeight: "700",
  },
  ruleText: {
    ...type.callout,
    fontSize: 15,
    color: colors.secondary,
  },
  ruleTextOn: {
    color: colors.label,
  },
}));
