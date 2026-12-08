import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { nextOnboardingRoute } from "../auth/onboarding";
import AddGarmentView from "../views/AddGarmentView";
import BodyMetricsView from "../views/BodyMetricsView";
import ClosetView from "../views/ClosetView";
import DirtyLaundryView from "../views/DirtyLaundryView";
import CreateOutfitView from "../views/CreateOutfitView";
import DressPreferenceView from "../views/DressPreferenceView";
import HomeView from "../views/HomeView";
import ManualOutfitBuilderView from "../views/ManualOutfitBuilderView";
import MyOutfitsView from "../views/MyOutfitsView";
import PlannerView from "../views/PlannerView";
import ProfilePhotoView from "../views/ProfilePhotoView";
import ProfileView from "../views/ProfileView";
import RecentlyViewedView from "../views/RecentlyViewedView";
import SavedShopProductView from "../views/SavedShopProductView";
import SettingsView from "../views/SettingsView";
import ShopView from "../views/ShopView";
import SignUpFormView from "../views/SignUpFormView";
import StylePhotosView from "../views/StylePhotosView";
import TermsPrivacyView from "../views/TermsPrivacyView";
import VerifyCodeView from "../views/VerifyCodeView";
import WelcomeScreen from "../views/WelcomeScreen";
import { useTheme } from "../theme/ThemeContext";
import { colors, liveStyles } from "../theme/ios";
import { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { ready, session } = useAuth();
  const { mode, ready: themeReady } = useTheme();

  if (!ready || !themeReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.boot}>
          <ActivityIndicator color={colors.label} />
        </View>
      </SafeAreaProvider>
    );
  }

  const navTheme = {
    ...DefaultTheme,
    dark: mode === "dark",
    colors: {
      ...DefaultTheme.colors,
      background: colors.bg,
      card: colors.bg,
      text: colors.label,
      border: colors.bg,
      primary: colors.label,
      notification: colors.label,
    },
  };

  const initialRouteName = session?.onboarded
    ? "Home"
    : session
      ? nextOnboardingRoute(session)
      : "Welcome";

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          initialRouteName={initialRouteName}
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen
            name="SignIn"
            getComponent={() => require("../views/SignInView").default}
          />
          <Stack.Screen
            name="SignUpMethod"
            getComponent={() => require("../views/SignUpMethodView").default}
          />
          <Stack.Screen name="SignUpForm" component={SignUpFormView} />
          <Stack.Screen name="VerifyCode" component={VerifyCodeView} />
          <Stack.Screen
            name="StylePhotos"
            component={StylePhotosView}
            initialParams={
              session && !session.onboarded
                ? { name: session.name, mode: "onboarding" as const }
                : undefined
            }
          />
          <Stack.Screen name="ProfilePhoto" component={ProfilePhotoView} />
          <Stack.Screen
            name="BodyMetrics"
            component={BodyMetricsView}
            initialParams={session && !session.onboarded ? { name: session.name } : undefined}
          />
          <Stack.Screen
            name="DressPreference"
            component={DressPreferenceView}
            initialParams={session && !session.onboarded ? { name: session.name } : undefined}
          />
          <Stack.Screen
            name="Home"
            component={HomeView}
            initialParams={session?.onboarded ? { name: session.name } : undefined}
          />
          <Stack.Screen
            name="Closet"
            component={ClosetView}
            options={{ animation: "fade_from_bottom", animationDuration: 380 }}
          />
          <Stack.Screen
            name="DirtyLaundry"
            component={DirtyLaundryView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="AddGarment"
            component={AddGarmentView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="CreateOutfit"
            component={CreateOutfitView}
            options={{ animation: "fade_from_bottom", animationDuration: 380 }}
          />
          <Stack.Screen
            name="ManualOutfitBuilder"
            component={ManualOutfitBuilderView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="MyOutfits"
            component={MyOutfitsView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="Planner"
            component={PlannerView}
            options={{ animation: "fade_from_bottom", animationDuration: 420 }}
          />
          <Stack.Screen
            name="Shop"
            component={ShopView}
            options={{ animation: "fade_from_bottom", animationDuration: 380 }}
          />
          <Stack.Screen
            name="RecentlyViewed"
            component={RecentlyViewedView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="SavedShopProduct"
            component={SavedShopProductView}
            options={{ animation: "fade_from_bottom", animationDuration: 320 }}
          />
          <Stack.Screen name="Profile" component={ProfileView} />
          <Stack.Screen
            name="Settings"
            component={SettingsView}
            options={{ animation: "slide_from_right" }}
          />
          <Stack.Screen name="TermsPrivacy" component={TermsPrivacyView} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    boot: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
