import { useEffect, useState } from "react";
import {
  Search, Filter, Calendar, MoreVertical,
  LayoutDashboard, ClipboardList, Users, TrendingUp,
  Settings, LogOut, Star, AlertCircle, CheckCircle2, Clock, Loader2, Banknote, CalendarOff, BarChart3,
  Moon, Sun, HelpCircle, Package
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface Booking {
  id: string;
  bookingId: string;
  customerName: string;
  service: string;
  date: string;
  timeSlot: string;
  address: string;
  carDetails: string;
  amount: number;
  travelFee?: number;
  status: "Pending" | "Confirmed" | "Assigned" | "En Route" | "In Progress" | "Completion Pending" | "Issue/Delayed" | "Completed" | "Cancelled";
  paymentStatus: string;
  paymentMethod?: string;
  assignedTo?: string;
  aiAnalysis?: { dirtLevel: "Clean" | "Moderate" | "Very Dirty" } | null;
}

interface BookingRow {
  id: string;
  booking_id: string;
  customer_name: string;
  service_name: string;
  scheduled_date: string;
  time_slot: string;
  address: string;
  car_details: string;
  amount: number;
  travel_fee?: number | null;
  status: Booking["status"];
  payment_status: string | null;
  payment_method: string | null;
  assigned_to: string | null;
  assigned_provider_id: string | null;
  ai_dirt_level: "Clean" | "Moderate" | "Very Dirty" | null;
}

interface AssignBookingInterfaceProps {
  userId?: string;
  bookings?: Booking[];
  serviceProviders?: Array<{ email: string; name: string; id?: string }>;
  onAssignProvider?: (bookingId: string, providerEmail: string) => void;
  onUpdateStatus?: (bookingId: string, newStatus: Booking["status"]) => void;
  onUpdatePaymentStatus?: (bookingId: string, paymentStatus: string) => void;
  onBack?: () => void;
  onLogout?: () => void;
  onManageProfile?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onNavigateToServicePackages?: () => void;
  onGetHelp?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  Completed: "bg-green-100 text-green-700 border-green-300",
  Confirmed: "bg-gray-100 text-gray-900 border-gray-300",
  Assigned: "bg-blue-100 text-blue-700 border-blue-300",
  "En Route": "bg-purple-100 text-purple-700 border-purple-300",
  "In Progress": "bg-yellow-100 text-yellow-700 border-yellow-300",
  "Completion Pending": "bg-teal-100 text-teal-700 border-teal-300",
  "Issue/Delayed": "bg-red-100 text-red-700 border-red-300",
  Pending: "bg-orange-100 text-orange-700 border-orange-300",
  Cancelled: "bg-red-100 text-red-700 border-red-300",
};

export function AssignBookingInterface({
  userId: _userId,
  bookings,
  serviceProviders,
  onAssignProvider,
  onUpdateStatus,
  onUpdatePaymentStatus,
  onBack,
  onLogout,
  onManageProfile,
  onNavigateToManageUsers,
  onNavigateToReports,
  onNavigateToReviews,
  onNavigateToLeaveManagement,
  onNavigateToServicePackages,
  onGetHelp,
}: AssignBookingInterfaceProps) {
  const { theme, toggleTheme } = useTheme();
  const [localBookings, setLocalBookings] = useState<Booking[]>([]);
  const [localProviders, setLocalProviders] = useState<Array<{ email: string; name: string; id: string }>>([]);
  const [approvedLeaves, setApprovedLeaves] = useState<Record<string, Set<string>>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterProvider, setFilterProvider] = useState<string>("all");
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");
  const [activeTab, setActiveTab] = useState<"today" | "all">("today");

  const today = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  })();
  const todayLabel = new Date().toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const mapBooking = (row: BookingRow): Booking => ({
    id: row.id,
    bookingId: row.booking_id,
    customerName: row.customer_name,
    service: row.service_name,
    date: row.scheduled_date,
    timeSlot: row.time_slot,
    address: row.address,
    carDetails: row.car_details,
    amount: Number(row.amount),
    travelFee: row.travel_fee ? Number(row.travel_fee) : undefined,
    status: row.status,
    paymentStatus: row.payment_status || "Pending",
    paymentMethod: row.payment_method || undefined,
    assignedTo: row.assigned_to || undefined,
    aiAnalysis: row.ai_dirt_level ? { dirtLevel: row.ai_dirt_level } : null,
  });

  useEffect(() => {
    if (bookings && serviceProviders) return;
    const load = async () => {
      if (!bookings) {
        const { data, error } = await supabase.from("bookings").select("*").order("created_at", { ascending: false });
        if (!error && data) setLocalBookings(data.map((row: BookingRow) => mapBooking(row)));
      }
      if (!serviceProviders) {
        const { data, error } = await supabase.from("profiles").select("id, email, full_name").eq("role", "serviceProvider");
        if (!error && data) {
          setLocalProviders(data.map((row: { id: string; email: string; full_name: string }) => ({
            id: row.id, email: row.email, name: row.full_name,
          })));
        }
      }
    };
    load();
  }, [bookings, serviceProviders]);

  useEffect(() => {
    supabaseAdmin.from("leave_requests").select("provider_id, date").eq("status", "Approved").then(({ data }) => {
      const leaveMap: Record<string, Set<string>> = {};
      (data || []).forEach((row: { provider_id: string; date: string }) => {
        const dateStr = row.date.split("T")[0];
        if (!leaveMap[row.provider_id]) leaveMap[row.provider_id] = new Set();
        leaveMap[row.provider_id].add(dateStr);
      });
      setApprovedLeaves(leaveMap);
    });
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: ud }) => {
      if (!ud.user) return;
      supabase.from("profiles").select("full_name, email").eq("id", ud.user.id).single().then(({ data }) => {
        if (data) { setAdminName(data.full_name || "Admin"); setAdminEmail(data.email || ud.user!.email || ""); }
      });
    });
  }, []);

  const activeBookings = bookings ?? localBookings;
  const activeProviders = serviceProviders ?? localProviders;

  const handleUpdateStatus = async (id: string, newStatus: Booking["status"]) => {
    if (onUpdateStatus) { onUpdateStatus(id, newStatus); return; }
    const booking = activeBookings.find((b) => b.id === id);
    const updates: Record<string, unknown> = { status: newStatus };
    if (newStatus === "Cancelled" && booking?.paymentStatus === "Paid") {
      updates.payment_status = "Refund Required";
    }
    const { error } = await supabase.from("bookings").update(updates).eq("id", id);
    if (!error) setLocalBookings((prev) => prev.map((b) => b.id === id ? {
      ...b,
      status: newStatus,
      paymentStatus: newStatus === "Cancelled" && b.paymentStatus === "Paid" ? "Refund Required" : b.paymentStatus,
    } : b));
  };

  const handleConfirmCashPayment = async (id: string) => {
    const { error } = await supabase.from("bookings").update({ payment_status: "Paid" }).eq("id", id);
    if (!error) {
      if (onUpdatePaymentStatus) {
        onUpdatePaymentStatus(id, "Paid");
      } else {
        setLocalBookings((prev) => prev.map((b) => b.id === id ? { ...b, paymentStatus: "Paid" } : b));
      }
    }
  };

  const handleMarkRefundProcessed = async (id: string) => {
    const { error } = await supabase.from("bookings").update({ payment_status: "Refunded" }).eq("id", id);
    if (!error) {
      if (onUpdatePaymentStatus) {
        onUpdatePaymentStatus(id, "Refunded");
      } else {
        setLocalBookings((prev) => prev.map((b) => b.id === id ? { ...b, paymentStatus: "Refunded" } : b));
      }
    }
  };

  const handleAssignProvider = async (id: string, providerEmail: string) => {
    if (onAssignProvider) { onAssignProvider(id, providerEmail); return; }
    const normalizedEmail = providerEmail.trim().toLowerCase();
    let providerProfileId: string | null = null;
    if (normalizedEmail) {
      const { data: providerProfile, error: providerError } = await supabase.from("profiles").select("id").eq("email", normalizedEmail).single();
      if (providerError || !providerProfile) return;
      providerProfileId = providerProfile.id;
    }
    const status = normalizedEmail ? "Assigned" : "Pending";
    const { error } = await supabase.from("bookings").update({ assigned_to: normalizedEmail || null, assigned_provider_id: providerProfileId, status }).eq("id", id);
    if (!error) setLocalBookings((prev) => prev.map((b) => b.id === id ? { ...b, assignedTo: normalizedEmail || undefined, status } : b));
  };

  const isProviderOnLeave = (providerEmail: string, dateStr: string): boolean => {
    const provider = activeProviders.find((p) => p.email === providerEmail);
    if (!provider) return false;
    const pid = (provider as { id: string }).id;
    return approvedLeaves[pid]?.has(dateStr) ?? false;
  };

  const getProviderWorkload = (providerEmail: string, dateStr: string): number =>
    activeBookings.filter((b) => b.assignedTo === providerEmail && b.date === dateStr && !["Cancelled", "Completed"].includes(b.status)).length;

  const getBookingTotal = (booking: Booking) => booking.amount + (booking.travelFee || 0);

  const getPaymentBadgeStyle = (status: string) => {
    if (status === "Paid") return "bg-green-100 text-green-700 border-green-300";
    if (status === "Refund Required") return "bg-red-100 text-red-700 border-red-300";
    if (status === "Refunded") return "bg-purple-100 text-purple-700 border-purple-300";
    return "bg-yellow-100 text-yellow-700 border-yellow-300";
  };

  const providerInitials = (name: string) =>
    name.split(" ").filter((w) => /^[a-zA-Z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

  const adminInitials = adminName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "AD";

  // Filtered bookings for All tab
  const filteredBookings = activeBookings.filter((booking) => {
    const matchesSearch = booking.bookingId.toLowerCase().includes(searchTerm.toLowerCase()) || booking.customerName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === "all" || booking.status === filterStatus;
    const matchesDate = !filterDate || booking.date.includes(filterDate);
    const matchesProvider = filterProvider === "all" || (filterProvider === "unassigned" && !booking.assignedTo) || booking.assignedTo === filterProvider;
    return matchesSearch && matchesStatus && matchesDate && matchesProvider;
  });

  // Today's bookings (all statuses)
  const todayBookings = activeBookings
    .filter((b) => b.date === today)
    .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

  const todayUnassigned = todayBookings.filter((b) => !b.assignedTo && !["Completed", "Cancelled"].includes(b.status)).length;
  const todayAssigned = todayBookings.filter((b) => b.assignedTo && !["Completed", "Cancelled"].includes(b.status)).length;
  const todayInProgress = todayBookings.filter((b) => ["In Progress", "En Route"].includes(b.status)).length;
  const todayCompleted = todayBookings.filter((b) => b.status === "Completed").length;

  // Provider assignment card — shared between both tabs
  const ProviderCards = ({ booking }: { booking: Booking }) => (
    <div className="space-y-1.5">
      {activeProviders.length === 0 ? (
        <p className="text-xs text-gray-400 py-2">No providers registered.</p>
      ) : (
        activeProviders.map((p) => {
          const pid = (p as { email: string; name: string; id: string }).id;
          const isAssigned = booking.assignedTo === p.email;
          const onLeave = approvedLeaves[pid]?.has(booking.date) ?? false;
          const workload = getProviderWorkload(p.email, booking.date);
          const isOff = onLeave && !isAssigned;
          const statusLabel = onLeave ? "On Leave" : "Available";
          const dotColor = onLeave ? "bg-amber-400" : "bg-green-500";
          const labelColor = isAssigned
            ? (onLeave ? "text-amber-300" : "text-green-300")
            : (onLeave ? "text-amber-600" : "text-green-600");
          return (
            <button
              key={p.email}
              onClick={() => !isOff && handleAssignProvider(booking.id, isAssigned ? "" : p.email)}
              disabled={isOff}
              title={onLeave ? `${p.name} is on approved leave on this date` : isOff ? `${p.name} is off on this date` : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all text-left ${
                isAssigned
                  ? "bg-gray-900 text-white"
                  : isOff
                  ? "bg-gray-50 border border-gray-100 cursor-not-allowed opacity-40"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-100"
              }`}
            >
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${isAssigned ? "bg-white/20 text-white" : "bg-gray-200 text-gray-600"}`}>
                {providerInitials(p.name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{p.name}</p>
                <p className={`flex items-center gap-1 text-[10px] font-bold ${labelColor}`}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                  {statusLabel}
                  <span className={`font-normal ${isAssigned ? "text-white/50" : "text-gray-400"}`}>· {workload} job{workload !== 1 ? "s" : ""}</span>
                </p>
              </div>
            </button>
          );
        })
      )}
    </div>
  );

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
                  <span className="truncate text-xs text-muted-foreground">Admin Portal</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip="Admin Dashboard"><LayoutDashboard /><span>Admin Dashboard</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton tooltip="Manage Bookings" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white"><ClipboardList /><span>Manage Bookings</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToManageUsers} tooltip="Manage Users"><Users /><span>Manage Users</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToReports} tooltip="Reports & Analytics"><BarChart3 /><span>Reports & Analytics</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToLeaveManagement} tooltip="Leave Management"><CalendarOff /><span>Leave Management</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToServicePackages} tooltip="Service Packages"><Package /><span>Service Packages</span></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToReviews} tooltip="Reviews"><Star /><span>Reviews</span></SidebarMenuButton></SidebarMenuItem>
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
                    <button className="p-1 rounded-md hover:bg-gray-100 shrink-0 outline-none group-data-[collapsible=icon]:hidden"><MoreVertical className="size-4" /></button>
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
                    <DropdownMenuItem onClick={onManageProfile}><Settings className="mr-2 h-4 w-4" />Settings</DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout ? onLogout : () => supabase.auth.signOut()} className="text-red-600 focus:text-red-600"><LogOut className="mr-2 h-4 w-4" />Log out</DropdownMenuItem>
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
        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-7xl mx-auto">

              {/* Page header */}
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6">
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Manage Bookings</h1>
                <p className="text-gray-500">Dispatch service providers to customer orders</p>
              </div>

              {/* Tabs */}
              <div className="bg-white rounded-2xl border border-gray-100 p-1.5 flex gap-1 shadow-sm mb-6">
                <button
                  onClick={() => setActiveTab("today")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeTab === "today" ? "bg-gray-900 text-white shadow" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                >
                  <Calendar className="w-4 h-4" />
                  Today's Bookings
                  {todayUnassigned > 0 && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${activeTab === "today" ? "bg-orange-500 text-white" : "bg-orange-100 text-orange-600"}`}>{todayUnassigned}</span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("all")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeTab === "all" ? "bg-gray-900 text-white shadow" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                >
                  <ClipboardList className="w-4 h-4" />
                  All Bookings
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${activeTab === "all" ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"}`}>{activeBookings.length}</span>
                </button>
              </div>

              {/* -- TODAY TAB -- */}
              {activeTab === "today" && (
                <div className="space-y-6">

                  {/* Date banner */}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-900 text-white rounded-xl flex items-center justify-center">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-base leading-tight">{todayLabel}</p>
                      <p className="text-xs text-gray-400">{todayBookings.length} booking{todayBookings.length !== 1 ? "s" : ""} today</p>
                    </div>
                  </div>

                  {/* Stats strip */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-center gap-3">
                      <AlertCircle className="w-8 h-8 text-orange-400 shrink-0" />
                      <div>
                        <p className="text-2xl font-bold text-orange-700">{todayUnassigned}</p>
                        <p className="text-xs text-orange-500 font-medium">Unassigned</p>
                      </div>
                    </div>
                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-center gap-3">
                      <CheckCircle2 className="w-8 h-8 text-blue-400 shrink-0" />
                      <div>
                        <p className="text-2xl font-bold text-blue-700">{todayAssigned}</p>
                        <p className="text-xs text-blue-500 font-medium">Assigned</p>
                      </div>
                    </div>
                    <div className="bg-yellow-50 border border-yellow-100 rounded-2xl p-4 flex items-center gap-3">
                      <Loader2 className="w-8 h-8 text-yellow-400 shrink-0" />
                      <div>
                        <p className="text-2xl font-bold text-yellow-700">{todayInProgress}</p>
                        <p className="text-xs text-yellow-500 font-medium">In Progress</p>
                      </div>
                    </div>
                    <div className="bg-green-50 border border-green-100 rounded-2xl p-4 flex items-center gap-3">
                      <CheckCircle2 className="w-8 h-8 text-green-400 shrink-0" />
                      <div>
                        <p className="text-2xl font-bold text-green-700">{todayCompleted}</p>
                        <p className="text-xs text-green-500 font-medium">Completed</p>
                      </div>
                    </div>
                  </div>

                  {/* Provider roster */}
                  {activeProviders.length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Provider Roster — Today</p>
                      <div className="flex flex-wrap gap-3">
                        {activeProviders.map((p) => {
                          const pid = (p as { id: string }).id;
                          const onLeave = approvedLeaves[pid]?.has(today) ?? false;
                          const jobs = getProviderWorkload(p.email, today);
                          const rosterColor = onLeave
                            ? "bg-amber-50 border-amber-200"
                            : "bg-green-50 border-green-200";
                          const rosterLabel = onLeave ? "On Leave" : "Available";
                          const rosterLabelColor = onLeave ? "text-amber-600" : "text-green-600";
                          return (
                            <div key={p.email} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-sm ${rosterColor}`}>
                              <div className="w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                {providerInitials(p.name)}
                              </div>
                              <div>
                                <p className="font-semibold text-gray-800 text-xs leading-tight">{p.name}</p>
                                <p className={`text-[10px] font-bold ${rosterLabelColor}`}>{rosterLabel}</p>
                              </div>
                              <div className="ml-1 text-right">
                                <p className="text-lg font-bold text-gray-800 leading-none">{jobs}</p>
                                <p className="text-[10px] text-gray-400">job{jobs !== 1 ? "s" : ""}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Today's booking cards */}
                  {todayBookings.length === 0 ? (
                    <div className="bg-white rounded-3xl p-16 text-center border border-dashed border-gray-200">
                      <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                      <p className="text-gray-500 font-medium">No bookings scheduled for today</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {todayBookings.map((booking) => {
                        const isUnassigned = !booking.assignedTo && !["Completed", "Cancelled"].includes(booking.status);
                        const isLocked =
                          (booking.status === "Completed" && booking.paymentStatus === "Paid") ||
                          (booking.status === "Cancelled" && booking.paymentStatus !== "Refund Required");
                        return (
                          <div key={booking.id} className={`rounded-2xl border shadow-sm transition-all ${isLocked ? "bg-gray-50 border-gray-200 opacity-60" : isUnassigned ? "bg-white border-orange-200 ring-1 ring-orange-100" : "bg-white border-gray-100"}`}>
                            {/* Time + urgency bar */}
                            <div className={`flex items-center gap-3 px-5 py-3 border-b ${isLocked ? "border-gray-200 bg-gray-100/50 rounded-t-2xl" : isUnassigned ? "border-orange-100 bg-orange-50/50 rounded-t-2xl" : "border-gray-50"}`}>
                              <Clock className={`w-4 h-4 shrink-0 ${isLocked ? "text-gray-300" : isUnassigned ? "text-orange-400" : "text-gray-400"}`} />
                              <span className={`font-bold text-sm ${isLocked ? "text-gray-400" : "text-gray-900"}`}>{booking.timeSlot}</span>
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_COLORS[booking.status] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>{booking.status}</span>
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getPaymentBadgeStyle(booking.paymentStatus)}`}>{booking.paymentStatus}</span>
                              {booking.assignedTo && isProviderOnLeave(booking.assignedTo, booking.date) && (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-amber-100 text-amber-700 border-amber-300 flex items-center gap-1">
                                  <CalendarOff className="w-3 h-3" /> Provider on Leave
                                </span>
                              )}
                              {isLocked && <span className="ml-auto text-xs font-medium text-gray-400">Closed</span>}
                              {!isLocked && isUnassigned && <span className="ml-auto text-xs font-bold text-orange-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Needs assignment</span>}
                            </div>

                            <div className="flex flex-col lg:flex-row gap-0">
                              {/* Booking info */}
                              <div className="flex-1 p-5">
                                <div className="flex items-center gap-2 mb-3">
                                  <span className="font-mono text-xs text-gray-400 font-bold">{booking.bookingId}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                                  <div>
                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Customer</p>
                                    <p className={`text-sm font-semibold ${isLocked ? "text-gray-400" : "text-gray-800"}`}>{booking.customerName}</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Service</p>
                                    <p className={`text-sm ${isLocked ? "text-gray-400" : "text-gray-700"}`}>{booking.service}</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Location</p>
                                    <p className={`text-sm truncate ${isLocked ? "text-gray-400" : "text-gray-600"}`}>{booking.address}</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Amount</p>
                                    <p className={`text-sm font-bold ${isLocked ? "text-gray-400" : "text-gray-900"}`}>RM {getBookingTotal(booking)}</p>
                                  </div>
                                </div>
                              </div>

                              {/* Assignment panel */}
                              <div className={`lg:w-96 p-5 lg:border-l border-t lg:border-t-0 ${isLocked ? "border-gray-200" : "border-gray-100"}`}>
                                {isLocked ? (
                                  <p className="text-xs text-gray-400 italic mt-1">This booking is closed and cannot be edited.</p>
                                ) : (
                                  <div className="flex gap-4 items-start">
                                    <div className="flex-1 min-w-0">
                                      <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2">Assign Provider</label>
                                      <ProviderCards booking={booking} />
                                    </div>
                                    <div className="w-36 shrink-0 space-y-3">
                                      <div>
                                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">Status</label>
                                        <select value={booking.status} onChange={(e) => handleUpdateStatus(booking.id, e.target.value as Booking["status"])} className="w-full px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs outline-none">
                                          {["Pending", "Confirmed", "Assigned", "En Route", "In Progress", "Completion Pending", "Completed", "Cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                      </div>
                                      {booking.status === "Completed" && booking.paymentMethod === "cash" && booking.paymentStatus === "Pending" && (
                                        <button onClick={() => handleConfirmCashPayment(booking.id)} className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg transition-colors">
                                          <Banknote className="w-3 h-3" /> Confirm Cash
                                        </button>
                                      )}
                                      {booking.status === "Cancelled" && booking.paymentStatus === "Refund Required" && (
                                        <button onClick={() => handleMarkRefundProcessed(booking.id)} className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg transition-colors">
                                          <Banknote className="w-3 h-3" /> Mark Refund Done
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* -- ALL BOOKINGS TAB -- */}
              {activeTab === "all" && (
                <div className="space-y-6">
                  {/* Operational Filters */}
                  <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-2 mb-6">
                      <Filter className="w-5 h-5 text-gray-900" />
                      <h2 className="text-lg font-bold text-gray-800">Operational Filters</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search order/customer..." className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none" />
                      </div>
                      <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500">
                        <option value="all">All Statuses</option>
                        {["Pending", "Confirmed", "Assigned", "En Route", "In Progress", "Completion Pending", "Issue/Delayed", "Completed", "Cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" />
                      <select value={filterProvider} onChange={(e) => setFilterProvider(e.target.value)} className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500">
                        <option value="all">All Providers</option>
                        <option value="unassigned">Unassigned Only</option>
                        {activeProviders.map(p => <option key={p.email} value={p.email}>{p.name}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* All bookings list */}
                  {filteredBookings.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-gray-300">
                      <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                      <p className="text-gray-500 font-medium">No bookings match your current filters</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredBookings.map((booking) => {
                        const isLocked =
                          (booking.status === "Completed" && booking.paymentStatus === "Paid") ||
                          (booking.status === "Cancelled" && booking.paymentStatus !== "Refund Required");
                        return (
                          <div key={booking.id} className={`rounded-2xl border p-6 shadow-sm transition-all ${isLocked ? "bg-gray-50 border-gray-200 opacity-60" : "bg-white border-gray-100 hover:shadow-md"}`}>
                            <div className="flex flex-col lg:flex-row gap-6">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-4">
                                  <h3 className={`font-mono font-bold ${isLocked ? "text-gray-400" : "text-gray-900"}`}>{booking.bookingId}</h3>
                                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_COLORS[booking.status] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>{booking.status}</span>
                                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getPaymentBadgeStyle(booking.paymentStatus)}`}>{booking.paymentStatus}</span>
                                  {booking.assignedTo && isProviderOnLeave(booking.assignedTo, booking.date) && (
                                    <span className="px-3 py-1 rounded-full text-xs font-bold border bg-amber-100 text-amber-700 border-amber-300 flex items-center gap-1">
                                      <CalendarOff className="w-3 h-3" /> Provider on Leave
                                    </span>
                                  )}
                                  {isLocked && <span className="ml-auto text-xs text-gray-400 italic">Closed — read only</span>}
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                  <div><p className="text-xs text-gray-400 font-bold uppercase">Customer</p><p className={`text-sm font-semibold ${isLocked ? "text-gray-400" : ""}`}>{booking.customerName}</p></div>
                                  <div><p className="text-xs text-gray-400 font-bold uppercase">Service</p><p className={`text-sm ${isLocked ? "text-gray-400" : ""}`}>{booking.service}</p></div>
                                  <div><p className="text-xs text-gray-400 font-bold uppercase">Schedule</p><p className={`text-sm ${isLocked ? "text-gray-400" : ""}`}>{booking.date} · {booking.timeSlot}</p></div>
                                  <div className="col-span-2"><p className="text-xs text-gray-400 font-bold uppercase">Location</p><p className={`text-sm truncate ${isLocked ? "text-gray-400" : ""}`}>{booking.address}</p></div>
                                  <div><p className="text-xs text-gray-400 font-bold uppercase">Amount</p><p className={`text-sm font-bold ${isLocked ? "text-gray-400" : "text-gray-900"}`}>RM {getBookingTotal(booking)}</p></div>
                                </div>
                              </div>
                              <div className={`lg:w-72 lg:border-l lg:pl-6 space-y-4 ${isLocked ? "border-gray-200" : ""}`}>
                                {isLocked ? (
                                  <p className="text-xs text-gray-400 italic pt-1">This booking is closed and cannot be edited.</p>
                                ) : (
                                  <>
                                    <div>
                                      <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Provider Assignment</label>
                                      <ProviderCards booking={booking} />
                                    </div>
                                    <div>
                                      <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Status</label>
                                      <select value={booking.status} onChange={(e) => handleUpdateStatus(booking.id, e.target.value as Booking["status"])} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none">
                                        {["Pending", "Confirmed", "Assigned", "En Route", "In Progress", "Completion Pending", "Issue/Delayed", "Completed", "Cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
                                      </select>
                                    </div>
                                    {booking.status === "Completed" && booking.paymentMethod === "cash" && booking.paymentStatus === "Pending" && (
                                      <button onClick={() => handleConfirmCashPayment(booking.id)} className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-lg transition-colors">
                                        <Banknote className="w-4 h-4" /> Confirm Cash Received
                                      </button>
                                    )}
                                    {booking.status === "Cancelled" && booking.paymentStatus === "Refund Required" && (
                                      <button onClick={() => handleMarkRefundProcessed(booking.id)} className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-lg transition-colors">
                                        <Banknote className="w-4 h-4" /> Mark Refund Processed
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
