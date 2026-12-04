import { NativeStackScreenProps } from "@react-navigation/native-stack";
import WelcomeView from "./WelcomeView";
import { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export default function WelcomeScreen({ navigation }: Props) {
  return (
    <WelcomeView
      onCreateAccount={() => navigation.navigate("SignUpMethod")}
      onSignIn={() => navigation.navigate("SignIn")}
    />
  );
}
