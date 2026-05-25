import React, { useEffect, useState } from "react";
import {
  LogOut, Calendar, Users, DollarSign, ClipboardList, Clock,
  Sparkles, BarChart3, Settings, LayoutDashboard,
  Mail, Phone, MapPin, Star, MoreVertical, AlertCircle, CalendarOff, Moon, Sun, HelpCircle, Package
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import {
  SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter,
  SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset,
} from "./ui/sidebar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Card, CardHeader, CardTitle, CardDescription, CardAction, CardFooter } from "./ui/card";
import { NotificationBell } from "./NotificationBell";
import { HeaderBell } from "./HeaderBell";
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
  status: "Pending" | "Confirmed" | "Assigned" | "En Route" | "In Progress" | "Completion Pending" | "Completed" | "Issue/Delayed" | "Cancelled";
  paymentStatus: string;
  paymentMethod?: string;
  assignedTo?: string;
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
  } | null;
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

interface AdminDashboardProps {
  userId?: string;
  bookings?: Booking[];
  onLogout?: () => void;
  onManageProfile?: () => void;
  onUpdateStatus?: (id: string, newStatus: Booking["status"]) => void;
  onAssignProvider?: (id: string, providerEmail: string) => void;
  serviceProviders?: Array<{ email: string; name: string }>;
  onNavigateToAssignBookings?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onNavigateToServicePackages?: () => void;
  onGetHelp?: () => void;
}

