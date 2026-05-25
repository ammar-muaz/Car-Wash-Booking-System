import { useEffect, useState } from "react";
import {
  LogOut, Calendar, Car, Navigation, CheckCircle,
  Clock, Settings, Eye, MoreVertical,
  LayoutDashboard, Star, History, CalendarOff, Plus, X,
  Moon, Sun, HelpCircle, AlertCircle, Trash2, FileText} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { notifyAdmins } from "../../lib/notificationHelpers";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { Dialog, DialogContent } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";
import { Card, CardHeader, CardTitle, CardDescription, CardAction, CardFooter } from "./ui/card";
import { NotificationBell } from "./NotificationBell";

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
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
  } | null;
}

interface ServiceProviderDashboardProps {
  userId?: string;
  providerName?: string;
  providerEmail?: string;
  assignedBookings?: Booking[];
  onLogout?: () => void;
  onManageProfile?: () => void;
  onUpdateStatus?: (id: string, newStatus: Booking["status"]) => void;
  onViewJobDetails?: (booking: Booking) => void;
  onNavigateToReviews?: () => void;
  onGetHelp?: () => void;
  initialNav?: "dashboard" | "history" | "leave";
}

export function ServiceProviderDashboard({
  userId,
  providerName,
  providerEmail,
  assignedBookings,
  onLogout,
  onManageProfile,
  onUpdateStatus,
  onViewJobDetails,
  onNavigateToReviews,
  onGetHelp,
  initialNav,
}: ServiceProviderDashboardProps) {
  const { theme, toggleTheme } = useTheme();
  const [localProviderName, setLocalProviderName] = useState(providerName || "");
  const [localProviderEmail, setLocalProviderEmail] = useState(providerEmail || "");
  const [localBookings, setLocalBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [reviewsByBookingId, setReviewsByBookingId] = useState<Record<string, number>>({});
  const [activeNav, setActiveNav] = useState<"dashboard" | "history" | "leave">(initialNav ?? "dashboard");
  const [dashboardTab, setDashboardTab] = useState<"today" | "all">("today");
  const [historyFilterDate, setHistoryFilterDate] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Leave state
  interface LeaveRequest { id: string; date: string; reason: string; notes?: string; status: string; adminNotes?: string; createdAt: string; }
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveDate, setLeaveDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("Medical Leave");
  const [leaveNotes, setLeaveNotes] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveFilter, setLeaveFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);


  useEffect(() => {
    if (providerName) setLocalProviderName(providerName);
    if (providerEmail) setLocalProviderEmail(providerEmail);
  }, [providerName, providerEmail]);

  useEffect(() => {
    if (assignedBookings && assignedBookings.length > 0) return;

    const loadBookings = async () => {
      setLoading(true);
      let { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        await supabase.auth.refreshSession();
        ({ data: userData } = await supabase.auth.getUser());
      }
      if (!userData.user) {
        setLoading(false);
        return;
      }
      const { data: profileData } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", userData.user.id)
        .single();
      if (profileData) {
        setLocalProviderName(profileData.full_name || localProviderName);
        setLocalProviderEmail(profileData.email || userData.user.email || "");
      }
      const emailToUse = profileData?.email || userData.user.email || "";
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .or(`assigned_provider_id.eq.${userData.user.id},assigned_to.ilike.${emailToUse}`)
        .order("created_at", { ascending: false });
      if (!error && data) {
        const mapped = data.map((row: any) => ({
          id: row.id,
          bookingId: row.booking_id,
          userId: row.user_id,
          customerName: row.customer_name,
          service: row.service_name,
          date: row.scheduled_date,
          timeSlot: row.time_slot,
          address: row.address,
          carDetails: row.car_details,
          amount: Number(row.amount),
          status: row.status,
          paymentMethod: row.payment_method || "",
          paymentStatus: row.payment_status || "",
          assignedTo: row.assigned_to || undefined,
          aiAnalysis: row.ai_dirt_level ? { dirtLevel: row.ai_dirt_level } : null,
        }));
        setLocalBookings(mapped);
      }

      setLoading(false);
    };

    loadBookings();
  }, [assignedBookings, localProviderName]);

  const activeBookings = assignedBookings && assignedBookings.length > 0 ? assignedBookings : localBookings;

  useEffect(() => {
    const bookings = assignedBookings && assignedBookings.length > 0 ? assignedBookings : localBookings;
    if (bookings.length === 0) return;
    const bookingIds = bookings.map((b) => b.id);
    const fetchReviews = async () => {
      const { data: reviewRows } = await supabase
        .from("reviews")
        .select("booking_id, rating")
        .in("booking_id", bookingIds);
      if (reviewRows) {
        const map: Record<string, number> = {};
        reviewRows.forEach((r: { booking_id: string; rating: number }) => {
          map[r.booking_id] = r.rating;
        });
        setReviewsByBookingId(map);
      }
    };
    fetchReviews();
  }, [assignedBookings, localBookings]);

  useEffect(() => {
    const loadLeaveRequests = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("provider_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (data) {
        setLeaveRequests(data.map((row: any) => ({
          id: row.id,
          date: row.date,
          reason: row.reason,
          notes: row.notes || undefined,
          status: row.status,
          adminNotes: row.admin_notes || undefined,
          createdAt: row.created_at,
        })));
      }
    };
    loadLeaveRequests();
  }, []);

  const handleSubmitLeave = async () => {
    if (!leaveDate || !leaveReason) return;
    setSubmittingLeave(true);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { setSubmittingLeave(false); return; }
    const { data, error } = await supabase
      .from("leave_requests")
      .insert({
        provider_id: userData.user.id,
        provider_name: localProviderName,
        date: leaveDate,
        reason: leaveReason,
        notes: leaveNotes || null,
        status: "Pending",
      })
      .select()
      .single();
    if (!error && data) {
      setLeaveRequests((prev) => [{
        id: data.id, date: data.date, reason: data.reason,
        notes: data.notes || undefined, status: data.status, createdAt: data.created_at,
      }, ...prev]);
      await notifyAdmins({
        title: "New leave request",
        message: `${localProviderName} has requested ${leaveReason} on ${new Date(leaveDate + "T00:00:00").toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" })}.`,
        type: "leave",
      });
      setShowLeaveModal(false);
      setLeaveDate("");
      setLeaveReason("Medical Leave");
      setLeaveNotes("");
    }
    setSubmittingLeave(false);
  };

  const handleCancelLeave = async (id: string) => {
    setCancellingId(id);
    const { error } = await supabase.from("leave_requests").delete().eq("id", id);
    if (!error) setLeaveRequests((prev) => prev.filter((r) => r.id !== id));
    setCancellingId(null);
  };

  const handleLogout = () => {
    if (onLogout) { onLogout(); return; }
    supabase.auth.signOut();
  };

  const handleUpdateStatus = async (id: string, newStatus: Booking["status"]) => {
    if (onUpdateStatus) { onUpdateStatus(id, newStatus); return; }
    const { error } = await supabase.from("bookings").update({ status: newStatus }).eq("id", id);
    if (!error) {
      setLocalBookings((prev) =>
        prev.map((booking) => (booking.id === id ? { ...booking, status: newStatus } : booking))
      );
    }
  };

  const formatLocalDate = (value: Date) => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const today = formatLocalDate(new Date());
  const todaysBookingsList = activeBookings.filter((b) =>
    b.date === today && ["Assigned", "En Route", "Confirmed", "In Progress", "Completion Pending"].includes(b.status)
  );
  const inProgressCount = activeBookings.filter((b) =>
    ["In Progress", "En Route", "Completion Pending"].includes(b.status)
  ).length;
  const completedCount = activeBookings.filter((b) => b.status === "Completed").length;

  const reviewCount = Object.keys(reviewsByBookingId).length;
  const avgRating = reviewCount > 0
    ? Object.values(reviewsByBookingId).reduce((sum, r) => sum + r, 0) / reviewCount
    : null;

  const activeOnlyBookings = activeBookings.filter((b) =>
    !["Completed", "Cancelled"].includes(b.status)
  );
  const historyBookings = activeBookings.filter((b) =>
    ["Completed", "Cancelled"].includes(b.status) &&
    (!historyFilterDate || b.date === historyFilterDate)
  );

  const getStatusColor = (status: Booking["status"]) => {
    switch (status) {
      case "Completed": return "bg-green-100 text-green-700 border-green-300";
      case "Confirmed": return "bg-gray-100 text-gray-900 border-gray-300";
      case "In Progress": return "bg-yellow-100 text-yellow-700 border-yellow-300";
      case "Cancelled": case "Issue/Delayed": return "bg-red-100 text-red-700 border-red-300";
      default: return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  // FIXED handleNavigate logic to prevent screen freezing
  const handleNavigate = (address: string) => {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    const newWindow = window.open(mapsUrl, '_blank', 'noopener,noreferrer');
    if (newWindow) {
      newWindow.opener = null;
    }
  };

  const initials = localProviderName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "P";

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
                  <span className="truncate text-xs text-muted-foreground">Provider Portal</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => setActiveNav("dashboard")}
                tooltip="Job Dashboard"
                className={activeNav === "dashboard" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <LayoutDashboard />
                <span>Job Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => setActiveNav("history")}
                tooltip="Job History"
                className={activeNav === "history" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <History />
                <span>Job History</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToReviews} tooltip="My Reviews">
                <Star />
                <span>My Reviews</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => setActiveNav("leave")}
                tooltip="My Leave"
                className={activeNav === "leave" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <CalendarOff />
                <span>My Leave</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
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
                  <span className="truncate font-semibold">{localProviderName || "Provider"}</span>
                  <span className="truncate text-xs text-muted-foreground">{localProviderEmail}</span>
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
                        <span className="truncate font-semibold">{localProviderName || "Provider"}</span>
                        <span className="truncate text-xs text-muted-foreground">{localProviderEmail}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onManageProfile}>
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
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

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-7xl mx-auto">
              {activeNav === "dashboard" && (
                <header className="mb-8">
                  <h1 className="text-3xl font-bold text-gray-900">Welcome, {localProviderName || "Provider"}!</h1>
                  <p className="text-gray-500 mt-1">Manage your service schedule and active jobs.</p>
                </header>
              )}

              {/* STATS CARDS */}
              {activeNav === "dashboard" && <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-10">
                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Today's Jobs</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{todaysBookingsList.length}</CardTitle>
                    <CardAction><Calendar className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">Scheduled for today</CardFooter>
                </Card>

                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>In Progress</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{inProgressCount}</CardTitle>
                    <CardAction><Clock className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">Currently active jobs</CardFooter>
                </Card>

                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Completed</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{completedCount}</CardTitle>
                    <CardAction><CheckCircle className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">Total jobs finished</CardFooter>
                </Card>

                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>My Rating</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">
                      {avgRating !== null ? `${avgRating.toFixed(1)} / 5` : "N/A"}
                    </CardTitle>
                    <CardAction><Star className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">
                    {reviewCount > 0 ? `Based on ${reviewCount} review${reviewCount !== 1 ? "s" : ""}` : "No reviews yet"}
                  </CardFooter>
                </Card>
              </div>}

              {/* DASHBOARD TABS */}
              {activeNav === "dashboard" && (
                <section className="bg-white rounded-2xl border border-gray-100 p-6">
                  {/* Tab switcher */}
                  <div className="flex bg-gray-100 p-1 rounded-xl mb-6 gap-1">
                    <button
                      onClick={() => setDashboardTab("today")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${
                        dashboardTab === "today"
                          ? "bg-gray-900 text-white shadow-sm"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      <Calendar className="w-4 h-4" />
                      Today's Jobs
                      <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        dashboardTab === "today" ? "bg-white/20 text-white" : "bg-yellow-400/20 text-yellow-700"
                      }`}>{todaysBookingsList.length}</span>
                    </button>
                    <button
                      onClick={() => setDashboardTab("all")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${
                        dashboardTab === "all"
                          ? "bg-gray-900 text-white shadow-sm"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      <Car className="w-4 h-4" />
                      Active Jobs
                      <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        dashboardTab === "all" ? "bg-white/20 text-white" : "bg-yellow-400/20 text-yellow-700"
                      }`}>{activeOnlyBookings.length}</span>
                    </button>
                  </div>

                  {/* Today's Jobs tab */}
                  {dashboardTab === "today" && (
                    todaysBookingsList.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-2">
                        <Calendar className="w-7 h-7 text-gray-200" />
                        <p className="text-sm text-gray-400">No bookings scheduled for today.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {todaysBookingsList.map((booking) => (
                          <div key={booking.id} className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 hover:bg-gray-100/60 transition-colors">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-semibold text-sm text-gray-900">{booking.service}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getStatusColor(booking.status)}`}>{booking.status}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
                                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.timeSlot}</span>
                                <span className="flex items-center gap-1"><Car className="w-3 h-3" />{booking.carDetails}</span>
                                <button onClick={() => handleNavigate(booking.address)} className="flex items-center gap-1 text-gray-400 hover:text-gray-700 transition-colors">
                                  <Navigation className="w-3 h-3" /><span className="truncate max-w-[200px]">{booking.address}</span>
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {booking.status === "Confirmed" && (
                                <button onClick={() => handleUpdateStatus(booking.id, "In Progress")} className="px-3 py-1.5 bg-yellow-500 text-white rounded-lg text-xs font-bold hover:bg-yellow-600 transition-colors">Start</button>
                              )}
                              {booking.status === "In Progress" && (
                                <button onClick={() => handleUpdateStatus(booking.id, "Completed")} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700 transition-colors">Done</button>
                              )}
                              <button onClick={() => onViewJobDetails?.(booking)} className="p-2 text-gray-400 hover:text-gray-700 hover:bg-white rounded-lg border border-transparent hover:border-gray-200 transition-all">
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {/* Active Jobs tab */}
                  {dashboardTab === "all" && (
                    activeOnlyBookings.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-2">
                        <Car className="w-7 h-7 text-gray-200" />
                        <p className="text-sm text-gray-400">No active jobs assigned.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {activeOnlyBookings.map((booking) => (
                          <div key={booking.id} className="flex items-center gap-4 py-3 px-2 -mx-2 rounded-xl hover:bg-gray-50 transition-colors">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="font-medium text-sm text-gray-900 truncate">{booking.service}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getStatusColor(booking.status)}`}>{booking.status}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 text-xs text-gray-400">
                                <span className="font-mono text-[10px]">{booking.bookingId}</span>
                                <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{booking.date}</span>
                                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.timeSlot}</span>
                              </div>
                            </div>
                            <button onClick={() => onViewJobDetails?.(booking)} className="px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white hover:border-gray-300 transition-all shrink-0">
                              View
                            </button>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </section>
              )}

              {/* MY LEAVE */}
              {activeNav === "leave" && (
                <section>
                  {/* Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h1 className="text-2xl font-bold text-gray-900">My Leave</h1>
                      <p className="text-gray-500 text-sm mt-1">Submit and track your leave requests</p>
                    </div>
                    <button
                      onClick={() => { setLeaveDate(""); setLeaveReason("Medical Leave"); setLeaveNotes(""); setShowLeaveModal(true); }}
                      className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 transition-colors"
                    >
                      <Plus className="w-4 h-4" /> Request Leave
                    </button>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    {[
                      { label: "Pending", count: leaveRequests.filter(r => r.status === "Pending").length, color: "text-yellow-600", bg: "bg-yellow-50", border: "border-yellow-100" },
                      { label: "Approved", count: leaveRequests.filter(r => r.status === "Approved").length, color: "text-green-600", bg: "bg-green-50", border: "border-green-100" },
                      { label: "Rejected", count: leaveRequests.filter(r => r.status === "Rejected").length, color: "text-red-600", bg: "bg-red-50", border: "border-red-100" },
                    ].map((stat) => (
                      <div key={stat.label} className={`rounded-2xl border ${stat.border} ${stat.bg} p-4`}>
                        <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
                        <p className={`text-2xl font-bold ${stat.color}`}>{stat.count}</p>
                      </div>
                    ))}
                  </div>

                  {/* Filter tabs */}
                  <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-5 w-fit">
                    {(["all", "pending", "approved", "rejected"] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setLeaveFilter(f)}
                        className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition-all ${leaveFilter === f ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  {/* Leave list */}
                  {(() => {
                    const filtered = leaveRequests.filter(r =>
                      leaveFilter === "all" ? true : r.status.toLowerCase() === leaveFilter
                    );
                    if (filtered.length === 0) return (
                      <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-16 text-center">
                        <CalendarOff className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                        <p className="text-gray-500 font-medium">
                          {leaveFilter === "all" ? "No leave requests yet" : `No ${leaveFilter} requests`}
                        </p>
                        {leaveFilter === "all" && <p className="text-gray-400 text-sm mt-1">Click "Request Leave" to submit one</p>}
                      </div>
                    );
                    return (
                      <div className="space-y-3">
                        {filtered.map((req) => {
                          const d = new Date(req.date + "T00:00:00");
                          const dayNum = d.toLocaleDateString("en-MY", { day: "numeric" });
                          const month = d.toLocaleDateString("en-MY", { month: "short" });
                          const weekday = d.toLocaleDateString("en-MY", { weekday: "long" });
                          const year = d.getFullYear();
                          const submittedOn = new Date(req.createdAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
                          const statusConfig = {
                            Approved: { pill: "bg-green-100 text-green-700 border-green-200", icon: <CheckCircle className="w-3.5 h-3.5" /> },
                            Rejected: { pill: "bg-red-100 text-red-700 border-red-200", icon: <AlertCircle className="w-3.5 h-3.5" /> },
                            Pending:  { pill: "bg-yellow-100 text-yellow-700 border-yellow-200", icon: <Clock className="w-3.5 h-3.5" /> },
                          }[req.status] ?? { pill: "bg-gray-100 text-gray-700 border-gray-200", icon: null };
                          const reasonColor =
                            req.reason === "Medical Leave"   ? "bg-red-100 text-red-700 border-red-200" :
                            req.reason === "Emergency Leave" ? "bg-orange-100 text-orange-700 border-orange-200" :
                            req.reason === "Annual Leave"    ? "bg-blue-100 text-blue-700 border-blue-200" :
                            "bg-gray-100 text-gray-700 border-gray-200";
                          return (
                            <div key={req.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex gap-5">
                              {/* Date block */}
                              <div className="flex flex-col items-center justify-center bg-gray-50 rounded-xl px-4 py-3 shrink-0 min-w-[64px] border border-gray-100">
                                <span className="text-xs font-semibold text-gray-400 uppercase">{month}</span>
                                <span className="text-3xl font-bold text-gray-900 leading-none">{dayNum}</span>
                                <span className="text-xs text-gray-400">{year}</span>
                              </div>

                              {/* Details */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="font-semibold text-gray-900">{weekday}</p>
                                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                      <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${statusConfig.pill}`}>
                                        {statusConfig.icon}{req.status}
                                      </span>
                                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${reasonColor}`}>{req.reason}</span>
                                    </div>
                                  </div>
                                  {req.status === "Pending" && (
                                    <button
                                      onClick={() => handleCancelLeave(req.id)}
                                      disabled={cancellingId === req.id}
                                      className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      {cancellingId === req.id ? "Cancelling…" : "Cancel"}
                                    </button>
                                  )}
                                </div>
                                {req.notes && (
                                  <div className="mt-2.5 flex items-start gap-1.5 text-sm text-gray-500">
                                    <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gray-300" />
                                    {req.notes}
                                  </div>
                                )}
                                {req.adminNotes && (
                                  <div className={`mt-2 flex items-start gap-1.5 text-xs px-3 py-2 rounded-lg ${req.status === "Rejected" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span><span className="font-semibold">Admin:</span> {req.adminNotes}</span>
                                  </div>
                                )}
                                <p className="text-xs text-gray-300 mt-2">Submitted {submittedOn}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </section>
              )}

              {/* JOB HISTORY */}
              {activeNav === "history" && (
                <section>
                  <div className="mb-4">
                    <h1 className="text-2xl font-bold text-gray-900">Job History</h1>
                    <p className="text-gray-500 text-sm mt-1">Your completed and cancelled jobs</p>
                  </div>

                  <div className="flex items-center justify-end gap-2 mb-4">
                    <input
                      type="date"
                      value={historyFilterDate}
                      onChange={(e) => setHistoryFilterDate(e.target.value)}
                      className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-300 transition-all"
                    />
                    {historyFilterDate && (
                      <button
                        onClick={() => setHistoryFilterDate("")}
                        className="px-3 py-2 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl bg-white shadow-sm hover:bg-gray-50 transition-all"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-gray-100 p-6">
                  {historyBookings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 gap-2">
                      <History className="w-7 h-7 text-gray-200" />
                      <p className="text-sm text-gray-400">{historyFilterDate ? "No jobs on this date." : "No completed or cancelled jobs yet."}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {historyBookings.map((booking) => (
                        <div key={booking.id} className="flex items-center gap-4 px-4 py-3.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-white hover:border-gray-200 hover:shadow-sm transition-all">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-sm text-gray-900 truncate">{booking.service}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getStatusColor(booking.status)}`}>{booking.status}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 text-xs text-gray-400">
                              <span className="font-mono text-[10px]">{booking.bookingId}</span>
                              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{booking.date}</span>
                              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.timeSlot}</span>
                            </div>
                          </div>
                          {booking.status === "Completed" && reviewsByBookingId[booking.id] !== undefined && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star key={s} className={`w-3 h-3 ${s <= reviewsByBookingId[booking.id] ? "text-amber-400 fill-amber-400" : "text-gray-100 fill-gray-100"}`} />
                              ))}
                            </div>
                          )}
                          <button onClick={() => onViewJobDetails?.(booking)} className="px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg bg-white hover:border-gray-300 hover:shadow-sm transition-all shrink-0">
                            View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  </div>
                </section>
              )}
            </div>
          </main>
        </div>
      </SidebarInset>

      {/* LEAVE REQUEST MODAL */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800">Request Leave</h2>
              <button onClick={() => setShowLeaveModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Date</label>
                <input
                  type="date"
                  value={leaveDate}
                  min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Leave Type</label>
                <select
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white outline-none transition-all"
                >
                  <option>Medical Leave</option>
                  <option>Emergency Leave</option>
                  <option>Annual Leave</option>
                  <option>Personal Leave</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Notes <span className="font-normal text-gray-400">(optional)</span></label>
                <textarea
                  value={leaveNotes}
                  onChange={(e) => setLeaveNotes(e.target.value)}
                  placeholder="e.g. Doctor's appointment in the morning..."
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-gray-500 focus:bg-white outline-none resize-none transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowLeaveModal(false)} className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition-all">
                Cancel
              </button>
              <button
                onClick={handleSubmitLeave}
                disabled={!leaveDate || submittingLeave}
                className="flex-1 py-3 rounded-xl bg-gray-900 text-white font-semibold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                {submittingLeave ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS MODAL */}
      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="sm:max-w-sm text-center p-8 gap-0">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center border-4 border-green-100">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-1">Availability Saved!</h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                Your schedule has been updated successfully and is now visible to admins when assigning bookings.
              </p>
            </div>
            <button
              onClick={() => setShowSuccessModal(false)}
              className="w-full mt-2 py-2.5 bg-gray-900 text-white text-sm font-bold rounded-xl hover:bg-gray-800 transition-all"
            >
              Continue
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}

