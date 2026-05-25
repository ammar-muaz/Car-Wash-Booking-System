
import { useCallback, useEffect, useRef, useState } from "react";
import { LoginScreen } from "./components/LoginScreen";
import { RegisterScreen } from "./components/RegisterScreen";
import { RegisterSuccessScreen } from "./components/RegisterSuccessScreen";
import { ForgotPasswordScreen } from "./components/ForgotPasswordScreen";
import { ManageProfileScreen } from "./components/ManageProfileScreen";
import { CustomerDashboard } from "./components/CustomerDashboard";
import { CarDetailsForm } from "./components/CarDetailsForm";
import { CarImageUploadScreen } from "./components/CarImageUploadScreen";
import { ServiceSelectionScreen } from "./components/ServiceSelectionScreen";
import { LocationDateScreen } from "./components/LocationDateScreen";
import { BookingSummaryScreen } from "./components/BookingSummaryScreen";
import { PaymentScreen } from "./components/PaymentScreen";
import { BookingConfirmationScreen } from "./components/BookingConfirmationScreen";
import { BookingHistoryScreen } from "./components/BookingHistoryScreen";
import { AdminDashboard } from "./components/AdminDashboard";
import { ServiceProviderDashboard } from "./components/ServiceProviderDashboard";
import { JobDetailsScreen } from "./components/JobDetailsScreen";
import { AssignBookingInterface } from "./components/AssignBookingInterface";
import { ManageUsersInterface } from "./components/ManageUsersInterface";
import { ReportingInterface } from "./components/ReportingInterface";
import { AdminReviewsPage } from "./components/AdminReviewsPage";
import { ProviderReviewsPage } from "./components/ProviderReviewsPage";
import { CustomerReviewsPage } from "./components/CustomerReviewsPage";
import { supabase } from "../lib/supabaseClient";
import { notifyUser, notifyAdmins } from "../lib/notificationHelpers";
import { NotificationsPage } from "./components/NotificationsPage";
import { LeaveManagementPage } from "./components/LeaveManagementPage";
import { ServicePackagesPage } from "./components/ServicePackagesPage";
import { HelpPage } from "./components/HelpPage";
import { SettingsPage } from "./components/SettingsPage";
import { Toaster } from "sonner";
import React from "react";

type Screen =
  | "login"
  | "register"
  | "registerSuccess"
  | "forgotPassword"
  | "manageProfile"
  | "customerDashboard"
  | "carDetails"
  | "carImageUpload"
  | "serviceSelection"
  | "locationDate"
  | "bookingSummary"
  | "payment"
  | "confirmation"
  | "history"
  | "adminDashboard"
  | "providerDashboard"
  | "jobDetails"
  | "manageBookings"
  | "manageUsers"
  | "reports"
  | "adminReviews"
  | "providerReviews"
  | "customerReviews"
  | "notifications"
  | "leaveManagement"
  | "servicePackages"
  | "help"
  | "settings";

interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address?: string;
  role: "customer" | "admin" | "serviceProvider";
}

interface Service {
  id: string;
  name: string;
  description: string;
  duration: string;
  price: number;
  features: string[];
}

interface Booking {
  id: string;
  bookingId: string;
  userId: string;
  customerName: string;
  service: string;
  date: string;
  timeSlot: string;
  address: string;
  carDetails: string;
  amount: number;
  status: "Pending" | "Confirmed" | "In Progress" | "Completed" | "Cancelled" | "Assigned" | "En Route" | "Issue/Delayed" | "Completion Pending";
  paymentMethod: string;
  paymentStatus: string;
  assignedTo?: string;
  assignedProviderId?: string;
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
  } | null;
  proofOfCompletion?: string;
  issueReport?: {
    reason: string;
    remarks: string;
    reportedAt: string;
  };
  specialInstructions?: string;
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  address?: string | null;
  role: "customer" | "admin" | "serviceProvider";
  status?: "Active" | "Inactive" | null;
  created_at?: string | null;
}

interface BookingRow {
  id: string;
  booking_id: string;
  user_id: string;
  customer_name: string;
  service_name: string;
  scheduled_date: string;
  time_slot: string;
  address: string;
  car_details: string;
  amount: number;
  status: Booking["status"];
  payment_method: string | null;
  payment_status: string | null;
  assigned_to: string | null;
  assigned_provider_id: string | null;
  ai_dirt_level: "Clean" | "Moderate" | "Very Dirty" | null;
  ai_image_url: string | null;
  proof_of_completion_url: string | null;
  issue_reason: string | null;
  issue_remarks: string | null;
  issue_reported_at: string | null;
  special_instructions: string | null;
  created_at: string;
}

interface DirectoryUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: "customer" | "serviceProvider" | "admin";
  status: "Active" | "Inactive";
  registeredDate: string;
  totalBookings?: number;
}

interface BookingData {
  carDetails: {
    carBrand: string;
    carModel: string;
    carType: string;
    plateNumber: string;
    carColor: string;
  };
  service: Service;
  location: {
    address: string;
    date: string;
    timeSlot: string;
    travelFee: number;
    selectedArea: string;
  };
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
    imageUrl: string;
  } | null;
}

