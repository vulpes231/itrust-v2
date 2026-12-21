import React, { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { setAuthorization } from "../helpers/apiHelper";
import { useProfile } from "../hooks/userHooks";
import { useMutation } from "@tanstack/react-query";
import { logoutUser } from "../services/auth/logout";
import { validateSession } from "../constants";

// const publicRoutes = ["/login", "/twofactor"];

// const routesAllowedForIncompleteProfile = [
//   "/contact",
//   "/profile",
//   "/personal",
//   "/twofactor",
//   "/verifyemail",
// ];

const AuthProtected = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const isPending2FA = sessionStorage.getItem("pending2FA") === "true";

  if (isPending2FA) {
    return <Navigate to="/twofactor" replace />;
  }

  const { userProfile, loading, token } = useProfile();

  const [sessionValid, setSessionValid] = useState(() => validateSession());

  const userLoginType =
    localStorage.getItem("loginType") ||
    sessionStorage.getItem("loginType") ||
    "user";

  const isSuperUser = userLoginType === "superuser";

  const isAuthenticated = !loading && !!token;

  const kycStatus = userProfile?.identityVerification?.kycStatus;
  const isProfileComplete = userProfile?.accountStatus?.isProfileComplete;

  const twoFaVerified = userProfile?.accountStatus?.twoFaVerified;
  const twoFaActivated = userProfile?.accountStatus?.twoFaActivated;

  const needsTwoFaVerification = twoFaActivated && !twoFaVerified;
  const isOnTwoFaPage = location.pathname === "/twofactor";

  // Validate session on route changes
  useEffect(() => {
    const valid = validateSession();
    setSessionValid(valid);
  }, [location.pathname]);

  // Validate session periodically while the application is open
  useEffect(() => {
    const interval = setInterval(() => {
      const valid = validateSession();

      if (!valid) {
        setSessionValid(false);
        navigate("/login", { replace: true });
      }
    }, 30 * 1000);

    return () => clearInterval(interval);
  }, [navigate]);

  useEffect(() => {
    if (!loading && token && sessionValid) {
      setAuthorization(token);
    }
  }, [loading, token, sessionValid]);

  const shouldRedirectToContact =
    !loading &&
    token &&
    userProfile &&
    !isProfileComplete &&
    ![
      "/contact",
      "/profile",
      "/personal",
      "/twofactor",
      "/verifyemail",
    ].includes(location.pathname) &&
    !needsTwoFaVerification;

  if (!sessionValid) {
    console.log("yes");
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return null; // Replace with your loading component if available
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Two-factor redirects
  if (!isSuperUser && needsTwoFaVerification && !isOnTwoFaPage) {
    return <Navigate to="/twofactor" replace />;
  }

  if (!needsTwoFaVerification && isOnTwoFaPage) {
    return <Navigate to="/dashboard" replace />;
  }

  if (shouldRedirectToContact) {
    return <Navigate to="/contact" replace />;
  }

  return children;
};

const AccessRoute = ({ component: Component, ...rest }) => {
  return (
    <Route
      {...rest}
      render={(props) => {
        return (
          <>
            {" "}
            <Component {...props} />{" "}
          </>
        );
      }}
    />
  );
};

const PublicRoute = ({ children }) => {
  const { loading, token } = useProfile();

  if (loading) return null;

  const hasValidSession = !!token && validateSession();

  if (hasValidSession) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export { AuthProtected, AccessRoute, PublicRoute };
