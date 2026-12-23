import { useCallback, useState } from "react";
import SEO from "../shared/seo/SEO";
import SpaceBackground from "../shared/components/background/SpaceBackground";
import { AdminLoginForm } from "../features/admin/components/AdminLoginForm";
import { AdminDashboard } from "../features/admin/components/AdminDashboard";
import {
  clearAdminSession,
  getStoredAdminSession,
  loginAdmin,
  saveAdminSession,
} from "../features/admin/utils/adminApi";

export default function AdminPage() {
  const [session, setSession] = useState(() => getStoredAdminSession());
  const [authMessage, setAuthMessage] = useState("");

  const handleLogin = useCallback(async ({ username, password, totp }) => {
    const result = await loginAdmin({ username, password, totp });
    const nextSession = saveAdminSession(result);
    setAuthMessage("");
    setSession(nextSession);
  }, []);

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setAuthMessage("");
    setSession(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    clearAdminSession();
    setAuthMessage("Your admin session expired. Please login again.");
    setSession(null);
  }, []);

  return (
    <>
      <SEO
        title="Admin Panel | Jamia Academy"
        description="Jamia Academy certificate administration panel."
        path="/admin"
        robots="noindex, nofollow"
        imageAlt="Jamia Academy admin panel"
      />
      <div className="relative min-h-svh w-full overflow-hidden">
        <SpaceBackground />
        <main
          className={`relative z-10 mx-auto flex min-h-svh w-full flex-col items-center justify-center px-4 sm:px-6 ${
            session ? "py-10" : "py-16"
          }`}
        >
          {session ? (
            <AdminDashboard
              token={session.accessToken}
              onLogout={handleLogout}
              onSessionExpired={handleSessionExpired}
            />
          ) : (
            <AdminLoginForm
              key={authMessage}
              onSubmit={handleLogin}
              initialMessage={authMessage}
            />
          )}
        </main>
      </div>
    </>
  );
}
