import { useEffect, useState } from "react";
import { User, Mail, Phone, Lock, Home, CheckCircle, AlertCircle, History, Car, Settings, LayoutDashboard, Eye, EyeOff, Star, LogOut, MoreVertical, ClipboardList, Users, TrendingUp, Moon, Sun, HelpCircle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface ProfileData {
  fullName: string;
  email: string;
  phone: string;
  role: "customer" | "admin" | "serviceProvider";
  address?: string;
  serviceArea?: string;
  availabilityStatus?: "Available" | "Unavailable";
}

interface ManageProfileScreenProps {
  userData?: ProfileData;
  onSave?: (updatedData: Partial<ProfileData>, currentPassword?: string, newPassword?: string) => Promise<{ success: boolean; message: string }> | { success: boolean; message: string };
  onBack?: () => void;
  onBookNow?: () => void;
  onViewHistory?: () => void;
  onLogout?: () => void;
  onNavigateToAssignBookings?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToReviews?: () => void;
  onGetHelp?: () => void;
}

export function ManageProfileScreen({
  userData,
  onSave,
  onBack,
  onBookNow,
  onViewHistory,
  onLogout,
  onNavigateToAssignBookings,
  onNavigateToManageUsers,
  onNavigateToReports,
  onNavigateToReviews,
  onGetHelp,
}: ManageProfileScreenProps) {
  const { theme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState<ProfileData | null>(userData || null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [formData, setFormData] = useState({
    fullName: userData?.fullName || "",
    phone: userData?.phone || "",
    address: userData?.address || "",
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error" | null;
    text: string;
  }>({ type: null, text: "" });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (userData) {
      setProfile(userData);
      setFormData({
        fullName: userData.fullName,
        phone: userData.phone,
        address: userData.address || "",
      });
      return;
    }

    const loadProfile = async () => {
      setLoadingProfile(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoadingProfile(false);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userData.user.id)
        .single();
      if (!error && data) {
        const loadedProfile: ProfileData = {
          fullName: data.full_name,
          email: data.email,
          phone: data.phone || "",
          role: data.role,
          address: data.address || "",
        };
        setProfile(loadedProfile);
        setFormData({
          fullName: loadedProfile.fullName,
          phone: loadedProfile.phone,
          address: loadedProfile.address || "",
        });
      }
      setLoadingProfile(false);
    };

    loadProfile();
  }, [userData]);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handlePasswordChange = (field: string, value: string) => {
    setPasswordData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!formData.phone.trim()) newErrors.phone = "Phone number is required";
    if (showPasswordSection) {
      if (!passwordData.currentPassword) newErrors.currentPassword = "Current password is required";
      if (passwordData.newPassword) {
        if (passwordData.newPassword.length < 6) newErrors.newPassword = "Password must be at least 6 characters";
        if (passwordData.newPassword !== passwordData.confirmPassword) newErrors.confirmPassword = "Passwords do not match";
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    let saveSucceeded = false;
    if (onSave) {
      const result = await Promise.resolve(onSave(
        formData,
        showPasswordSection ? passwordData.currentPassword : undefined,
        showPasswordSection ? passwordData.newPassword : undefined
      ));
      setMessage({ type: result.success ? "success" : "error", text: result.message });
      saveSucceeded = result.success;
    } else {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) return;
      const { error } = await supabase.from("profiles").update({
          full_name: formData.fullName,
          phone: formData.phone,
          address: formData.address,
        }).eq("id", authData.user.id);

      if (error) {
        setMessage({ type: "error", text: "Failed to update profile." });
        return;
      }
      if (showPasswordSection && passwordData.newPassword) {
        const { error: passwordError } = await supabase.auth.updateUser({ password: passwordData.newPassword });
        if (passwordError) {
          setMessage({ type: "error", text: passwordError.message });
          return;
        }
      }
      setMessage({ type: "success", text: "Profile updated successfully." });
      saveSucceeded = true;
      setProfile((prev) => prev ? { ...prev, ...formData } : prev);
    }

    if (saveSucceeded) {
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPasswordSection(false);
      setTimeout(() => setMessage({ type: null, text: "" }), 3000);
    }
  };

  const initials = formData.fullName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";
  const isAdmin = profile?.role === "admin";
  const isCustomer = profile?.role === "customer";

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
                  <span className="truncate text-xs text-muted-foreground">
                    {isAdmin ? "Admin Portal" : isCustomer ? "Customer Portal" : "Provider Portal"}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onBack} tooltip={isAdmin ? "Admin Dashboard" : isCustomer ? "Dashboard" : "Job Dashboard"}>
                <LayoutDashboard />
                <span>{isAdmin ? "Admin Dashboard" : isCustomer ? "Dashboard" : "Job Dashboard"}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {isAdmin ? (
              <>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToAssignBookings} tooltip="Manage Bookings">
                    <ClipboardList />
                    <span>Manage Bookings</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToManageUsers} tooltip="Manage Users">
                    <Users />
                    <span>Manage Users</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToReports} tooltip="Reports & Analytics">
                    <TrendingUp />
                    <span>Reports & Analytics</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToReviews} tooltip="Reviews">
                    <Star />
                    <span>Reviews</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </>
            ) : isCustomer ? (
              <>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onBookNow} tooltip="Book a Car Wash">
                    <Car />
                    <span>Book a Car Wash</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onViewHistory} tooltip="Booking History">
                    <History />
                    <span>Booking History</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToReviews} tooltip="My Reviews">
                    <Star />
                    <span>My Reviews</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </>
            ) : (
              <>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={onNavigateToReviews} tooltip="My Reviews">
                    <Star />
                    <span>My Reviews</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </>
            )}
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
                  <span className="truncate font-semibold">{formData.fullName || "User"}</span>
                  <span className="truncate text-xs text-muted-foreground">{profile?.email || ""}</span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-1 rounded-md hover:bg-gray-100 shrink-0 outline-none group-data-[collapsible=icon]:hidden">
                      <MoreVertical className="size-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 rounded-lg" side="top" align="end" sideOffset={4}>
                    <div className="flex items-center gap-2 px-2 py-2">
                      <Avatar className="h-8 w-8 rounded-full shrink-0">
                        <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{initials}</AvatarFallback>
                      </Avatar>
                      <div className="grid text-left text-sm leading-tight">
                        <span className="truncate font-semibold">{formData.fullName || "User"}</span>
                        <span className="truncate text-xs text-muted-foreground">{profile?.email || ""}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-gray-900 focus:text-gray-900">
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout} className="text-red-600 focus:text-red-600">
                      <LogOut className="mr-2 h-4 w-4" />
                      Log out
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
          <div className="ml-auto"><HeaderBell /></div>
        </header>

        {/* PROFILE FORM CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-3xl mx-auto">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">Manage Profile</h1>
                  <p className="text-gray-500">Update your personal information and security</p>
                </div>
                {profile && (
                  <span className="px-3 py-1 rounded-full text-xs border border-gray-300 bg-gray-100 text-gray-900 capitalize">
                    {profile.role}
                  </span>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="flex items-center gap-2 mb-2 text-sm font-semibold text-gray-700"><User className="w-4 h-4" /> Full Name *</label>
                  <input type="text" value={formData.fullName} onChange={(e) => handleInputChange("fullName", e.target.value)} className={`w-full px-4 py-3 bg-gray-50 border rounded-xl focus:ring-2 transition-all ${errors.fullName ? "border-red-300 focus:ring-red-500" : "border-gray-200 focus:ring-gray-500 focus:bg-white"}`} />
                  {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName}</p>}
                </div>

                <div>
                  <label className="flex items-center gap-2 mb-2 text-sm font-semibold text-gray-700"><Mail className="w-4 h-4" /> Email Address</label>
                  <input type="email" value={profile?.email || ""} disabled className="w-full px-4 py-3 bg-gray-100 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed" />
                </div>

                <div>
                  <label className="flex items-center gap-2 mb-2 text-sm font-semibold text-gray-700"><Phone className="w-4 h-4" /> Phone Number *</label>
                  <input type="tel" value={formData.phone} onChange={(e) => handleInputChange("phone", e.target.value)} className={`w-full px-4 py-3 bg-gray-50 border rounded-xl focus:ring-2 transition-all ${errors.phone ? "border-red-300 focus:ring-red-500" : "border-gray-200 focus:ring-gray-500 focus:bg-white"}`} />
                  {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
                </div>

                {profile?.role === "customer" && (
                  <div>
                    <label className="flex items-center gap-2 mb-2 text-sm font-semibold text-gray-700"><Home className="w-4 h-4" /> Address</label>
                    <textarea value={formData.address} onChange={(e) => handleInputChange("address", e.target.value)} rows={3} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all resize-none" />
                  </div>
                )}

                <div className="pt-6 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-700"><Lock className="w-4 h-4" /> Password Security</div>
                    {!showPasswordSection && (
                      <button type="button" onClick={() => setShowPasswordSection(true)} className="text-sm text-gray-900 font-medium hover:underline">Change Password</button>
                    )}
                  </div>

                  {showPasswordSection && (
                    <div className="space-y-4 bg-gray-50/50 p-6 rounded-2xl border border-gray-100">
                      <div>
                        <label className="block text-xs font-bold text-blue-900 mb-2 uppercase">Current Password</label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? "text" : "password"}
                            value={passwordData.currentPassword}
                            onChange={(e) => handlePasswordChange("currentPassword", e.target.value)}
                            className="w-full px-4 pr-10 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                          >
                            {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-blue-900 mb-2 uppercase">New Password</label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? "text" : "password"}
                            value={passwordData.newPassword}
                            onChange={(e) => handlePasswordChange("newPassword", e.target.value)}
                            className="w-full px-4 pr-10 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-blue-900 mb-2 uppercase">Confirm New Password</label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            value={passwordData.confirmPassword}
                            onChange={(e) => handlePasswordChange("confirmPassword", e.target.value)}
                            className="w-full px-4 pr-10 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <button type="button" onClick={() => setShowPasswordSection(false)} className="text-xs text-gray-500 hover:text-gray-800">Cancel password change</button>
                    </div>
                  )}
                </div>

                {message.type && (
                  <div className={`p-4 rounded-xl border flex items-start gap-3 ${message.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}>
                    {message.type === "success" ? <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />}
                    <p className="text-sm">{message.text}</p>
                  </div>
                )}

                <div className="flex gap-4 pt-6">
                  <button type="submit" className="flex-1 bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-lg shadow-gray-100">Save Changes</button>
                  <button type="button" onClick={onBack} className="px-8 py-4 border border-gray-200 text-gray-600 rounded-2xl font-bold hover:bg-gray-50 transition-all">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
