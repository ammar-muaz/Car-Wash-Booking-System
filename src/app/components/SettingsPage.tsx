import { useEffect, useState } from "react";
import {
  User, Mail, Phone, Lock, Home, CheckCircle, AlertCircle, Eye, EyeOff,
  LayoutDashboard, Car, History, Star, CalendarOff, ClipboardList, Users,
  BarChart3, LogOut, MoreVertical, Moon, Sun, HelpCircle, Settings,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import {
  SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter,
  SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset,
} from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";
import { useLanguage } from "../../lib/LanguageContext";
import { useFontSize, FontSize } from "../../lib/FontSizeContext";

type SettingsTab = "profile" | "preferences" | "language" | "security";

interface SettingsPageProps {
  userRole: "customer" | "admin" | "serviceProvider";
  userName?: string;
  userEmail?: string;
  onBack: () => void;
  onLogout?: () => void;
  onGetHelp?: () => void;
  onNavigateToSettings?: () => void;
  onBookNow?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
  onNavigateToProviderHistory?: () => void;
  onNavigateToProviderReviews?: () => void;
  onNavigateToProviderLeave?: () => void;
  onNavigateToAssignBookings?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToAdminReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onSave?: (data: Partial<{ fullName: string; phone: string; address: string }>, currentPassword?: string, newPassword?: string) => Promise<{ success: boolean; message: string }>;
}

export function SettingsPage({
  userRole, userName = "", userEmail = "", onBack, onLogout, onGetHelp,
  onBookNow, onViewHistory, onViewReviews,
  onNavigateToProviderHistory, onNavigateToProviderReviews, onNavigateToProviderLeave,
  onNavigateToAssignBookings, onNavigateToManageUsers, onNavigateToReports,
  onNavigateToAdminReviews, onNavigateToLeaveManagement,
  onSave,
}: SettingsPageProps) {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { fontSize, setFontSize } = useFontSize();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  const [profile, setProfile] = useState<{ fullName: string; email: string; phone: string; role: string; address?: string } | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [formData, setFormData] = useState({ fullName: userName, phone: "", address: "" });
  const [passwordData, setPasswordData] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successModal, setSuccessModal] = useState<{ show: boolean; title: string; body: string }>({ show: false, title: "", body: "" });

  useEffect(() => {
    const load = async () => {
      setLoadingProfile(true);
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) { setLoadingProfile(false); return; }
      const { data } = await supabase.from("profiles").select("*").eq("id", authData.user.id).single();
      if (data) {
        const p = { fullName: data.full_name, email: data.email, phone: data.phone || "", role: data.role, address: data.address || "" };
        setProfile(p);
        setFormData({ fullName: p.fullName, phone: p.phone, address: p.address || "" });
      }
      setLoadingProfile(false);
    };
    load();
  }, []);

  const handleInput = (field: string, val: string) => {
    setFormData((p) => ({ ...p, [field]: val }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
  };

  const handlePasswordInput = (field: string, val: string) => {
    setPasswordData((p) => ({ ...p, [field]: val }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!formData.fullName.trim()) e.fullName = t("profile.fullNameRequired");
    if (!formData.phone.trim()) e.phone = t("profile.phoneRequired");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (onSave) {
      const result = await onSave(formData);
      if (result.success) {
        setSuccessModal({ show: true, title: "Profile Updated", body: "Your profile information has been saved successfully." });
      } else {
        setMessage({ type: "error", text: result.message });
      }
    } else {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) return;
      const { error } = await supabase.from("profiles").update({ full_name: formData.fullName, phone: formData.phone, address: formData.address }).eq("id", authData.user.id);
      if (error) { setMessage({ type: "error", text: t("profile.updateFailed") }); return; }
      setProfile((prev) => prev ? { ...prev, ...formData } : prev);
      setSuccessModal({ show: true, title: "Profile Updated", body: "Your profile information has been saved successfully." });
    }
  };

  const validatePassword = () => {
    const e: Record<string, string> = {};
    if (!passwordData.currentPassword) e.currentPassword = t("profile.currentPasswordRequired");
    if (!passwordData.newPassword) e.newPassword = t("profile.passwordMinLength");
    else if (passwordData.newPassword.length < 6) e.newPassword = t("profile.passwordMinLength");
    if (passwordData.newPassword !== passwordData.confirmPassword) e.confirmPassword = t("profile.passwordNoMatch");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePassword()) return;

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user?.email) {
      setMessage({ type: "error", text: "Unable to verify current user." });
      return;
    }

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: authData.user.email,
      password: passwordData.currentPassword,
    });
    if (reauthError) {
      setMessage({ type: "error", text: "Current password is incorrect." });
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: passwordData.newPassword });
    if (updateError) {
      setMessage({ type: "error", text: updateError.message });
      return;
    }

    setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setSuccessModal({ show: true, title: "Password Updated", body: "Your password has been changed successfully." });
  };

  const displayName = formData.fullName || userName || "User";
  const displayEmail = profile?.email || userEmail;
  const initials = displayName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "U";

  const renderSidebarNav = () => {
    if (userRole === "admin") return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip={t("nav.adminDashboard")}><LayoutDashboard /><span>{t("nav.adminDashboard")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToAssignBookings} tooltip={t("nav.manageBookings")}><ClipboardList /><span>{t("nav.manageBookings")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToManageUsers} tooltip={t("nav.manageUsers")}><Users /><span>{t("nav.manageUsers")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToReports} tooltip={t("nav.reportsAnalytics")}><BarChart3 /><span>{t("nav.reportsAnalytics")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToAdminReviews} tooltip={t("nav.reviews")}><Star /><span>{t("nav.reviews")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToLeaveManagement} tooltip={t("nav.leaveManagement")}><CalendarOff /><span>{t("nav.leaveManagement")}</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
    if (userRole === "serviceProvider") return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip={t("nav.jobDashboard")}><LayoutDashboard /><span>{t("nav.jobDashboard")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderHistory} tooltip={t("nav.jobHistory")}><History /><span>{t("nav.jobHistory")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderReviews} tooltip={t("nav.reviews")}><Star /><span>{t("nav.reviews")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderLeave} tooltip={t("nav.myLeave")}><CalendarOff /><span>{t("nav.myLeave")}</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
    return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip={t("nav.dashboard")}><LayoutDashboard /><span>{t("nav.dashboard")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onBookNow} tooltip={t("nav.bookNow")}><Car /><span>{t("nav.bookNow")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onViewHistory} tooltip={t("nav.bookingHistory")}><History /><span>{t("nav.bookingHistory")}</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onViewReviews} tooltip={t("nav.myReviews")}><Star /><span>{t("nav.myReviews")}</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
  };

  const fontSizeOptions: { value: FontSize; label: string }[] = [
    { value: "small", label: t("pref.fontSmall") },
    { value: "medium", label: t("pref.fontMedium") },
    { value: "large", label: t("pref.fontLarge") },
  ];

  const tabs: { key: SettingsTab; label: string }[] = [
    { key: "profile", label: t("settings.profile") },
    { key: "security", label: t("settings.security") },
    { key: "preferences", label: t("settings.preferences") },
    { key: "language", label: t("settings.language") },
  ];

  const rowClass = "flex items-start justify-between gap-8 py-4 border-b border-gray-100";
  const labelClass = "text-sm text-gray-600 pt-0.5 shrink-0 w-40";

  return (
    <SidebarProvider style={{ "--sidebar-width": "16rem" } as React.CSSProperties}>
      <Sidebar variant="floating" collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" className="pointer-events-none select-none">
                <img src="/logo.png" alt="Das Auto Spa" className="h-8 w-8 object-contain rounded-lg" />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Das Auto Spa</span>
                  <span className="truncate text-xs text-muted-foreground capitalize">{userRole === "serviceProvider" ? "Service Provider" : userRole}</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            {renderSidebarNav()}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="flex items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                <Avatar className="h-8 w-8 rounded-full shrink-0">
                  <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{initials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-semibold">{displayName}</span>
                  <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-1 rounded-md hover:bg-gray-100 shrink-0 outline-none group-data-[collapsible=icon]:hidden"><MoreVertical className="size-4" /></button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 rounded-lg" side="top" align="end" sideOffset={4}>
                    <div className="flex items-center gap-2 px-2 py-2">
                      <Avatar className="h-8 w-8 rounded-full shrink-0">
                        <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{initials}</AvatarFallback>
                      </Avatar>
                      <div className="grid text-left text-sm leading-tight">
                        <span className="truncate font-semibold">{displayName}</span>
                        <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-gray-400 cursor-default focus:text-gray-400 focus:bg-transparent">
                      <Settings className="mr-2 h-4 w-4" />{t("dropdown.settings")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}>
                      <HelpCircle className="mr-2 h-4 w-4" />{t("dropdown.getHelp")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout} className="text-red-600 focus:text-red-600">
                      <LogOut className="mr-2 h-4 w-4" />{t("dropdown.logOut")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-4 md:px-8">
          <SidebarTrigger className="-ml-1" />
          <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors ml-1">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            {t("common.back")}
          </button>
          <div className="ml-auto"><HeaderBell /></div>
        </header>

        <div className="flex-1 overflow-y-auto bg-gray-50">
          <main className="px-10 py-8">
            <h1 className="text-2xl font-semibold text-gray-900 mb-8">{t("settings.title")}</h1>

            <div className="relative">
              {/* Vertical tab list — absolutely on the left */}
              <nav className="absolute left-0 top-0 w-44">
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors mb-0.5 ${
                      activeTab === tab.key
                        ? "bg-white text-gray-900 font-medium shadow-sm"
                        : "text-gray-500 hover:text-gray-800 hover:bg-white/70"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>

              {/* Tab content — centered across full width */}
              <div className="flex justify-center">
              <div className="w-full max-w-xl">

                {/* ── PROFILE TAB ── */}
                {activeTab === "profile" && (
                  <form onSubmit={handleSubmit}>
                    <h2 className="text-base font-semibold text-gray-900 mb-1">{t("settings.profile")}</h2>
                    <p className="text-sm text-gray-400 mb-5">{t("profile.subtitle")}</p>

                    {loadingProfile ? (
                      <div className="flex items-center justify-center py-16">
                        <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-700 rounded-full animate-spin" />
                      </div>
                    ) : (
                      <>
                        {/* Avatar */}
                        <div className={rowClass}>
                          <span className={labelClass}>Avatar</span>
                          <Avatar className="h-9 w-9 rounded-full">
                            <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{initials}</AvatarFallback>
                          </Avatar>
                        </div>

                        {/* Full name */}
                        <div className={rowClass}>
                          <label className={labelClass}>{t("profile.fullName")}</label>
                          <div className="flex-1">
                            <input
                              type="text"
                              value={formData.fullName}
                              onChange={(e) => handleInput("fullName", e.target.value)}
                              className={`w-full text-sm text-gray-900 bg-white border rounded-lg px-3 py-2 focus:outline-none focus:ring-1 transition-all ${errors.fullName ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-gray-400"}`}
                            />
                            {errors.fullName && <p className="text-xs text-red-500 mt-1">{errors.fullName}</p>}
                          </div>
                        </div>

                        {/* Email (readonly) */}
                        <div className={rowClass}>
                          <span className={labelClass}>{t("profile.email")}</span>
                          <span className="text-sm text-gray-500">{profile?.email || userEmail}</span>
                        </div>

                        {/* Phone */}
                        <div className={rowClass}>
                          <label className={labelClass}>{t("profile.phone")}</label>
                          <div className="flex-1">
                            <input
                              type="tel"
                              value={formData.phone}
                              onChange={(e) => handleInput("phone", e.target.value)}
                              className={`w-full text-sm text-gray-900 bg-white border rounded-lg px-3 py-2 focus:outline-none focus:ring-1 transition-all ${errors.phone ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-gray-400"}`}
                            />
                            {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone}</p>}
                          </div>
                        </div>

                        {/* Address (customer only) */}
                        {profile?.role === "customer" && (
                          <div className={rowClass}>
                            <label className={labelClass}>{t("profile.address")}</label>
                            <div className="flex-1">
                              <textarea
                                value={formData.address}
                                onChange={(e) => handleInput("address", e.target.value)}
                                rows={3}
                                className="w-full text-sm text-gray-900 bg-white border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-all resize-none"
                              />
                            </div>
                          </div>
                        )}

                        {/* Error message */}
                        {message.type === "error" && (
                          <div className="mt-4 p-3 rounded-lg flex items-start gap-2 text-sm bg-red-50 text-red-700">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            {message.text}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-3 mt-6">
                          <button
                            type="submit"
                            className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition-colors"
                          >
                            {t("profile.saveChanges")}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {/* ── PREFERENCES TAB ── */}
                {activeTab === "preferences" && (
                  <div>
                    <h2 className="text-base font-semibold text-gray-900 mb-1">{t("settings.preferences")}</h2>
                    <p className="text-sm text-gray-400 mb-5">{t("pref.appearanceDesc")}</p>

                    {/* Appearance */}
                    <div className={rowClass}>
                      <span className={labelClass}>{t("pref.appearance")}</span>
                      <div className="flex items-center bg-white border border-gray-200 rounded-lg p-1 gap-0.5">
                        <button
                          onClick={() => theme === "dark" && toggleTheme()}
                          title="Light mode"
                          className={`p-2 rounded-md transition-all ${theme === "light" ? "bg-gray-900 text-white shadow-sm" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                        >
                          <Sun className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => theme === "light" && toggleTheme()}
                          title="Dark mode"
                          className={`p-2 rounded-md transition-all ${theme === "dark" ? "bg-gray-900 text-white shadow-sm" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                        >
                          <Moon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Font size */}
                    <div className={rowClass}>
                      <span className={labelClass}>{t("pref.fontSize")}</span>
                      <div className="flex items-center bg-white border border-gray-200 rounded-lg p-1 gap-0.5">
                        {fontSizeOptions.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => setFontSize(opt.value)}
                            className={`px-3 py-1.5 text-xs rounded-md transition-all ${fontSize === opt.value ? "bg-gray-900 text-white shadow-sm" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── SECURITY TAB ── */}
                {activeTab === "security" && (
                  <form onSubmit={handlePasswordSubmit}>
                    <h2 className="text-base font-semibold text-gray-900 mb-1">{t("settings.security")}</h2>
                    <p className="text-sm text-gray-400 mb-5">{t("security.subtitle")}</p>

                    <div className="space-y-4">
                      {(["currentPassword", "newPassword", "confirmPassword"] as const).map((field, i) => {
                        const labels = [t("profile.currentPassword"), t("profile.newPassword"), t("profile.confirmNewPassword")];
                        const shows = [showCurrentPw, showNewPw, showConfirmPw];
                        const setShows = [setShowCurrentPw, setShowNewPw, setShowConfirmPw];
                        return (
                          <div key={field} className={rowClass}>
                            <label className={`${labelClass} font-normal`}>{labels[i]}</label>
                            <div className="flex-1">
                              <div className="relative">
                                <input
                                  type={shows[i] ? "text" : "password"}
                                  value={passwordData[field]}
                                  onChange={(e) => handlePasswordInput(field, e.target.value)}
                                  className={`w-full text-sm bg-white border rounded-lg px-3 pr-10 py-2 focus:outline-none focus:ring-1 transition-all ${errors[field] ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-gray-400"}`}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShows[i]((v) => !v)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                  {shows[i] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                              {errors[field] && <p className="text-xs text-red-500 mt-1">{errors[field]}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {message.type === "error" && (
                      <div className="mt-4 p-3 rounded-lg flex items-start gap-2 text-sm bg-red-50 text-red-700">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        {message.text}
                      </div>
                    )}

                    <div className="flex gap-3 mt-6">
                      <button
                        type="submit"
                        className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition-colors"
                      >
                        {t("profile.saveChanges")}
                      </button>
                    </div>
                  </form>
                )}

                {/* ── LANGUAGE TAB ── */}
                {activeTab === "language" && (
                  <div>
                    <h2 className="text-base font-semibold text-gray-900 mb-1">{t("lang.title")}</h2>
                    <p className="text-sm text-gray-400 mb-5">{t("lang.desc")}</p>

                    <div className="grid grid-cols-2 gap-3">
                      {([
                        { value: "en" as const, label: t("lang.english"), code: "US", sub: "English (US)" },
                        { value: "bm" as const, label: t("lang.malay"), code: "MY", sub: "Bahasa Malaysia" },
                      ]).map((lang) => (
                        <button
                          key={lang.value}
                          onClick={() => setLanguage(lang.value)}
                          className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all bg-white ${
                            language === lang.value
                              ? "border-gray-900"
                              : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600 shrink-0">
                            {lang.code}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">{lang.label}</p>
                            <p className="text-xs text-gray-400">{lang.sub}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              </div>
              </div>
            </div>
          </main>
        </div>
      </SidebarInset>

      {successModal.show && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full mx-4 shadow-xl text-center">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{successModal.title}</h3>
            <p className="text-sm text-gray-500 mb-6">{successModal.body}</p>
            <button
              onClick={() => setSuccessModal({ show: false, title: "", body: "" })}
              className="w-full px-5 py-2.5 bg-gray-900 text-white rounded-lg font-medium text-sm hover:bg-gray-700 transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </SidebarProvider>
  );
}
