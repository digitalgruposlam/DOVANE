export type PasswordRule = {
  id: "length" | "upper" | "lower" | "number";
  label: string;
  passed: boolean;
};

export function passwordRules(password: string): PasswordRule[] {
  return [
    { id: "length", label: "8 caracteres o más", passed: password.length >= 8 },
    { id: "upper", label: "Una mayúscula", passed: /[A-Z]/.test(password) },
    { id: "lower", label: "Una minúscula", passed: /[a-z]/.test(password) },
    { id: "number", label: "Un número", passed: /\d/.test(password) },
  ];
}

export function passwordScore(password: string): number {
  return passwordRules(password).filter((rule) => rule.passed).length;
}

export function passwordLabel(score: number): string {
  if (score <= 1) return "Débil";
  if (score === 2) return "Regular";
  if (score === 3) return "Buena";
  return "Segura";
}

export function passwordIsValid(password: string): boolean {
  return passwordScore(password) === 4;
}
