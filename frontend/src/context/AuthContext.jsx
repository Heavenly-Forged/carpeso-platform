import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  apiRequest,
  getAccessToken,
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
} from "../services/api";

const AuthContext = createContext(null);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function restoreUser() {
  // A still-valid access token is enough on its own; apiRequest falls back to the
  // refresh cookie when it has expired.
  if (getAccessToken()) return apiRequest("/auth/me");
  return (await refreshSession()).user;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connectionFailed, setConnectionFailed] = useState(false);
  // null | "signing_out" | "signed_out" - drives the full-screen sign-out transition
  const [signOutPhase, setSignOutPhase] = useState(null);

  const restoreSession = useCallback(async () => {
    setLoading(true);
    setConnectionFailed(false);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        setUser(await restoreUser());
        break;
      } catch (err) {
        // Only an explicit rejection ends the session; an unreachable server does not.
        if (!err.isConnectionProblem) {
          setAccessToken(null);
          setUser(null);
          break;
        }
        if (attempt === 2) setConnectionFailed(true);
        else await wait(1200);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    restoreSession();
    return () => setSessionExpiredHandler(null);
  }, [restoreSession]);

  const value = useMemo(() => {
    // Returns the signed-in user, or the verification details when a code is needed first
    function startSession(data) {
      if (data.verification_required) return data;
      setAccessToken(data.access_token);
      setConnectionFailed(false);
      setUser(data.user);
      return data.user;
    }

    return {
      user,
      loading,
      connectionFailed,
      signOutPhase,
      restoreSession,
      updateUser: setUser,

      async login(email, password) {
        return startSession(
          await apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })
        );
      },

      async register(payload) {
        return startSession(
          await apiRequest("/auth/register", { method: "POST", body: JSON.stringify(payload) })
        );
      },

      async verifyEmail(token, code) {
        return startSession(
          await apiRequest("/auth/verify-email", {
            method: "POST",
            body: JSON.stringify({ verification_token: token, code }),
          })
        );
      },

      resendCode(token) {
        return apiRequest("/auth/resend-code", {
          method: "POST",
          body: JSON.stringify({ verification_token: token }),
        });
      },

      async logout() {
        setSignOutPhase("signing_out");
        await Promise.all([
          apiRequest("/auth/logout", { method: "POST" }).catch(() => {}),
          wait(650),
        ]);
        setAccessToken(null);
        setUser(null);
        setSignOutPhase("signed_out");
        await wait(1300);
        setSignOutPhase(null);
      },

      hasPermission(code) {
        if (!user) return false;
        return user.roles.includes("Superadmin") || user.permissions.includes(code);
      },
    };
  }, [user, loading, connectionFailed, signOutPhase, restoreSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