export default function App() {
  const AUTH_STORAGE_KEY = "sb-zhpjxngvnydqoimtknli-auth-token";
  const debugLog = (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.info("[auth]", ...args);
    }
  };
  const [currentScreen, setCurrentScreen] = useState<Screen>("login");
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string>("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [serviceProviders, setServiceProviders] = useState<Array<{ email: string; name: string; id: string }>>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [providerInitialNav, setProviderInitialNav] = useState<"dashboard" | "history" | "leave">("dashboard");
  const [helpRole, setHelpRole] = useState<"customer" | "admin" | "serviceProvider">("customer");

  // Booking flow state
  const [bookingFormDraft, setBookingFormDraft] = useState<Partial<BookingData>>({});
  const [lastBookingId, setLastBookingId] = useState<string>("");
  const [editRedirectMode, setEditRedirectMode] = useState<"summary" | null>(null);
  const [selectedJobForDetails, setSelectedJobForDetails] = useState<Booking | null>(null);
  const currentScreenRef = useRef<Screen>(currentScreen);
  const currentUserRef = useRef<UserProfile | null>(currentUser);
  const attemptedSessionRecoveryRef = useRef(false);
  const isAuthInitializingRef = useRef(true);
  const isAuthRecoveringRef = useRef(false);

  useEffect(() => {
    currentScreenRef.current = currentScreen;
  }, [currentScreen]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const mapProfile = (row: ProfileRow): UserProfile => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone || "",
    address: row.address || "",
    role: row.role,
  });

  const mapBooking = (row: BookingRow): Booking => ({
    id: row.id,
    bookingId: row.booking_id,
    userId: row.user_id,
    customerName: row.customer_name,
    service: row.service_name,
    date: row.scheduled_date,
    timeSlot: row.time_slot,
    address: row.address,
    carDetails: row.car_details,
    amount: row.amount,
    status: row.status,
    paymentMethod: row.payment_method || "",
    paymentStatus: row.payment_status || "",
    assignedTo: row.assigned_to || undefined,
    assignedProviderId: row.assigned_provider_id || undefined,
    aiAnalysis: row.ai_dirt_level
      ? {
          dirtLevel: row.ai_dirt_level,
        }
      : null,
    proofOfCompletion: row.proof_of_completion_url || undefined,
    issueReport: row.issue_reason
      ? {
          reason: row.issue_reason,
          remarks: row.issue_remarks || "",
          reportedAt: row.issue_reported_at || "",
        }
      : undefined,
    specialInstructions: row.special_instructions || undefined,
  });

  const routeByRole = (role: UserProfile["role"]) => {
    if (role === "admin") {
      setCurrentScreen("adminDashboard");
    } else if (role === "serviceProvider") {
      setCurrentScreen("providerDashboard");
    } else {
      setCurrentScreen("customerDashboard");
    }
  };

  const getAllowedScreensForRole = (role: UserProfile["role"]) => {
    if (role === "admin") {
      return new Set<Screen>([
        "adminDashboard",
        "manageBookings",
        "manageUsers",
        "reports",
        "adminReviews",
        "manageProfile",
        "settings",
      ]);
    }
    if (role === "serviceProvider") {
      return new Set<Screen>(["providerDashboard", "manageProfile", "jobDetails", "providerReviews", "settings"]);
    }
    return new Set<Screen>([
      "customerDashboard",
      "carDetails",
      "carImageUpload",
      "serviceSelection",
      "locationDate",
      "bookingSummary",
      "payment",
      "confirmation",
      "history",
      "customerReviews",
      "manageProfile",
      "settings",
    ]);
  };

  const resolvePostLoginScreen = (profile: UserProfile) => {
    const savedScreen = localStorage.getItem("lastScreen") as Screen | null;
    if (savedScreen && getAllowedScreensForRole(profile.role).has(savedScreen)) {
      setCurrentScreen(savedScreen);
    } else {
      routeByRole(profile.role);
    }
  };

  const hasStoredSession = () => {
    return Boolean(localStorage.getItem(AUTH_STORAGE_KEY));
  };

  const clearStoredSession = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  const restoreSessionFromStorage = async () => {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
      if (!parsed?.access_token || !parsed?.refresh_token) {
        clearStoredSession();
        return null;
      }
      const { data, error } = await supabase.auth.setSession({
        access_token: parsed.access_token,
        refresh_token: parsed.refresh_token,
      });
      if (error) {
        console.warn("Session restore failed", error);
        clearStoredSession();
        return null;
      }
      return data.session?.user || null;
    } catch (error) {
      console.warn("Failed to parse stored session", error);
      clearStoredSession();
      return null;
    }
  };

  const refreshSessionWithTimeout = async () => {
    try {
      return await Promise.race([
        supabase.auth.refreshSession(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Session Refresh Timeout")), 8000)),
      ]);
    } catch (error) {
      console.warn("Session refresh failed", error);
      return { data: { session: null }, error };
    }
  };

  useEffect(() => {
    if (currentScreen === "login" || currentScreen === "register" || currentScreen === "forgotPassword") {
      return;
    }
    localStorage.setItem("lastScreen", currentScreen);
  }, [currentScreen]);

  const loadBookingsFor = async (profile: UserProfile) => {
    let query = supabase.from("bookings").select("*").order("created_at", { ascending: false });
    if (profile.role === "customer") {
      query = query.eq("user_id", profile.id);
    } else if (profile.role === "serviceProvider") {
      query = query.or(`assigned_provider_id.eq.${profile.id},assigned_to.ilike.${profile.email}`);
    }
    const { data, error } = await query;
    if (error) {
      console.error("Failed to load bookings", error);
      return;
    }
    setBookings((data || []).map(mapBooking));
  };

  const loadServiceProviders = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .eq("role", "serviceProvider");
    if (error) {
      console.error("Failed to load service providers", error);
      return;
    }
    setServiceProviders(
      (data || []).map((row) => ({
        id: row.id,
        email: row.email,
        name: row.full_name,
      }))
    );
  };

  const loadDirectoryUsers = async () => {
    const { data, error } = await supabase.from("profiles").select("*");
    if (error) {
      console.error("Failed to load users", error);
      return;
    }
    const { data: bookingCounts } = await supabase
      .from("bookings")
      .select("user_id", { count: "exact", head: false });

    const totals: Record<string, number> = {};
    if (bookingCounts) {
      bookingCounts.forEach((row: { user_id: string }) => {
        totals[row.user_id] = (totals[row.user_id] || 0) + 1;
      });
    }

    setDirectoryUsers(
      (data || []).map((row: ProfileRow) => ({
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone || "",
        role: row.role,
        status: row.status === "Inactive" ? "Inactive" : "Active",
        registeredDate: row.created_at || new Date().toISOString(),
        totalBookings: totals[row.id] || 0,
      }))
    );
  };

  const loadProfile = async (user: { id: string; email?: string | null; user_metadata?: { full_name?: string; role?: string } }) => {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (data) {
      const metadataPhone = user.user_metadata?.phone || "";
      if (!data.phone && metadataPhone) {
        await supabase
          .from("profiles")
          .update({ phone: metadataPhone })
          .eq("id", user.id);
      }
      return mapProfile({ ...data, phone: data.phone || metadataPhone });
    }

    if (error) {
      console.warn("Profile lookup failed, attempting to create.", error);
    }

    const fallbackName = user.user_metadata?.full_name || user.email || "New User";
    const fallbackRole = (user.user_metadata?.role as UserProfile["role"]) || "customer";
    const fallbackPhone = user.user_metadata?.phone || "";

    const { error: insertError } = await supabase.from("profiles").insert({
      id: user.id,
      email: user.email,
      full_name: fallbackName,
      phone: fallbackPhone,
      role: fallbackRole,
      status: "Active",
    });

    if (insertError) {
      console.error("Profile creation failed", insertError);
      setAuthError("Profile setup failed. Please contact support.");
      return null;
    }

    const { data: createdProfile, error: reloadError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (reloadError || !createdProfile) {
      console.error("Profile reload failed", reloadError);
      setAuthError("Profile setup failed. Please contact support.");
      return null;
    }

    return mapProfile(createdProfile);
  };

  const applySessionUser = useCallback(
    async (sessionUser: { id: string; email?: string | null; user_metadata?: { full_name?: string; role?: string } }) => {
      const profile = await loadProfile(sessionUser);
      if (!profile) return;
      setCurrentUser(profile);
      resolvePostLoginScreen(profile);
      await loadBookingsFor(profile);
      if (profile.role === "admin") {
        await loadServiceProviders();
        await loadDirectoryUsers();
      }
    },
    [loadBookingsFor, loadDirectoryUsers, loadProfile, loadServiceProviders, resolvePostLoginScreen]
  );

  const recoverAuthState = useCallback(async (source: string) => {
    if (isAuthRecoveringRef.current) return;
    isAuthRecoveringRef.current = true;
    try {
      debugLog("recover", source);
      const { data } = await supabase.auth.getSession();
      let sessionUser = data.session?.user || null;
      if (!sessionUser) {
        const refresh = await refreshSessionWithTimeout();
        sessionUser = refresh.data.session?.user || null;
      }
      if (!sessionUser) {
        const { data: fetchedUser } = await supabase.auth.getUser();
        sessionUser = fetchedUser.user || null;
      }
      if (!sessionUser && hasStoredSession()) {
        sessionUser = await restoreSessionFromStorage();
      }
      if (sessionUser) {
        await applySessionUser(sessionUser);
      } else if (source !== "init") {
        clearStoredSession();
        setCurrentUser(null);
        setBookings([]);
        setCurrentScreen("login");
      }
    } finally {
      isAuthRecoveringRef.current = false;
    }
  }, [applySessionUser]);

  useEffect(() => {
    let isMounted = true;
    const authTimeout = setTimeout(() => {
      if (isMounted) {
        setIsAuthReady(true);
      }
    }, 1500);

    const init = async () => {
      try {
        await recoverAuthState("init");
      } finally {
        if (isMounted) {
          setIsAuthReady(true);
          setIsAuthLoading(false);
        }
        isAuthInitializingRef.current = false;
      }
    };

    init();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      debugLog("state-change", event, Boolean(session?.user));
      setIsAuthLoading(true);
      const isRegisterFlow = currentScreenRef.current === "register" || currentScreenRef.current === "registerSuccess";
      try {
        if (session?.user && isRegisterFlow) {
          await supabase.auth.signOut();
          setCurrentUser(null);
          setBookings([]);
          setCurrentScreen("registerSuccess");
          return;
        }
        if (
          session?.user &&
          (currentScreenRef.current === "manageProfile" || currentScreenRef.current === "settings") &&
          currentUserRef.current?.id === session.user.id &&
          (event === "USER_UPDATED" || event === "TOKEN_REFRESHED" || event === "SIGNED_IN")
        ) {
          return;
        }
        if (session?.user) {
          attemptedSessionRecoveryRef.current = false;
          await applySessionUser(session.user);
        } else if (!isAuthInitializingRef.current) {
          if (!attemptedSessionRecoveryRef.current && hasStoredSession()) {
            attemptedSessionRecoveryRef.current = true;
            const refreshed = await refreshSessionWithTimeout();
            if (refreshed.data.session?.user) {
              await applySessionUser(refreshed.data.session.user);
              return;
            }
            const restored = await restoreSessionFromStorage();
            if (restored) {
              await applySessionUser(restored);
              return;
            }
            return;
          }
          if (
            currentScreenRef.current !== "login" &&
            currentScreenRef.current !== "register" &&
            currentScreenRef.current !== "registerSuccess"
          ) {
            clearStoredSession();
            setCurrentUser(null);
            setBookings([]);
            setCurrentScreen("login");
          }
        }
      } finally {
        if (isMounted) {
          setIsAuthReady(true);
          setIsAuthLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(authTimeout);
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        debugLog("visibility", "visible");
        recoverAuthState("visibility");
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [recoverAuthState]);

  // Authentication handlers
  const handleLogin = async (email: string, password: string) => {
    setAuthError("");
    setCurrentUser(null);
    setBookings([]);
    setCurrentScreen("login");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        setAuthError(error?.message || "Invalid email or password");
        return;
      }

      const profile = await loadProfile(data.user);
      if (!profile) {
        return;
      }
      setCurrentUser(profile);
      routeByRole(profile.role);
      await loadBookingsFor(profile);
      if (profile.role === "admin") {
        await loadServiceProviders();
        await loadDirectoryUsers();
      }
    } catch (error) {
      console.error("Login failed", error);
      setAuthError("Login failed. Please try again.");
    }
  };

  const handleSendResetLink = (email: string): { success: boolean; message: string } => {
    supabase.auth.resetPasswordForEmail(email).catch((error) => {
      console.error("Reset password error", error);
    });
    return {
      success: true,
      message: "Password reset link has been sent to your email. Please check your inbox.",
    };
  };

  const handleRegister = async (userData: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: "customer";
  }) => {
    setAuthError("");

    try {
      const { data, error } = await supabase.auth.signUp({
        email: userData.email,
        password: userData.password,
        options: {
          data: {
            full_name: userData.fullName,
            phone: userData.phone,
            role: userData.role,
          },
        },
      });
      if (error || !data.user) {
        setAuthError(error?.message || "Registration failed");
        return;
      }

      await supabase.auth.signOut();

      const profileRow = {
        id: data.user.id,
        email: userData.email,
        full_name: userData.fullName,
        phone: userData.phone,
        role: userData.role,
        status: "Active",
      };

      const { error: profileError } = await supabase.from("profiles").insert(profileRow);
      if (profileError) {
        setAuthError("Profile creation failed");
        return;
      }

      setAuthError("");
      setCurrentScreen("registerSuccess");
    } catch (error) {
      console.error("Registration failed", error);
      setAuthError("Registration failed. Please try again.");
    }
  };

  const handleLogout = async () => {
    setCurrentUser(null);
    setCurrentScreen("login");
    setBookingFormDraft({});
    setBookings([]);
    setAuthError("");
    try {
      localStorage.removeItem("lastScreen");
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.clear();
      await Promise.race([
        supabase.auth.signOut({ scope: "global" }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Sign-out timeout")), 5000)),
      ]);
      window.location.replace("/login");
    } catch (error) {
      console.error("Logout failed", error);
      localStorage.removeItem("lastScreen");
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.clear();
      window.location.replace("/login");
    }
  };

  // Booking flow handlers
  const handleStartBooking = () => {
    setBookingFormDraft({});
    setCurrentScreen("carDetails");
  };

  const handleCarDetailsSubmit = (carDetails: {
    carBrand: string;
    carModel: string;
    carType: string;
    plateNumber: string;
    carColor: string;
  }, redirectMode?: "summary") => {
    setBookingFormDraft((prev) => ({ ...prev, carDetails }));
    if (redirectMode === "summary") {
      setCurrentScreen("bookingSummary");
      setEditRedirectMode(null);
      return;
    }
    setCurrentScreen("carImageUpload");
  };

  const handleAIAnalysisComplete = (analysis: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
    imageUrl: string;
  }) => {
    setBookingFormDraft((prev) => ({ ...prev, aiAnalysis: analysis }));
    setCurrentScreen("serviceSelection");
  };

  const handleSkipAIAnalysis = () => {
    setBookingFormDraft((prev) => ({ ...prev, aiAnalysis: null }));
    setCurrentScreen("serviceSelection");
  };

  const handleServiceSelect = (service: Service, redirectMode?: "summary") => {
    setBookingFormDraft((prev) => ({ ...prev, service }));
    if (redirectMode === "summary") {
      setCurrentScreen("bookingSummary");
      setEditRedirectMode(null);
      return;
    }
    setCurrentScreen("locationDate");
  };

  const handleLocationDateSubmit = (location: {
    address: string;
    date: string;
    timeSlot: string;
    travelFee: number;
    selectedArea: string;
  }, redirectMode?: "summary") => {
    setBookingFormDraft((prev) => ({ ...prev, location }));
    if (redirectMode === "summary") {
      setCurrentScreen("bookingSummary");
      setEditRedirectMode(null);
      return;
    }
    setCurrentScreen("bookingSummary");
  };

  const handleSummarySave = async (updated: BookingData) => {
    setBookingFormDraft(updated);
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from("booking_drafts").upsert({
        user_id: userData.user.id,
        car_brand: updated.carDetails.carBrand,
        car_model: updated.carDetails.carModel,
        car_type: updated.carDetails.carType,
        plate_number: updated.carDetails.plateNumber,
        car_color: updated.carDetails.carColor,
        service_id: updated.service.id,
        service_name: updated.service.name,
        service_price: updated.service.price,
        service_address: updated.location.address,
        scheduled_date: updated.location.date,
        time_slot: updated.location.timeSlot,
        travel_fee: updated.location.travelFee,
        updated_at: new Date().toISOString(),
      });
    }
  };

  const handleEditBooking = (section: string, redirectMode?: "summary") => {
    setEditRedirectMode(redirectMode || null);
    if (section === "car") {
      setCurrentScreen("carDetails");
    } else if (section === "service") {
      setCurrentScreen("serviceSelection");
    } else if (section === "location") {
      setCurrentScreen("locationDate");
    }
  };

  const handleConfirmBooking = () => {
    setCurrentScreen("payment");
  };

  const handlePaymentComplete = async (paymentMethod: string) => {
    if (!currentUser || !bookingFormDraft.carDetails || !bookingFormDraft.service || !bookingFormDraft.location) {
      return;
    }

    const travelFee = bookingFormDraft.location.travelFee ?? 0;
    const totalAmount = bookingFormDraft.service.price + travelFee;
    const bookingId = `CW${Date.now().toString().slice(-8)}`;
    const insertPayload = {
      booking_id: bookingId,
      user_id: currentUser.id,
      customer_name: currentUser.fullName,
      service_name: bookingFormDraft.service.name,
      scheduled_date: bookingFormDraft.location.date,
      time_slot: bookingFormDraft.location.timeSlot,
      address: bookingFormDraft.location.address,
      car_details: `${bookingFormDraft.carDetails.carBrand} ${bookingFormDraft.carDetails.carModel} ${bookingFormDraft.carDetails.carType}${bookingFormDraft.carDetails.carColor ? ` - ${bookingFormDraft.carDetails.carColor}` : ""} (${bookingFormDraft.carDetails.plateNumber})`,
      amount: totalAmount,
      status: "Confirmed",
      payment_method: paymentMethod,
      payment_status: paymentMethod === "cash" ? "Pending" : "Paid",
      ai_dirt_level: bookingFormDraft.aiAnalysis?.dirtLevel || null,
      ai_image_url: bookingFormDraft.aiAnalysis?.imageUrl || null,
    };

    const { data, error } = await supabase.from("bookings").insert(insertPayload).select().single();
    if (error || !data) {
      console.error("Failed to create booking", error);
      return;
    }

    const newBooking = mapBooking(data as BookingRow);
    setBookings((prev) => [newBooking, ...prev]);
    setLastBookingId(bookingId);
    setCurrentScreen("confirmation");

    notifyAdmins({
      title: "New booking received",
      message: `${currentUser.fullName} booked ${bookingFormDraft.service.name} on ${bookingFormDraft.location.date} at ${bookingFormDraft.location.timeSlot}.`,
      type: "booking",
      bookingId,
    });
  };

  const handleCancelBooking = async (id: string) => {
    const booking = bookings.find((b) => b.id === id);
    const needsRefund = booking?.paymentStatus === "Paid";
    const updatePayload: Record<string, string> = { status: "Cancelled" };
    if (needsRefund) updatePayload.payment_status = "Refund Required";

    const { error } = await supabase.from("bookings").update(updatePayload).eq("id", id);
    if (error) {
      console.error("Failed to cancel booking", error);
      return;
    }
    setBookings((prev) =>
      prev.map((b) =>
        b.id === id
          ? { ...b, status: "Cancelled" as const, ...(needsRefund ? { paymentStatus: "Refund Required" } : {}) }
          : b
      )
    );

    if (booking) {
      notifyAdmins({
        title: needsRefund ? "Booking cancelled — refund required" : "Booking cancelled by customer",
        message: needsRefund
          ? `${booking.customerName} cancelled their ${booking.service} booking on ${booking.date}. They paid RM ${booking.amount} — please process a refund.`
          : `${booking.customerName} cancelled their ${booking.service} booking on ${booking.date} at ${booking.timeSlot}.`,
        type: "cancellation",
        bookingId: booking.bookingId,
      });
      if (booking.assignedProviderId) {
        notifyUser({
          userId: booking.assignedProviderId,
          title: "Job cancelled",
          message: `${booking.customerName}'s ${booking.service} booking on ${booking.date} has been cancelled.`,
          type: "cancellation",
          bookingId: booking.bookingId,
        });
      }
    }
  };

  const handleRescheduleBooking = async (id: string, date: string, timeSlot: string) => {
    const { error } = await supabase
      .from("bookings")
      .update({ scheduled_date: date, time_slot: timeSlot })
      .eq("id", id);
    if (error) {
      console.error("Failed to reschedule booking", error);
      return;
    }
    setBookings((prev) =>
      prev.map((booking) =>
        booking.id === id ? { ...booking, date, timeSlot } : booking
      )
    );
  };

  const handleUpdatePaymentStatus = (id: string, paymentStatus: string) => {
    setBookings((prev) =>
      prev.map((b) => b.id === id ? { ...b, paymentStatus } : b)
    );
  };

  const handleUpdateBookingStatus = async (id: string, newStatus: Booking["status"]) => {
    const booking = bookings.find((b) => b.id === id);
    const { error } = await supabase.from("bookings").update({ status: newStatus }).eq("id", id);
    if (error) {
      console.error("Failed to update status", error);
      return;
    }
    setBookings((prev) =>
      prev.map((b) => b.id === id ? { ...b, status: newStatus } : b)
    );

    if (selectedJobForDetails && selectedJobForDetails.id === id) {
      setSelectedJobForDetails((prev) => prev ? { ...prev, status: newStatus } : prev);
    }

    if (booking) {
      const customerMessages: Partial<Record<Booking["status"], { title: string; message: string }>> = {
        Confirmed: { title: "Booking confirmed!", message: `Your ${booking.service} booking on ${booking.date} has been confirmed.` },
        Assigned: { title: "Provider assigned!", message: `A service provider has been assigned to your ${booking.service} on ${booking.date}.` },
        "En Route": { title: "Provider on the way!", message: `Your provider is heading to your location for the ${booking.service} service.` },
        "In Progress": { title: "Detailing in progress!", message: `Your ${booking.service} is now being carried out. Sit tight!` },
        "Completion Pending": { title: "Service done!", message: `Your ${booking.service} has been completed and is awaiting final confirmation. We'll notify you shortly.` },
        Completed: { title: "Service confirmed complete!", message: `Your ${booking.service} has been confirmed as completed. Thank you! Please leave a review.` },
        Cancelled: { title: "Booking cancelled", message: `Your ${booking.service} booking on ${booking.date} has been cancelled.` },
        "Issue/Delayed": { title: "Service update", message: `There's an issue or delay with your ${booking.service} booking. Our team is looking into it.` },
      };
      const customerMsg = customerMessages[newStatus];
      if (customerMsg) {
        notifyUser({ userId: booking.userId, ...customerMsg, type: "status", bookingId: booking.bookingId });
      }

      const adminMessages: Partial<Record<Booking["status"], { title: string; message: string }>> = {
        "Completion Pending": { title: "Job completed — awaiting confirmation", message: `${booking.assignedTo || "A provider"} has completed the ${booking.service} job for ${booking.customerName} on ${booking.date}. Please review and confirm.` },
        "Issue/Delayed": { title: "Issue reported on a job", message: `${booking.assignedTo || "A provider"} reported an issue on the ${booking.service} job for ${booking.customerName} on ${booking.date}.` },
      };
      const adminMsg = adminMessages[newStatus];
      if (adminMsg) {
        notifyAdmins({ ...adminMsg, type: "status", bookingId: booking.bookingId });
      }
    }
  };

  const handleAssignProvider = async (bookingId: string, providerEmail: string) => {
    const normalizedEmail = providerEmail.trim().toLowerCase();

    if (!normalizedEmail) {
      const { error } = await supabase
        .from("bookings")
        .update({ assigned_to: null, assigned_provider_id: null, status: "Pending" })
        .eq("id", bookingId);
      if (error) { console.error("Failed to unassign provider", error); return; }
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId
            ? { ...booking, assignedTo: undefined, assignedProviderId: undefined, status: "Pending" }
            : booking
        )
      );
      return;
    }

    const { data: providerProfile, error: providerError } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .single();
    if (providerError || !providerProfile) {
      console.error("Failed to find provider profile", providerError);
      return;
    }
    const { error } = await supabase
      .from("bookings")
      .update({
        assigned_to: normalizedEmail,
        assigned_provider_id: providerProfile.id,
        status: "Assigned",
      })
      .eq("id", bookingId);
    if (error) {
      console.error("Failed to assign provider", error);
      return;
    }

    const booking = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? { ...b, assignedTo: normalizedEmail, assignedProviderId: providerProfile.id, status: "Assigned" }
          : b
      )
    );

    if (booking) {
      notifyUser({
        userId: booking.userId,
        title: "Provider assigned!",
        message: `A provider has been assigned to your ${booking.service} booking on ${booking.date} at ${booking.timeSlot}.`,
        type: "assignment",
        bookingId: booking.bookingId,
      });
      notifyUser({
        userId: providerProfile.id,
        title: "New job assigned!",
        message: `You've been assigned to ${booking.service} for ${booking.customerName} on ${booking.date} at ${booking.timeSlot}.`,
        type: "assignment",
        bookingId: booking.bookingId,
      });
    }
  };

  const handleGoHome = () => {
    setBookingFormDraft({});
    if (currentUser?.role === "admin") {
      setCurrentScreen("adminDashboard");
    } else if (currentUser?.role === "serviceProvider") {
      setCurrentScreen("providerDashboard");
    } else {
      setCurrentScreen("customerDashboard");
    }
  };

  const handleViewHistory = () => {
    setCurrentScreen("history");
  };

  const handleManageProfile = () => {
    setCurrentScreen("settings");
  };

  const handleSaveProfile = async (
    updatedData: Partial<{ fullName: string; phone: string; address?: string }>,
    currentPassword?: string,
    newPassword?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: "User not found" };
    }

    if (newPassword) {
      if (!currentPassword) {
        return { success: false, message: "Current password is required." };
      }
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: currentPassword,
      });
      if (reauthError) {
        return { success: false, message: "Current password is incorrect." };
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password: newPassword });
      if (passwordError) {
        console.error("Password update failed", passwordError);
        return { success: false, message: passwordError.message };
      }
    }

    const updatedUser: UserProfile = {
      ...currentUser,
      fullName: updatedData.fullName || currentUser.fullName,
      phone: updatedData.phone || currentUser.phone,
      address: updatedData.address ?? currentUser.address,
    };

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        full_name: updatedUser.fullName,
        phone: updatedUser.phone,
        address: updatedData.address,
      })
      .eq("id", currentUser.id);

    if (profileError) {
      console.error("Profile update failed", profileError);
      return { success: false, message: profileError.message || "Profile update failed." };
    }

    setCurrentUser(updatedUser);
    return { success: true, message: "Profile updated successfully." };
  };

  // Service Provider job handlers
  const handleViewJobDetails = (booking: Booking) => {
    setSelectedJobForDetails(booking);
    setCurrentScreen("jobDetails");
  };

  const handleUploadProof = (bookingId: string, imageUrl: string) => {
    supabase
      .from("bookings")
      .update({ proof_of_completion_url: imageUrl })
      .eq("id", bookingId)
      .then(({ error }) => {
        if (error) {
          console.error("Failed to upload proof", error);
          return;
        }
        setBookings((prev) =>
          prev.map((booking) =>
            booking.id === bookingId
              ? { ...booking, proofOfCompletion: imageUrl }
              : booking
          )
        );

        if (selectedJobForDetails && selectedJobForDetails.id === bookingId) {
          setSelectedJobForDetails((prev) =>
            prev ? { ...prev, proofOfCompletion: imageUrl } : prev
          );
        }
      });
  };

  const handleReportIssue = (bookingId: string, reason: string, remarks: string) => {
    const issueReport = {
      reason,
      remarks,
      reportedAt: new Date().toISOString(),
    };

    supabase
      .from("bookings")
      .update({
        status: "Issue/Delayed",
        issue_reason: issueReport.reason,
        issue_remarks: issueReport.remarks,
        issue_reported_at: issueReport.reportedAt,
      })
      .eq("id", bookingId)
      .then(({ error }) => {
        if (error) {
          console.error("Failed to report issue", error);
          return;
        }
        setBookings((prev) =>
          prev.map((booking) =>
            booking.id === bookingId
              ? {
                  ...booking,
                  status: "Issue/Delayed" as const,
                  issueReport,
                }
              : booking
          )
        );

        if (selectedJobForDetails && selectedJobForDetails.id === bookingId) {
          setSelectedJobForDetails((prev) =>
            prev
              ? {
                  ...prev,
                  status: "Issue/Delayed" as const,
                  issueReport,
                }
              : prev
          );
        }
      });
  };

  // Get user-specific bookings
  const userBookings = currentUser
    ? bookings.filter((b) => b.userId === currentUser.id)
    : [];

  // Get service provider assigned bookings
  const providerBookings = currentUser
    ? bookings.filter(
        (b) =>
          b.assignedProviderId === currentUser.id ||
          b.assignedTo?.toLowerCase() === currentUser.email.toLowerCase()
      )
    : [];

  // Render current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "login":
        return (
          <LoginScreen
            onLogin={handleLogin}
            onSwitchToRegister={() => {
              setAuthError("");
              setCurrentScreen("register");
            }}
            onForgotPassword={() => {
              setAuthError("");
              setCurrentScreen("forgotPassword");
            }}
            error={authError}
          />
        );

      case "register":
        return (
          <RegisterScreen
            onRegister={handleRegister}
            onSwitchToLogin={() => {
              setAuthError("");
              setCurrentScreen("login");
            }}
            error={authError}
          />
        );

      case "registerSuccess":
        return (
          <RegisterSuccessScreen
            onBackToLogin={() => {
              setAuthError("");
              setCurrentScreen("login");
            }}
          />
        );

      case "forgotPassword":
        return (
          <ForgotPasswordScreen
            onSendResetLink={handleSendResetLink}
            onBackToLogin={() => {
              setAuthError("");
              setCurrentScreen("login");
            }}
          />
        );

      case "manageProfile":
        return currentUser ? (
          <ManageProfileScreen
            userData={{
              fullName: currentUser.fullName,
              email: currentUser.email,
              phone: currentUser.phone,
              address: currentUser.address || "",
              role: currentUser.role,
              serviceArea: currentUser.role === "serviceProvider" ? "Selangor / Kuala Lumpur" : undefined,
              availabilityStatus: currentUser.role === "serviceProvider" ? "Available" : undefined,
            }}
            onSave={handleSaveProfile}
            onBack={handleGoHome}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onLogout={handleLogout}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={currentUser.role === "serviceProvider" ? () => setCurrentScreen("providerReviews") : currentUser.role === "customer" ? () => setCurrentScreen("customerReviews") : () => setCurrentScreen("adminReviews")}
            onGetHelp={() => handleGetHelp(currentUser.role)}
          />
        ) : null;

      case "customerDashboard":
        return currentUser ? (
          <CustomerDashboard
            userId={currentUser.id}
            userName={currentUser.fullName}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onGetHelp={() => handleGetHelp("customer")}
          />
        ) : null;

      case "carDetails":
        return (
          <CarDetailsForm
            onNext={handleCarDetailsSubmit}
            onBack={handleGoHome}
            userName={currentUser?.fullName}
            initialData={bookingFormDraft.carDetails}
            redirectMode={editRedirectMode ?? undefined}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
            onGetHelp={() => handleGetHelp("customer")}
          />
        );

      case "carImageUpload":
        return (
          <CarImageUploadScreen
            onAnalysisComplete={handleAIAnalysisComplete}
            onSkip={handleSkipAIAnalysis}
            onBack={() => setCurrentScreen("carDetails")}
            initialAiAnalysis={bookingFormDraft.aiAnalysis ?? null}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        );

      case "serviceSelection":
        return (
          <ServiceSelectionScreen
            onNext={handleServiceSelect}
            onBack={() => setCurrentScreen("carImageUpload")}
            aiAnalysis={bookingFormDraft.aiAnalysis}
            initialData={bookingFormDraft.service ?? null}
            redirectMode={editRedirectMode ?? undefined}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        );

      case "locationDate":
        return (
          <LocationDateScreen
            onNext={handleLocationDateSubmit}
            onBack={() => setCurrentScreen("serviceSelection")}
            initialData={bookingFormDraft.location}
            redirectMode={editRedirectMode ?? undefined}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        );

      case "bookingSummary":
        return bookingFormDraft.carDetails &&
          bookingFormDraft.service &&
          bookingFormDraft.location ? (
          <BookingSummaryScreen
            bookingData={bookingFormDraft as BookingData}
            onConfirm={handleConfirmBooking}
            onBack={() => setCurrentScreen("locationDate")}
            onSaveChanges={handleSummarySave}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        ) : null;

      case "payment":
        return bookingFormDraft.service ? (
          <PaymentScreen
            amount={bookingFormDraft.service.price + (bookingFormDraft.location?.travelFee ?? 0)}
            onPaymentComplete={handlePaymentComplete}
            onBack={() => setCurrentScreen("bookingSummary")}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        ) : null;

      case "confirmation": {
        const lastBooking = bookings.find((b) => b.bookingId === lastBookingId);
        return lastBooking ? (
          <BookingConfirmationScreen
            confirmationData={{
              bookingId: lastBooking.bookingId,
              service: lastBooking.service,
              date: lastBooking.date,
              timeSlot: lastBooking.timeSlot,
              address: lastBooking.address,
              carDetails: lastBooking.carDetails,
              amount: lastBooking.amount,
              paymentMethod: lastBooking.paymentMethod,
              paymentStatus: lastBooking.paymentStatus,
            }}
            onGoHome={handleGoHome}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
          />
        ) : null;
      }

      case "history":
        return (
          <BookingHistoryScreen
            bookings={userBookings}
            onBack={handleGoHome}
            onBookNow={handleStartBooking}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
            userName={currentUser?.fullName}
            onCancelBooking={handleCancelBooking}
            onRescheduleBooking={handleRescheduleBooking}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onGetHelp={() => handleGetHelp("customer")}
          />
        );

      case "providerDashboard":
        return currentUser ? (
          <ServiceProviderDashboard
            userId={currentUser.id}
            providerName={currentUser.fullName}
            providerEmail={currentUser.email}
            assignedBookings={providerBookings}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onUpdateStatus={handleUpdateBookingStatus}
            onViewJobDetails={handleViewJobDetails}
            onNavigateToReviews={() => setCurrentScreen("providerReviews")}
            initialNav={providerInitialNav}
            onGetHelp={() => handleGetHelp("serviceProvider")}
          />
        ) : null;

      case "providerReviews":
        return (
          <ProviderReviewsPage
            onBack={() => { setProviderInitialNav("dashboard"); setCurrentScreen("providerDashboard"); }}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToHistory={() => { setProviderInitialNav("history"); setCurrentScreen("providerDashboard"); }}
            onNavigateToLeave={() => { setProviderInitialNav("leave"); setCurrentScreen("providerDashboard"); }}
            onGetHelp={() => handleGetHelp("serviceProvider")}
          />
        );

      case "customerReviews":
        return (
          <CustomerReviewsPage
            onBack={() => setCurrentScreen("customerDashboard")}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
            userName={currentUser?.fullName}
            userEmail={currentUser?.email}
            onGetHelp={() => handleGetHelp("customer")}
          />
        );

      case "adminDashboard":
        return currentUser ? (
          <AdminDashboard
            userId={currentUser.id}
            bookings={bookings}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onUpdateStatus={handleUpdateBookingStatus}
            onAssignProvider={handleAssignProvider}
            serviceProviders={serviceProviders}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        ) : null;

      case "manageBookings":
        return currentUser ? (
          <AssignBookingInterface
            userId={currentUser.id}
            bookings={bookings}
            serviceProviders={serviceProviders}
            onAssignProvider={handleAssignProvider}
            onUpdateStatus={handleUpdateBookingStatus}
            onUpdatePaymentStatus={handleUpdatePaymentStatus}
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        ) : null;

      case "manageUsers":
        return (
          <ManageUsersInterface
            users={directoryUsers}
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        );

      case "reports":
        return (
          <ReportingInterface
            bookings={bookings}
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        );

      case "adminReviews":
        return (
          <AdminReviewsPage
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        );

      case "jobDetails":
        return selectedJobForDetails ? (
          <JobDetailsScreen
            booking={selectedJobForDetails}
            onBack={handleGoHome}
            onUpdateStatus={handleUpdateBookingStatus}
            onUploadProof={handleUploadProof}
            onReportIssue={handleReportIssue}
            onManageProfile={handleManageProfile}
            onLogout={handleLogout}
            providerName={currentUser.fullName}
            providerEmail={currentUser.email}
            onNavigateToHistory={() => { setProviderInitialNav("history"); setCurrentScreen("providerDashboard"); }}
            onNavigateToReviews={() => setCurrentScreen("providerReviews")}
            onNavigateToLeave={() => { setProviderInitialNav("leave"); setCurrentScreen("providerDashboard"); }}
            onGetHelp={() => handleGetHelp("serviceProvider")}
          />
        ) : null;

      case "leaveManagement":
        return (
          <LeaveManagementPage
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToManageBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToServicePackages={() => setCurrentScreen("servicePackages")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        );

      case "servicePackages":
        return (
          <ServicePackagesPage
            onBack={() => setCurrentScreen("adminDashboard")}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onNavigateToManageBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onGetHelp={() => handleGetHelp("admin")}
          />
        );

      case "notifications":
        return currentUser ? (
          <NotificationsPage
            userId={currentUser.id}
            userRole={currentUser.role}
            userName={currentUser.fullName}
            userEmail={currentUser.email}
            onBack={handleGoHome}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToAdminReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onNavigateToProviderHistory={() => { setProviderInitialNav("history"); setCurrentScreen("providerDashboard"); }}
            onNavigateToProviderReviews={() => setCurrentScreen("providerReviews")}
            onNavigateToProviderLeave={() => { setProviderInitialNav("leave"); setCurrentScreen("providerDashboard"); }}
            onGetHelp={() => handleGetHelp(currentUser.role)}
          />
        ) : null;

      case "help":
        return (
          <HelpPage
            userRole={helpRole}
            userName={currentUser?.fullName}
            userEmail={currentUser?.email}
            onBack={() => setCurrentScreen(
              helpRole === "admin" ? "adminDashboard"
              : helpRole === "serviceProvider" ? "providerDashboard"
              : "customerDashboard"
            )}
            onLogout={handleLogout}
            onManageProfile={handleManageProfile}
            onGetHelp={() => handleGetHelp(helpRole)}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onNavigateToProviderHistory={() => { setProviderInitialNav("history"); setCurrentScreen("providerDashboard"); }}
            onNavigateToProviderReviews={() => setCurrentScreen("providerReviews")}
            onNavigateToProviderLeave={() => { setProviderInitialNav("leave"); setCurrentScreen("providerDashboard"); }}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToAdminReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
          />
        );

      case "settings":
        return currentUser ? (
          <SettingsPage
            userRole={currentUser.role}
            userName={currentUser.fullName}
            userEmail={currentUser.email}
            onBack={handleGoHome}
            onLogout={handleLogout}
            onGetHelp={() => handleGetHelp(currentUser.role)}
            onBookNow={handleStartBooking}
            onViewHistory={handleViewHistory}
            onViewReviews={() => setCurrentScreen("customerReviews")}
            onNavigateToProviderHistory={() => { setProviderInitialNav("history"); setCurrentScreen("providerDashboard"); }}
            onNavigateToProviderReviews={() => setCurrentScreen("providerReviews")}
            onNavigateToProviderLeave={() => { setProviderInitialNav("leave"); setCurrentScreen("providerDashboard"); }}
            onNavigateToAssignBookings={() => setCurrentScreen("manageBookings")}
            onNavigateToManageUsers={() => setCurrentScreen("manageUsers")}
            onNavigateToReports={() => setCurrentScreen("reports")}
            onNavigateToAdminReviews={() => setCurrentScreen("adminReviews")}
            onNavigateToLeaveManagement={() => setCurrentScreen("leaveManagement")}
            onSave={handleSaveProfile}
          />
        ) : null;

      default:
        return null;
    }
  };

  const handleGetHelp = (role: "customer" | "admin" | "serviceProvider") => {
    setHelpRole(role);
    setCurrentScreen("help");
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const screen = (e as CustomEvent<string>).detail as Screen;
      if (screen) setCurrentScreen(screen);
    };
    window.addEventListener("das-navigate", handler);
    return () => window.removeEventListener("das-navigate", handler);
  }, []);

  if (!isAuthReady) {
    return <div className="app">Loading...</div>;
  }

  return (
    <div className="app">
      {renderScreen()}
      <Toaster position="top-center" richColors />
    </div>
  );
}
