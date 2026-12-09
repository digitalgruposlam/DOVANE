import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/auth/AuthContext";
import { TrialNoticeProvider } from "./src/auth/TrialNotice";
import { GarmentPickModal } from "./src/components/GarmentPickModal";
import RootNavigator from "./src/navigation/RootNavigator";
import { ScanQueueProvider } from "./src/outfit/scanQueue";
import { ThemeProvider } from "./src/theme/ThemeContext";

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <TrialNoticeProvider>
            <ScanQueueProvider>
              <RootNavigator />
              <GarmentPickModal />
            </ScanQueueProvider>
          </TrialNoticeProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
