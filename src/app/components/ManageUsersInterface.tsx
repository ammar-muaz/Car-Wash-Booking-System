import { useEffect, useState } from "react";
import {
  ChevronLeft, Search, UserPlus, Eye, UserX, Shield, Trash2, MoreVertical,
  User as UserIcon, LayoutDashboard, ClipboardList,
  Users, TrendingUp, Settings, LogOut, Star, CheckCircle2, Copy, X, AlertCircle, CalendarOff,
  Moon, Sun, HelpCircle, Package } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";
import { Card, CardHeader, CardTitle, CardDescription, CardAction, CardFooter } from "./ui/card";

interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: "customer" | "serviceProvider" | "admin";
  status: "Active" | "Inactive";
  registeredDate: string;
  totalBookings?: number;
}

interface ManageUsersInterfaceProps {
  users?: User[];
  onBack?: () => void;
  onCreateUser?: (userData: Partial<User>) => void;
  onDeactivateUser?: (email: string) => void;
  onActivateUser?: (email: string) => void;
  onLogout?: () => void;
  onManageProfile?: () => void;
  onNavigateToAssignBookings?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onNavigateToServicePackages?: () => void;
  onGetHelp?: () => void;
}

export function ManageUsersInterface({
  users,
  onBack,
  onCreateUser,
  onDeactivateUser,
  onActivateUser,
  onLogout,
  onManageProfile,
  onNavigateToAssignBookings,
  onNavigateToReports,
  onNavigateToReviews,
  onNavigateToLeaveManagement,
  onNavigateToServicePackages,
  onGetHelp,
}: ManageUsersInterfaceProps) {
  const { theme, toggleTheme } = useTheme();
  const [localUsers, setLocalUsers] = useState<User[]>(users ?? []);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [createError, setCreateError] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string>("");
  const [deleteError, setDeleteError] = useState<string>("");
  const [successInfo, setSuccessInfo] = useState<{ name: string; email: string; tempPassword: string } | null>(null);
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");

  const [newUser, setNewUser] = useState({
    fullName: "",
    email: "",
    phone: "",
    role: "serviceProvider" as "customer" | "serviceProvider",
  });

  const reloadUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("profiles").select("*");
    if (error) {
      console.error("Failed to load users", error);
      setLoading(false);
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
    const mappedUsers = (data || []).map((row: any) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      phone: row.phone || "",
      role: row.role,
      status: row.status === "Inactive" ? "Inactive" : "Active",
      registeredDate: row.created_at || new Date().toISOString(),
      totalBookings: totals[row.id] || 0,
    })) as User[];
    setLocalUsers(mappedUsers);
    setLoading(false);
  };

  useEffect(() => {
    if (users) {
      setLocalUsers(users);
      return;
    }
    reloadUsers();
  }, [users]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: ud }) => {
      if (!ud.user) return;
      supabase.from("profiles").select("full_name, email").eq("id", ud.user.id).single().then(({ data }) => {
        if (data) {
          setAdminName(data.full_name || "Admin");
          setAdminEmail(data.email || ud.user!.email || "");
        }
      });
    });
  }, []);

  const activeUsers = localUsers;

  const filteredUsers = activeUsers.filter((user) => {
    const matchesSearch =
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = filterRole === "all" || user.role === filterRole;
    const matchesStatus = filterStatus === "all" || user.status === filterStatus;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleCreateUser = async () => {
    if (onCreateUser) {
      onCreateUser({ ...newUser, status: "Active", registeredDate: new Date().toISOString() });
      setCreateError("");
      setShowCreateModal(false);
      setNewUser({ fullName: "", email: "", phone: "", role: "serviceProvider" });
      return;
    }
    setIsCreating(true);
    setCreateError("");
    try {
      const { supabaseAdmin } = await import("../../lib/supabaseAdmin");
      const tempPassword = "Welcome123";
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: newUser.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: newUser.fullName, role: "serviceProvider" },
      });
      if (error || !data.user) {
        setCreateError(error?.message || "Failed to create service provider.");
        return;
      }
      await supabaseAdmin.from("profiles").update({
        full_name: newUser.fullName,
        phone: newUser.phone || null,
        role: "serviceProvider",
        status: "Active",
      }).eq("id", data.user.id);
      await supabase.auth.resetPasswordForEmail(newUser.email);
      await reloadUsers();
      setShowCreateModal(false);
      setNewUser({ fullName: "", email: "", phone: "", role: "serviceProvider" });
      setSuccessInfo({ name: newUser.fullName, email: newUser.email, tempPassword });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeactivate = async (email: string) => {
    if (onDeactivateUser) { onDeactivateUser(email); return; }
    const { error } = await supabase.from("profiles").update({ status: "Inactive" }).eq("email", email);
    if (!error) setLocalUsers((prev) => prev.map((u) => (u.email === email ? { ...u, status: "Inactive" } : u)));
  };

  const handleActivate = async (email: string) => {
    if (onActivateUser) { onActivateUser(email); return; }
    const { error } = await supabase.from("profiles").update({ status: "Active" }).eq("email", email);
    if (!error) setLocalUsers((prev) => prev.map((u) => (u.email === email ? { ...u, status: "Active" } : u)));
  };

  const handleRequestDelete = (userId: string) => {
    setPendingDeleteId(userId);
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      setIsRemoving(true);
      setDeletingId(userId);
      const { supabaseAdmin } = await import("../../lib/supabaseAdmin");
      const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (authError) {
        setDeleteError(authError.message);
        return;
      }
      const { error } = await supabase.from("profiles").delete().eq("id", userId);
      if (error) {
        setDeleteError(error.message);
        return;
      }
      setLocalUsers((prevUsers) => prevUsers.filter((u) => u.id !== userId));
      setSelectedUser((prev) => (prev?.id === userId ? null : prev));
      setDeleteMessage("User removed successfully.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("Failed to delete user", error);
      setDeleteError(message);
    } finally {
      setDeletingId(null);
      setPendingDeleteId(null);
      setIsRemoving(false);
    }
  };

  const getRoleBadge = (role: User["role"]) => {
    switch (role) {
      case "admin": return "bg-purple-100 text-purple-700 border-purple-300";
      case "serviceProvider": return "bg-gray-100 text-gray-900 border-gray-300";
      case "customer": return "bg-green-100 text-green-700 border-green-300";
      default: return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  const adminInitials = adminName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "AD";

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <>
    {/* Provider Created Success Modal */}
    {successInfo && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative">
          <button onClick={() => setSuccessInfo(null)} className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">Provider Account Created</h2>
            <p className="text-sm text-gray-500 mt-1">Share these credentials with <span className="font-semibold text-gray-700">{successInfo.name}</span></p>
          </div>

          <div className="space-y-3 mb-6">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-gray-400 uppercase mb-1">Email</p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-800 break-all">{successInfo.email}</p>
                <button onClick={() => copyToClipboard(successInfo.email, "email")} className="shrink-0 p-1.5 rounded-lg hover:bg-gray-200 text-gray-500 transition-all">
                  {copiedField === "email" ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="bg-gray-900 rounded-2xl p-4">
              <p className="text-xs font-bold text-gray-400 uppercase mb-1">Temporary Password</p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold text-white tracking-widest">{successInfo.tempPassword}</p>
                <button onClick={() => copyToClipboard(successInfo.tempPassword, "password")} className="shrink-0 p-1.5 rounded-lg hover:bg-white/10 text-gray-400 transition-all">
                  {copiedField === "password" ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-400 text-center mb-6">The provider will be prompted to change this password on first login via the reset email sent to them.</p>

          <button onClick={() => setSuccessInfo(null)} className="w-full bg-gray-900 text-white py-3 rounded-2xl font-bold hover:bg-gray-800 transition-all">
            Done
          </button>
        </div>
      </div>
    )}

    {/* Delete Error Modal */}
    {deleteError && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 relative text-center">
          <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">Action Failed</h2>
          <p className="text-sm text-gray-500 mb-6">{deleteError}</p>
          <button onClick={() => setDeleteError("")} className="w-full bg-gray-900 text-white py-3 rounded-2xl font-bold hover:bg-gray-800 transition-all">
            OK
          </button>
        </div>
      </div>
    )}

    <SidebarProvider style={{ "--sidebar-width": "16rem" } as React.CSSProperties}>
      <Sidebar variant="floating" collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" className="pointer-events-none select-none">
                <img src="/logo.png" alt="Das Auto Spa" className="h-8 w-8 object-contain rounded-lg" />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Das Auto Spa</span>
                  <span className="truncate text-xs text-muted-foreground">Admin Portal</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onBack} tooltip="Admin Dashboard">
                <LayoutDashboard />
                <span>Admin Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToAssignBookings} tooltip="Manage Bookings">
                <ClipboardList />
                <span>Manage Bookings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Manage Users" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white">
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
              <SidebarMenuButton onClick={onNavigateToLeaveManagement} tooltip="Leave Management">
                <CalendarOff />
                <span>Leave Management</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToServicePackages} tooltip="Service Packages">
                <Package />
                <span>Service Packages</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToReviews} tooltip="Reviews">
                <Star />
                <span>Reviews</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="flex items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                <Avatar className="h-8 w-8 rounded-full shrink-0">
                  <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{adminInitials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-semibold">{adminName}</span>
                  <span className="truncate text-xs text-muted-foreground">{adminEmail}</span>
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
                        <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{adminInitials}</AvatarFallback>
                      </Avatar>
                      <div className="grid text-left text-sm leading-tight">
                        <span className="truncate font-semibold">{adminName}</span>
                        <span className="truncate text-xs text-muted-foreground">{adminEmail}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onManageProfile}>
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout ? onLogout : () => supabase.auth.signOut()} className="text-red-600 focus:text-red-600">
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

        {/* PAGE CONTENT */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Manage Users</h1>
                <p className="text-gray-500">Directory of customers, providers, and administrators</p>
              </div>
              <button onClick={() => setShowCreateModal(true)} className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-all shadow-lg shadow-gray-100">
                <UserPlus className="w-5 h-5" />
                <span>Create Service Provider</span>
              </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                <CardHeader>
                  <CardDescription>Total Users</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums">{activeUsers.length}</CardTitle>
                  <CardAction><UserIcon className="w-5 h-5 text-muted-foreground" /></CardAction>
                </CardHeader>
                <CardFooter className="text-sm text-muted-foreground">All registered accounts</CardFooter>
              </Card>
              <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                <CardHeader>
                  <CardDescription>Customers</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums">{activeUsers.filter(u => u.role === "customer").length}</CardTitle>
                  <CardAction><UserIcon className="w-5 h-5 text-muted-foreground" /></CardAction>
                </CardHeader>
                <CardFooter className="text-sm text-muted-foreground">Registered customers</CardFooter>
              </Card>
              <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                <CardHeader>
                  <CardDescription>Providers</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums">{activeUsers.filter(u => u.role === "serviceProvider").length}</CardTitle>
                  <CardAction><UserIcon className="w-5 h-5 text-muted-foreground" /></CardAction>
                </CardHeader>
                <CardFooter className="text-sm text-muted-foreground">Active service providers</CardFooter>
              </Card>
              <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                <CardHeader>
                  <CardDescription>Admins</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums">{activeUsers.filter(u => u.role === "admin").length}</CardTitle>
                  <CardAction><Shield className="w-5 h-5 text-muted-foreground" /></CardAction>
                </CardHeader>
                <CardFooter className="text-sm text-muted-foreground">System administrators</CardFooter>
              </Card>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-6">
              <div className="grid md:grid-cols-3 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search name or email..." className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none" />
                </div>
                <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)} className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none">
                  <option value="all">All Roles</option>
                  <option value="customer">Customer</option>
                  <option value="serviceProvider">Service Provider</option>
                  <option value="admin">Admin</option>
                </select>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none">
                  <option value="all">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-gray-50 text-gray-400 text-xs uppercase font-bold">
                    <tr>
                      <th className="px-6 py-4">User Info</th>
                      <th className="px-6 py-4">Role</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Registered</th>
                      <th className="px-6 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredUsers.map((user) => (
                      <tr key={user.email} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gray-50 text-gray-900 rounded-full flex items-center justify-center font-bold">{user.fullName.charAt(0)}</div>
                            <div>
                              <p className="text-sm font-bold text-gray-800">{user.fullName}</p>
                              <p className="text-xs text-gray-400">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getRoleBadge(user.role)}`}>
                            {user.role === "serviceProvider" ? "Provider" : user.role}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${user.status === "Active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{user.status}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{new Date(user.registeredDate).toLocaleDateString()}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => setSelectedUser(user)} className="p-2 text-gray-900 hover:bg-gray-50 rounded-lg"><Eye className="w-4 h-4" /></button>
                            {user.role !== "admin" && (
                              <button onClick={() => user.status === "Active" ? handleDeactivate(user.email) : handleActivate(user.email)} className={`p-2 rounded-lg ${user.status === "Active" ? "text-red-600 hover:bg-red-50" : "text-green-600 hover:bg-green-50"}`}><UserX className="w-4 h-4" /></button>
                            )}
                            <button
                              onClick={() => handleRequestDelete(user.id)}
                              disabled={deletingId === user.id}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </SidebarInset>

      {/* Modals - logic unchanged */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-xl font-bold text-gray-800 mb-6">Create Service Provider</h2>
            <div className="space-y-4">
              <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">Full Name</label><input type="text" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" /></div>
              <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">Email</label><input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" /></div>
              <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">Phone</label><input type="tel" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" /></div>
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setShowCreateModal(false)} className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-all">Cancel</button>
              <button onClick={handleCreateUser} disabled={isCreating} className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 shadow-lg shadow-gray-100 disabled:opacity-50">{isCreating ? "Creating..." : "Create"}</button>
            </div>
            {createError && <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium">{createError}</div>}
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-xl font-bold text-gray-800 mb-6">User Profile Details</h2>
            <div className="space-y-4">
              {[ { l: "Full Name", v: selectedUser.fullName }, { l: "Email", v: selectedUser.email }, { l: "Phone", v: selectedUser.phone }, { l: "Role", v: selectedUser.role }, { l: "Status", v: selectedUser.status }, { l: "Total Bookings", v: selectedUser.totalBookings } ].map((item, idx) => (
                <div key={idx} className="border-b border-gray-50 pb-2"><p className="text-xs text-gray-400 font-bold uppercase">{item.l}</p><p className="text-gray-800 font-medium capitalize">{item.v}</p></div>
              ))}
            </div>
            <button onClick={() => setSelectedUser(null)} className="w-full mt-8 px-4 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition-all">Close Details</button>
          </div>
        </div>
      )}

      {pendingDeleteId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Remove User</h2>
            <p className="text-sm text-gray-600">
              Are you sure you want to remove this user?
            </p>
            <div className="flex gap-3 mt-8">
              <button
                onClick={() => setPendingDeleteId(null)}
                className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteUser(pendingDeleteId)}
                disabled={deletingId === pendingDeleteId || isRemoving}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 shadow-lg shadow-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deletingId === pendingDeleteId ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteMessage && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center">
            <h2 className="text-xl font-bold text-gray-800 mb-2">Success</h2>
            <p className="text-sm text-gray-600">{deleteMessage}</p>
            <button
              onClick={() => setDeleteMessage("")}
              className="mt-6 w-full px-4 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-all"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </SidebarProvider>
    </>
  );
}
