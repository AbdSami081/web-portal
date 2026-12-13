"use client";
import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { login as apiLogin, saveTokens, clearTokens, getAccessToken, logoutOnServer, LoginPayload } from "../api+/sap/auth/authService";
import { getUserAccess, UserAccessEntry } from "../api+/sap/authorization/authorizationService";
import { useAuthStore } from "@/stores/useAuthStore";
import { clearPermissionsCache } from "@/lib/api/permissionsCache";
import { clearApiResponseCache } from "@/lib/apiClient";
import { clearFieldAccessCache } from "@/lib/field-access/fieldAccessState";
import { useBranchStore } from "@/stores/useBranchStore";
import { clientSettings } from "@/lib/config/Client/clientSettings";
import { useUoMStore } from "@/stores/useUoMStore";
import { useSalesPersonsStore } from "@/stores/useSalesPersonsStore";
import { getBranches, getMyBranches } from "@/api+/sap/branch";
import { toast } from "sonner";
import {Field, getAllFields,assignUserFields, getAdminSettings} from "@/api+/sap/administration/administrationService";
import { usePublicConfigStore } from "@/stores/usePublicConfigStore";
import { queuePendingLogout, flushPendingLogout } from "@/lib/audit/pendingLogout";
// import { getChartOfAccounts } from "@/api+/sap/financial/financialService";
import { useChartOfAccountsStore } from "@/stores/useChartOfAccountsStore";
import { clearDistributionRulesCache } from "@/api+/sap/master-data/distribution/distributionService";
import { clearActiveDimensionsCache } from "@/hooks/useActiveDimensions";
import { clearItemCache } from "@/lib/sap/helpers/itemCacheHelper";
import { clearUserNameCache } from "@/lib/sap/helpers/userNameCache";
interface User {
  empId: string;
  sapUserId?: number;
  userName: string;
  fullName?: string;
  role: string;
  allowedModules?: string[];
  isSuperAdmin: boolean;
  companyDB: string;
  companyName: string;
}

const resolveCompanyName = (companyDB: string): string => {
  const db = (companyDB || "").trim();
  const list = usePublicConfigStore.getState().sapDatabases;
  const match =
    list.find((d) => (d.CompanyDB || "").toLowerCase() === db.toLowerCase()) ||
    (list.length === 1 ? list[0] : undefined);
  return match?.CompanyName || db;
};

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  isPermissionsLoading: boolean;
  fields: Field[];
  login: (userName: string, password: string, dbParams?: Partial<LoginPayload>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const parseJwt = (token: string) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
};

