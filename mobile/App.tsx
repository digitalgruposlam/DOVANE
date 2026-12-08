import { AuthProvider } from "./src/auth/AuthContext";
import { TrialNoticeProvider } from "./src/auth/TrialNotice";
import RootNavigator from "./src/navigation/RootNavigator";
import { ThemeProvider } from "./src/theme/ThemeContext";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TrialNoticeProvider>
          <RootNavigator />
        </TrialNoticeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
