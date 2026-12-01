import { AuthProvider } from "./controllers/useAuthController";
import { AppRouter } from "./routes/AppRouter";

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
