import { useEffect, useState } from "react";
import {
  Bell, CheckCheck, LogOut, Settings, MoreVertical,
  LayoutDashboard, ClipboardList, Users, BarChart3, Star,
  Car, History, CalendarOff,
  Moon, Sun, HelpCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import {
  SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter,
  SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset,
} from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  booking_id?: string;
  created_at: string;
}

interface NotificationsPageProps {
  userId: string;
  userRole: "customer" | "admin" | "serviceProvider";
  userName: string;
  userEmail: string;
  onBack: () => void;
  onLogout: () => void;
  onManageProfile?: () => void;
  onBookNow?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
  onNavigateToAssignBookings?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToAdminReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onNavigateToProviderHistory?: () => void;
  onNavigateToProviderReviews?: () => void;
  onNavigateToProviderLeave?: () => void;
  onGetHelp?: () => void;
}

const typeIcon = (type: string) => {
  switch (type) {
    case "booking": return "??";
    case "assignment": return "??";
    case "status": return "??";
    case "cancellation": return "?";
    case "payment": return "??";
    default: return "??";
  }
};

const formatTime = (dateStr: string) => {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return "Yesterday";
  return date.toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
};

const groupByDay = (notifications: Notification[]) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const groups: { label: string; items: Notification[] }[] = [];
  const todayItems = notifications.filter((n) => new Date(n.created_at) >= today);
  const yesterdayItems = notifications.filter((n) => { const d = new Date(n.created_at); return d >= yesterday && d < today; });
  const earlierItems = notifications.filter((n) => new Date(n.created_at) < yesterday);
  if (todayItems.length) groups.push({ label: "Today", items: todayItems });
  if (yesterdayItems.length) groups.push({ label: "Yesterday", items: yesterdayItems });
  if (earlierItems.length) groups.push({ label: "Earlier", items: earlierItems });
  return groups;
};

export function NotificationsPage({
  userId, userRole, userName, userEmail,
  onBack, onLogout, onManageProfile,
  onBookNow, onViewHistory, onViewReviews,
  onNavigateToAssignBookings, onNavigateToManageUsers, onNavigateToReports, onNavigateToAdminReviews, onNavigateToLeaveManagement,
  onNavigateToProviderHistory, onNavigateToProviderReviews, onNavigateToProviderLeave,
  onGetHelp,
}: NotificationsPageProps) {
  const { theme, toggleTheme } = useTheme();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const userInitials = userName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "U";
  const unreadCount = notifications.filter((n) => !n.read).length;
  const groups = groupByDay(notifications);

  useEffect(() => {
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setNotifications(data as Notification[]);
        setLoading(false);
      });

    const channel = supabase
      .channel(`notifications-page-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => setNotifications((prev) => [payload.new as Notification, ...prev]))
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const markAllRead = async () => {
    await supabase.from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const renderSidebarNav = () => {
    if (userRole === "admin") return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip="Admin Dashboard"><LayoutDashboard /><span>Admin Dashboard</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToAssignBookings} tooltip="Manage Bookings"><ClipboardList /><span>Manage Bookings</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToManageUsers} tooltip="Manage Users"><Users /><span>Manage Users</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToReports} tooltip="Reports & Analytics"><BarChart3 /><span>Reports & Analytics</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToAdminReviews} tooltip="Reviews"><Star /><span>Reviews</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToLeaveManagement} tooltip="Leave Management"><CalendarOff /><span>Leave Management</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
    if (userRole === "serviceProvider") return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip="Dashboard"><LayoutDashboard /><span>Dashboard</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderHistory} tooltip="Job History"><History /><span>Job History</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderReviews} tooltip="Reviews"><Star /><span>Reviews</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onNavigateToProviderLeave} tooltip="My Leave"><CalendarOff /><span>My Leave</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
    // customer
    return (
      <>
        <SidebarMenuItem><SidebarMenuButton onClick={onBack} tooltip="Dashboard"><LayoutDashboard /><span>Dashboard</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onBookNow} tooltip="Book Now"><Car /><span>Book Now</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onViewHistory} tooltip="Booking History"><History /><span>Booking History</span></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton onClick={onViewReviews} tooltip="My Reviews"><Star /><span>My Reviews</span></SidebarMenuButton></SidebarMenuItem>
      </>
    );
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
                  <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{userInitials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-semibold">{userName}</span>
                  <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-1 rounded-md hover:bg-gray-100 shrink-0 outline-none group-data-[collapsible=icon]:hidden"><MoreVertical className="size-4" /></button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 rounded-lg" side="top" align="end" sideOffset={4}>
                    <div className="flex items-center gap-2 px-2 py-2">
                      <Avatar className="h-8 w-8 rounded-full shrink-0">
                        <AvatarFallback className="rounded-full bg-gray-900 text-white text-xs font-bold">{userInitials}</AvatarFallback>
                      </Avatar>
                      <div className="grid text-left text-sm leading-tight">
                        <span className="truncate font-semibold">{userName}</span>
                        <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onManageProfile}><Settings className="mr-2 h-4 w-4" />Settings</DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout} className="text-red-600 focus:text-red-600"><LogOut className="mr-2 h-4 w-4" />Log out</DropdownMenuItem>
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
            Back
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8 max-w-3xl mx-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
                <p className="text-gray-500 mt-1">{unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}</p>
              </div>
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors px-4 py-2 rounded-xl hover:bg-gray-100 border border-gray-200">
                  <CheckCheck className="w-4 h-4" /> Mark all read
                </button>
              )}
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-24">
                <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-800 rounded-full animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                <Bell className="w-14 h-14 mb-4 text-gray-200" />
                <p className="font-semibold text-gray-500 text-lg">No notifications yet</p>
                <p className="text-sm mt-1">We'll notify you when something happens.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {groups.map((group) => (
                  <div key={group.label}>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-1">{group.label}</p>
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-50">
                      {group.items.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markRead(n.id)}
                          className={`w-full text-left px-5 py-4 hover:bg-gray-50 transition-colors flex items-start gap-4 ${!n.read ? "bg-blue-50/30" : ""}`}
                        >
                          <span className="text-xl mt-0.5 shrink-0">{typeIcon(n.type)}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className={`text-sm text-gray-900 leading-snug ${!n.read ? "font-semibold" : "font-medium"}`}>{n.title}</p>
                              {!n.read && <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />}
                            </div>
                            <p className="text-sm text-gray-500 mt-1 leading-relaxed">{n.message}</p>
                            <p className="text-xs text-gray-400 mt-2">{formatTime(n.created_at)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