export function AdminDashboard({
  userId,
  bookings,
  onLogout,
  onManageProfile,
  serviceProviders,
  onNavigateToAssignBookings,
  onNavigateToManageUsers,
  onNavigateToReports,
  onNavigateToReviews,
  onNavigateToLeaveManagement,
  onNavigateToServicePackages,
  onGetHelp,
}: AdminDashboardProps) {
  const { theme, toggleTheme } = useTheme();
  const [localBookings, setLocalBookings] = useState<Booking[]>([]);
  const [localProviders, setLocalProviders] = useState<Array<{ email: string; name: string }>>([]);
  const [todayLeaveEmails, setTodayLeaveEmails] = useState<Set<string>>(new Set());
  
  const [activeNav, setActiveNav] = useState<"dashboard" | "assign" | "users" | "reports">("dashboard");
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");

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
    supabase.auth.getUser().then(({ data: ud }) => {
      if (!ud.user) return;
      supabase.from("profiles").select("full_name, email").eq("id", ud.user.id).single()
        .then(({ data }) => {
          if (data) { setAdminName(data.full_name || "Admin"); setAdminEmail(data.email || ud.user!.email || ""); }
        });
    });
    const d = new Date();
    const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const load = async () => {
      if (!bookings) {
        const { data, error } = await supabase.from("bookings").select("*").order("created_at", { ascending: false });
        if (!error && data) setLocalBookings(data.map((row: BookingRow) => mapBooking(row)));
      }
      if (!serviceProviders) {
        const { data, error } = await supabase.from("profiles").select("email, full_name").eq("role", "serviceProvider");
        if (!error && data) setLocalProviders(data.map((row: any) => ({ email: row.email, name: row.full_name })));
      }

      const { data: leaves } = await supabase
        .from("leave_requests")
        .select("provider_id")
        .eq("date", todayStr)
        .eq("status", "Approved");

      if (leaves && leaves.length > 0) {
        const ids = leaves.map((l: any) => l.provider_id);
        const { data: leaveProfiles } = await supabase.from("profiles").select("email").in("id", ids);
        if (leaveProfiles) {
          setTodayLeaveEmails(new Set(leaveProfiles.map((p: any) => p.email)));
        }
      }
    };
    load();
  }, [bookings, serviceProviders]);

  const activeBookings = bookings ?? localBookings;
  const activeProviders = serviceProviders ?? localProviders;

  const handleLogout = () => {
    if (onLogout) { onLogout(); return; }
    supabase.auth.signOut();
  };


  // Stats Logic
  const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();
  const todaysBookings = activeBookings.filter((b) => b.date.includes(today));
  const getBookingTotal = (booking: Booking) => booking.amount + (booking.travelFee || 0);
  const totalRevenue = activeBookings
    .filter((b) => b.status === "Completed")
    .reduce((sum, b) => sum + getBookingTotal(b), 0);
  const pendingBookings = activeBookings.filter((b) => b.status === "Pending").length;
  const unassignedToday = todaysBookings.filter((b) => !b.assignedTo && b.status !== "Cancelled" && b.status !== "Completed").length;
  const adminInitials = adminName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "AD";

  const getPaymentBadgeStyle = (status: string) => {
    if (status === "Paid") return "bg-green-100 text-green-700 border-green-300";
    if (status === "Refund Required") return "bg-red-100 text-red-700 border-red-300";
    if (status === "Refunded") return "bg-purple-100 text-purple-700 border-purple-300";
    return "bg-yellow-100 text-yellow-700 border-yellow-300";
  };

  const getStatusColor = (status: Booking["status"]) => {
    switch (status) {
      case "Completed": return "bg-green-100 text-green-700 border-green-300";
      case "Confirmed": case "Assigned": return "bg-gray-100 text-gray-900 border-gray-300";
      case "Issue/Delayed": case "Cancelled": return "bg-red-100 text-red-700 border-red-300";
      default: return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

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
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => setActiveNav("dashboard")} tooltip="Admin Dashboard" className={activeNav === "dashboard" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}>
                <LayoutDashboard />
                <span>Admin Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => { setActiveNav("assign"); onNavigateToAssignBookings?.(); }} tooltip="Manage Bookings" className={activeNav === "assign" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}>
                <ClipboardList />
                <span>Manage Bookings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => { setActiveNav("users"); onNavigateToManageUsers?.(); }} tooltip="Manage Users" className={activeNav === "users" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}>
                <Users />
                <span>Manage Users</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => { setActiveNav("reports"); onNavigateToReports?.(); }} tooltip="Reports & Analytics" className={activeNav === "reports" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}>
                <BarChart3 />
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
              <header className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Admin Overview</h1>
                <p className="text-gray-500 mt-1">System-wide monitoring and operational management</p>
              </header>

              {/* STATS CARDS */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                {[
                  { label: "Total Bookings", val: activeBookings.length, icon: ClipboardList, desc: "All time bookings" },
                  { label: "Today's Bookings", val: todaysBookings.length, icon: Calendar, desc: "Scheduled for today" },
                  { label: "Pending", val: pendingBookings, icon: Clock, desc: "Awaiting confirmation" },
                  { label: "Unassigned Today", val: unassignedToday, icon: AlertCircle, desc: "Need a provider", urgent: unassignedToday > 0 },
                  { label: "Total Revenue", val: `RM ${totalRevenue}`, icon: DollarSign, desc: "From completed bookings" },
                ].map((stat, i) => (
                  <Card key={i} className={`bg-gradient-to-t from-primary/5 to-card shadow-xs ${(stat as any).urgent ? "border-orange-200 from-orange-50" : ""}`}>
                    <CardHeader>
                      <CardDescription className={(stat as any).urgent ? "text-orange-600" : ""}>{stat.label}</CardDescription>
                      <CardTitle className={`text-2xl font-semibold tabular-nums ${(stat as any).urgent ? "text-orange-600" : ""}`}>{stat.val}</CardTitle>
                      <CardAction>
                        <stat.icon className={`w-5 h-5 ${(stat as any).urgent ? "text-orange-400" : "text-muted-foreground"}`} />
                      </CardAction>
                    </CardHeader>
                    <CardFooter className="text-sm text-muted-foreground">{stat.desc}</CardFooter>
                  </Card>
                ))}
              </div>

              {/* PROVIDER AVAILABILITY STRIP */}
              {activeProviders.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4 mb-8">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Provider Availability Today</p>
                  <div className="flex flex-wrap gap-2">
                    {activeProviders.map((provider) => {
                      const isOnLeave = todayLeaveEmails.has(provider.email);
                      const jobsToday = todaysBookings.filter(b => b.assignedTo === provider.email && b.status !== "Cancelled").length;
                      return (
                        <div key={provider.email} className={`flex items-center gap-2 border rounded-xl px-3 py-2 ${isOnLeave ? "bg-amber-50 border-amber-100" : "bg-gray-50 border-gray-100"}`}>
                          <div className={`w-2 h-2 rounded-full shrink-0 ${isOnLeave ? "bg-amber-400" : "bg-green-400"}`} />
                          <span className="text-sm font-medium text-gray-800">{provider.name}</span>
                          {isOnLeave
                            ? <span className="text-xs font-semibold text-amber-600">On Leave</span>
                            : <span className="text-xs text-gray-400">{jobsToday} job{jobsToday !== 1 ? "s" : ""}</span>
                          }
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* NEEDS ATTENTION BANNER */}
              {(() => {
                const unassignedToday = todaysBookings.filter(b => !b.assignedTo && b.status !== "Cancelled" && b.status !== "Completed");
                if (unassignedToday.length === 0) return null;
                return (
                  <div className="mb-6 bg-orange-50 border border-orange-200 rounded-2xl px-6 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-4 h-4 text-orange-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-orange-900 text-sm">
                          {unassignedToday.length} booking{unassignedToday.length > 1 ? "s" : ""} today need a provider assigned
                        </p>
                        <p className="text-xs text-orange-600">Assign providers to avoid delays</p>
                      </div>
                    </div>
                    <button
                      onClick={onNavigateToAssignBookings}
                      className="shrink-0 text-xs font-semibold bg-orange-600 text-white px-4 py-2 rounded-xl hover:bg-orange-700 transition-colors"
                    >
                      Assign Now
                    </button>
                  </div>
                );
              })()}

              {/* TODAY'S BOOKINGS */}
              <section className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden mb-6">
                <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">Today's Bookings</h2>
                    <p className="text-sm text-gray-400 mt-0.5">
                      {todaysBookings.length} booking{todaysBookings.length !== 1 ? "s" : ""} today
                    </p>
                  </div>
                  <button onClick={onNavigateToAssignBookings} className="text-xs font-semibold text-gray-500 hover:text-gray-900 transition-colors">
                    View all ?
                  </button>
                </div>
                {todaysBookings.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                    <Calendar className="w-10 h-10 mb-3 text-gray-200" />
                    <p className="font-medium text-sm">No bookings scheduled for today</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {todaysBookings
                      .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
                      .map((booking) => {
                        const isUnassigned = !booking.assignedTo;
                        return (
                          <div key={booking.id} className={`flex items-center gap-4 px-6 py-4 hover:bg-gray-50/50 transition-colors ${isUnassigned ? "border-l-4 border-orange-400" : "border-l-4 border-transparent"}`}>
                            <div className="w-20 shrink-0">
                              <p className="text-xs font-bold text-gray-900">{booking.timeSlot}</p>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">{booking.customerName}</p>
                              <p className="text-xs text-gray-400 truncate">{booking.service} · {booking.carDetails}</p>
                            </div>
                            <div className="shrink-0">
                              {isUnassigned ? (
                                <span className="text-xs font-semibold text-orange-600 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-full">Unassigned</span>
                              ) : (
                                <span className="text-xs text-gray-500 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full truncate max-w-[120px] block text-center">{booking.assignedTo}</span>
                              )}
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1.5">
                              <span className={`text-xs font-semibold py-1 rounded-full border text-center w-32 ${getStatusColor(booking.status)}`}>{booking.status}</span>
                              <span className={`text-xs font-semibold py-1 rounded-full border text-center w-32 ${getPaymentBadgeStyle(booking.paymentStatus)}`}>{booking.paymentStatus}</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>

              {/* RECENT BOOKINGS */}
              <section className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-50">
                  <h2 className="text-xl font-bold text-gray-800">Recent Bookings</h2>
                  <p className="text-sm text-gray-400 mt-0.5">Latest activity across the system</p>
                </div>
                {activeBookings.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                    <ClipboardList className="w-10 h-10 mb-3 text-gray-200" />
                    <p className="font-medium text-sm">No bookings yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {activeBookings.slice(0, 8).map((booking) => (
                      <div key={booking.id} className="flex items-center gap-4 px-6 py-3 hover:bg-gray-50/50 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-gray-900 truncate">{booking.customerName}</p>
                            <span className="text-xs text-gray-300 font-mono shrink-0">{booking.bookingId}</span>
                          </div>
                          <p className="text-xs text-gray-400">{booking.service} · {booking.date} {booking.timeSlot}</p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1.5">
                          <span className={`text-xs font-semibold py-1 rounded-full border text-center w-32 ${getStatusColor(booking.status)}`}>{booking.status}</span>
                          <span className={`text-xs font-semibold py-1 rounded-full border text-center w-32 ${getPaymentBadgeStyle(booking.paymentStatus)}`}>{booking.paymentStatus}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </main>

          {/* BLUE FOOTER */}
          <footer className="bg-gray-800 text-gray-100 pt-12 pb-6 mt-8">
            <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-3 gap-12 border-b border-gray-900/50 pb-12 mb-6">
              <div>
                <div className="flex items-center gap-2 text-white mb-4">
                  <Sparkles className="w-6 h-6 text-gray-300" />
                  <span className="text-xl font-bold">Das Auto Spa</span>
                </div>
                <p className="text-sm leading-relaxed text-gray-200">
                  Premium door-to-door car wash and detailing services. Making luxury convenient for every car owner.
                </p>
              </div>
              <div>
                <h4 className="text-white font-bold mb-6">Contact</h4>
                <ul className="space-y-4 text-sm">
                  <li className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-gray-300" /> support@dasautospa.com
                  </li>
                  <li className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-gray-300" /> 011- 222 3333
                  </li>
                  <li className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-gray-300" /> Mon-Sun: 8AM-8PM
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-white font-bold mb-6">Service Areas</h4>
                <div className="flex items-start gap-3 text-sm">
                  <MapPin className="w-4 h-4 text-gray-300 mt-1 shrink-0" />
                  <p className="leading-relaxed text-gray-200">
                    Currently serving metropolitan areas within 50 miles radius. Expanding soon!
                  </p>
                </div>
              </div>
            </div>
            <div className="text-center text-xs text-gray-300/70">
              &copy; 2026 Das Auto Spa. All rights reserved.
            </div>
          </footer>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}