const buildUser = (
  decoded: Record<string, any>,
  access: UserAccessEntry[] | null,
  companyDB: string,
  overrides?: Partial<User>
): User => {
  const allowedModulesClaim = decoded.AllowedModules || decoded.allowedModules || "";
  const tokenModules = allowedModulesClaim
    .split(',')
    .map((id: string) => id.trim().toLowerCase())
    .filter((id: string) => id !== "");

  let uniqueAllowed = tokenModules;
  if (access) {
    const dbAllowed = access.flatMap((a) => (a.componentId ? [a.moduleId, a.componentId] : [a.moduleId]));
    uniqueAllowed = [...new Set([...tokenModules, ...dbAllowed.map((id) => id.toLowerCase())])];
  }

  const role = decoded.role || decoded["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
  const isAdmin = role?.toLowerCase() === "admin";
  const isSuperAdmin =
    decoded.isSuperAdmin === "True" ||
    decoded.issuperadmin === "True" ||
    decoded.isSuperAdmin === true;

  const rawSapUserId = overrides?.sapUserId ?? decoded.SapUserId ?? decoded.sapUserId ?? decoded.SAPUserId ?? decoded.userId;
  const sapUserId = rawSapUserId !== undefined && rawSapUserId !== null ? Number(rawSapUserId) : undefined;

  const userName = overrides?.userName || decoded.UserName || decoded.userName || decoded.unique_name || decoded.name || "";
  const fullName = overrides?.fullName || decoded.FullName || decoded.fullName || decoded.unique_name || decoded.name || userName;

  return {
    empId: overrides?.empId || decoded.sub || decoded.nameid,
    sapUserId,
    userName,
    fullName,
    role: overrides?.role || role || (isAdmin ? "Admin" : "User"),
    allowedModules: uniqueAllowed,
    isSuperAdmin: overrides?.isSuperAdmin ?? isSuperAdmin,
    companyDB: companyDB || "SBODemoAU",
    companyName: resolveCompanyName(companyDB || "SBODemoAU"),
  };
};

const initializeBranchSession = async (force = false) => {
  const branchStore = useBranchStore.getState();
  if (!clientSettings.branchEnabled) {
    branchStore.clearBranch();
    return;
  }

  const shouldDecidePopup = force || (branchStore.sessionDefaultBranch === null && !branchStore.needsBranchSelection);

  try {
    const adminSettings = await getAdminSettings();
    if (adminSettings?.MultiBranchEnabled === false) {
      branchStore.setAllBranches([]);
      branchStore.setAssignedBranches([]);
      branchStore.setNeedsBranchSelection(false);
      return;
    }

    const [allBranches, myBranches] = await Promise.all([
      getBranches(),
      getMyBranches(),
    ]);

    const assignedIds = new Set(myBranches.branches.map((b) => b.BPLID));
    const assigned = allBranches.filter((b) => assignedIds.has(b.BPLID));

    branchStore.setAllBranches(allBranches);
    branchStore.setAssignedBranches(assigned);
    branchStore.setSuggestedDefaultBranch(myBranches.defaultBranch);

    if (!shouldDecidePopup) return;

    if (assigned.length === 0) {
      toast.error("You are not assigned any branch. Contact your system administrator.");
      return;
    }

    branchStore.setNeedsBranchSelection(true);
  } catch (err) {
    console.error("Failed to initialize branch session", err);
  }
};

const refreshPermissions = async (
  decoded: Record<string, any>,
  empId: string,
  companyDB: string,
  overrides: Partial<User> | undefined,
  onUpdate: (user: User) => void,
  onLoadingChange: (loading: boolean) => void
) => {
  onLoadingChange(true);
  try {
    const access = await getUserAccess(empId, companyDB);
    onUpdate(buildUser(decoded, access, companyDB, overrides));
  } catch (err) {
    console.error("Failed to load permissions from DB", err);
    onUpdate(buildUser(decoded, null, companyDB, overrides));
  } finally {
    onLoadingChange(false);
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isPermissionsLoading, setIsPermissionsLoading] = useState(false);
  const [fields, setFields] = useState<Field[]>([]);
  const bootstrappedRef = useRef(false);
  const loginInProgressRef = useRef(false);

  useEffect(() => {
    if (bootstrappedRef.current) return;
    bootstrappedRef.current = true;

    void usePublicConfigStore.getState().load();
    void flushPendingLogout();
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => void flushPendingLogout());
    }

    const token = getAccessToken();
    if (!token) return;

    const decoded = parseJwt(token);
    if (!decoded) return;

    const companyDB = decoded.CompanyDB || decoded.companyDB || "SBODemoAU";
    const empId = decoded.sub || decoded.nameid;

    const savedSapUserId = typeof window !== "undefined" ? localStorage.getItem("sapUserId") : null;
    const initialOverrides = savedSapUserId ? { sapUserId: Number(savedSapUserId) } : undefined;

    setAccessToken(token);
    useAuthStore.getState().startExpiryTimer(token);
    
    setUser(buildUser(decoded, null, companyDB, initialOverrides));
    

    void refreshPermissions(
      decoded,
      empId,
      companyDB,
      initialOverrides,
      setUser,
      setIsPermissionsLoading
    );
    void initializeBranchSession();
    void useUoMStore.getState().loadUoMs();
    void useSalesPersonsStore.getState().loadSalesPersons();
    void useChartOfAccountsStore.getState().loadChartOfAccounts();
  }, []);

  useEffect(() => {
    const token = getAccessToken();

    if (token && pathname === "/") {
      router.push("/dashboard");
    } else if (!token && pathname !== "/") {
      router.push("/");
    }

    const checkToken = () => {
      const currentToken = getAccessToken();
      if (!currentToken && pathname !== "/") {
        useAuthStore.getState().setSessionExpired(true);
      }
    };

    const interval = setInterval(checkToken, 5000);
    return () => clearInterval(interval);
  }, [pathname, router]);

  const login = async (userName: string, password: string, dbParams?: Partial<LoginPayload>) => {
    if (loginInProgressRef.current) return;
    loginInProgressRef.current = true;

    try {
      const data = await apiLogin({
        userName,
        password,
        ...dbParams
      });

      if (!data.accessToken) {
        throw new Error("Invalid login response from server.");
      }

      const decoded = parseJwt(data.accessToken);
      if (!decoded) {
        throw new Error("Invalid authentication token received from server.");
      }

      const companyDB = decoded.CompanyDB || decoded.companyDB || dbParams?.companyDB || "SBODemoAU";
      const empId = data.user.empId || String(decoded.sub || decoded.nameid || "");

      if (data.user.sapUserId !== undefined && data.user.sapUserId !== null) {
        localStorage.setItem("sapUserId", String(data.user.sapUserId));
      }

      const overrides = {
        empId,
        sapUserId: data.user.sapUserId,
        userName: data.user.userName,
        fullName: data.user.fullName || data.user.userName,
        role: data.user.role,
      };

      saveTokens(data.accessToken, data.refreshToken);
      setAccessToken(data.accessToken);
      useAuthStore.getState().startExpiryTimer(data.accessToken);

      const immediateUser = buildUser(decoded, null, companyDB, overrides);
      setUser(immediateUser);
      router.push("/dashboard");
      void useUoMStore.getState().loadUoMs();
      void useSalesPersonsStore.getState().loadSalesPersons();
      // Load master fields after successful login
// Load master fields after successful login
// try {
//   const masterFields = await getAllFields();
//   setFields(masterFields);
//   console.log("Master fields loaded:", masterFields);
// } catch (error) {
//   console.error("Failed to load master fields:", error);
//   setFields([]);
// }

      void refreshPermissions(
        decoded,
        empId,
        companyDB,
        overrides,
        setUser,
        setIsPermissionsLoading
      );
      useBranchStore.getState().clearBranch();
      void initializeBranchSession(true);
    } catch (error: any) {
      if (error.message === 'Network Error' || error.code === 'ERR_NETWORK') {
        throw new Error("Server is currently unreachable. Please ensure the API server is running.");
      }
      if (error.code === 'ECONNABORTED') {
        throw new Error("Login request timed out. Please try again.");
      }

      const responseData = error?.response?.data;
      const serverMessage =
        typeof responseData === "string" && responseData.trim()
          ? responseData
          : responseData?.detail || responseData?.message || responseData?.error;

      throw new Error(
        serverMessage || error?.message || "Login failed due to an unknown error."
      );
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const logout = async () => {
    const currentToken = getAccessToken();
    const loggedOutOnServer = await logoutOnServer(false);
    if (!loggedOutOnServer && currentToken) {
      queuePendingLogout(currentToken, false);
    }
    setUser(null);
    setAccessToken(null);
    setIsPermissionsLoading(false);
    setFields([]);
    if (typeof window !== "undefined") {
      localStorage.removeItem("sapUserId");
    }
    clearTokens();
    clearPermissionsCache();
    clearApiResponseCache();
    clearFieldAccessCache();
    useAuthStore.getState().resetSession();
    useBranchStore.getState().clearBranch();
    useUoMStore.getState().reset();
    useSalesPersonsStore.getState().reset();
    useChartOfAccountsStore.getState().reset();
    clearDistributionRulesCache();
    clearActiveDimensionsCache();
    clearItemCache();
    clearUserNameCache();
    if (typeof window !== "undefined") {
      sessionStorage.clear();
    }
    router.push("/");
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, isPermissionsLoading, fields, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};
