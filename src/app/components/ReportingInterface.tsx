import { useEffect, useState } from "react";
import {
  TrendingUp, DollarSign, Calendar, MoreVertical,
  CheckCircle, BarChart3, LayoutDashboard, ClipboardList,
  Users, Settings, LogOut, Star, CalendarOff,
  HelpCircle, FileSpreadsheet, FileText, Package } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";
import { Card, CardHeader, CardTitle, CardDescription, CardAction, CardFooter } from "./ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import { Pie, PieChart, Cell, Label, Tooltip, Bar, BarChart, XAxis, YAxis } from "recharts";

interface Booking {
  id: string;
  bookingId: string;
  customerName: string;
  service: string;
  date: string;
  amount: number;
  travelFee?: number;
  status: "Pending" | "Confirmed" | "Assigned" | "En Route" | "In Progress" | "Completion Pending" | "Issue/Delayed" | "Completed" | "Cancelled";
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
  } | null;
}

interface ReportingInterfaceProps {
  bookings?: Booking[];
  onBack?: () => void;
  onLogout?: () => void;
  onManageProfile?: () => void;
  onNavigateToAssignBookings?: () => void;
  onNavigateToManageUsers?: () => void;
  onNavigateToReviews?: () => void;
  onNavigateToLeaveManagement?: () => void;
  onNavigateToServicePackages?: () => void;
  onGetHelp?: () => void;
}

export function ReportingInterface({
  bookings,
  onBack,
  onLogout,
  onManageProfile,
  onNavigateToAssignBookings,
  onNavigateToManageUsers,
  onNavigateToReviews,
  onNavigateToLeaveManagement,
  onNavigateToServicePackages,
  onGetHelp,
}: ReportingInterfaceProps) {
  useTheme();
  const [localBookings, setLocalBookings] = useState<Booking[]>([]);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");

  useEffect(() => {
    if (!bookings) {
      supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false })
        .then(({ data, error }) => {
          if (!error && data) {
            setLocalBookings(data.map((row: any) => ({
              id: row.id,
              bookingId: row.booking_id,
              customerName: row.customer_name,
              service: row.service_name,
              date: row.scheduled_date,
              amount: Number(row.amount),
              travelFee: row.travel_fee ? Number(row.travel_fee) : undefined,
              status: row.status,
              aiAnalysis: row.ai_dirt_level ? { dirtLevel: row.ai_dirt_level } : null,
            })));
          }
        });
    }
  }, [bookings]);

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

  const activeBookings = bookings ?? localBookings;

  const filteredBookings = activeBookings.filter((booking) => {
    const matchesDate =
      (!dateRange.start || booking.date >= dateRange.start) &&
      (!dateRange.end || booking.date <= dateRange.end);
    const matchesService = serviceFilter === "all" || booking.service === serviceFilter;
    return matchesDate && matchesService;
  });

  const totalBookings = filteredBookings.length;
  const completedBookings = filteredBookings.filter((b) => b.status === "Completed").length;
  const getBookingTotal = (booking: Booking) => booking.amount + (booking.travelFee || 0);
  const totalRevenue = filteredBookings
    .filter((b) => b.status === "Completed")
    .reduce((sum, b) => sum + getBookingTotal(b), 0);
  const avgBookingValue = completedBookings > 0 ? totalRevenue / completedBookings : 0;

  const serviceBreakdown = filteredBookings.reduce((acc, booking) => {
    acc[booking.service] = (acc[booking.service] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const statusBreakdown = filteredBookings.reduce((acc, booking) => {
    acc[booking.status] = (acc[booking.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const monthlyData = filteredBookings.reduce((acc, booking) => {
    const month = booking.date.split("T")[0] || booking.date;
    if (!acc[month]) acc[month] = { count: 0, revenue: 0 };
    acc[month].count += 1;
    if (booking.status === "Completed") acc[month].revenue += getBookingTotal(booking);
    return acc;
  }, {} as Record<string, { count: number; revenue: number }>);

  const exportCSV = () => {
    const rows: string[][] = [];
    rows.push(["Das Auto Spa - Reports & Analytics Export"]);
    rows.push([`Generated: ${new Date().toLocaleString("en-MY")}`]);
    if (dateRange.start || dateRange.end)
      rows.push([`Date Range: ${dateRange.start || "All"} to ${dateRange.end || "All"}`]);
    if (serviceFilter !== "all") rows.push([`Service Filter: ${serviceFilter}`]);
    rows.push([]);

    rows.push(["Summary"]);
    rows.push(["Total Bookings", "Completed", "Total Revenue (RM)", "Avg Booking Value (RM)"]);
    rows.push([totalBookings.toString(), completedBookings.toString(), totalRevenue.toFixed(2), avgBookingValue.toFixed(2)]);
    rows.push([]);

    rows.push(["Service Distribution"]);
    rows.push(["Service", "Count", "Percentage"]);
    Object.entries(serviceBreakdown).forEach(([s, c]) =>
      rows.push([s, c.toString(), `${totalBookings > 0 ? ((c / totalBookings) * 100).toFixed(1) : 0}%`])
    );
    rows.push([]);

    rows.push(["Status Breakdown"]);
    rows.push(["Status", "Count"]);
    Object.entries(statusBreakdown).forEach(([s, c]) => rows.push([s, c.toString()]));
    rows.push([]);

    rows.push(["Operational Trends"]);
    rows.push(["Date Period", "Total Orders", "Total Revenue (RM)", "Avg Value (RM)"]);
    Object.entries(monthlyData).forEach(([month, data]) =>
      rows.push([month, data.count.toString(), data.revenue.toFixed(2), data.count > 0 ? (data.revenue / data.count).toFixed(2) : "0.00"])
    );
    rows.push([]);

    rows.push(["Booking Details"]);
    rows.push(["Booking ID", "Customer Name", "Service", "Date", "Amount (RM)", "Travel Fee (RM)", "Total (RM)", "Status"]);
    filteredBookings.forEach((b) =>
      rows.push([b.bookingId || b.id, b.customerName, b.service, b.date, b.amount.toFixed(2), (b.travelFee || 0).toFixed(2), getBookingTotal(b).toFixed(2), b.status])
    );

    const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `das-auto-spa-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const dateStr = new Date().toLocaleString("en-MY", { dateStyle: "long", timeStyle: "short" });
    const filterInfo = [
      dateRange.start || dateRange.end ? `Date: ${dateRange.start || "All"} – ${dateRange.end || "All"}` : null,
      serviceFilter !== "all" ? `Service: ${serviceFilter}` : null,
    ].filter(Boolean).join(" | ");

    const serviceRows = Object.entries(serviceBreakdown).map(([s, c]) =>
      `<tr><td>${s}</td><td>${c}</td><td>${totalBookings > 0 ? ((c / totalBookings) * 100).toFixed(1) : 0}%</td></tr>`
    ).join("") || `<tr><td colspan="3" style="text-align:center;color:#9ca3af">No data</td></tr>`;

    const statusRows = Object.entries(statusBreakdown).map(([s, c]) =>
      `<tr><td>${s}</td><td>${c}</td></tr>`
    ).join("") || `<tr><td colspan="2" style="text-align:center;color:#9ca3af">No data</td></tr>`;

    const monthRows = Object.entries(monthlyData).map(([month, data]) =>
      `<tr><td>${month}</td><td>${data.count}</td><td>RM ${data.revenue.toFixed(2)}</td><td>RM ${data.count > 0 ? (data.revenue / data.count).toFixed(2) : "0.00"}</td></tr>`
    ).join("") || `<tr><td colspan="4" style="text-align:center;color:#9ca3af">No data</td></tr>`;

    const bookingRows = filteredBookings.map((b) =>
      `<tr><td>${b.bookingId || b.id}</td><td>${b.customerName}</td><td>${b.service}</td><td>${b.date}</td><td>RM ${getBookingTotal(b).toFixed(2)}</td><td>${b.status}</td></tr>`
    ).join("") || `<tr><td colspan="6" style="text-align:center;color:#9ca3af">No bookings</td></tr>`;

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Das Auto Spa - Report</title><style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111;padding:32px;font-size:12px}
      .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:2px solid #111}
      .header h1{font-size:22px;font-weight:800}.header .sub{color:#6b7280;font-size:11px;margin-top:2px}
      .header .meta{text-align:right;font-size:11px;color:#6b7280}
      .section{margin-bottom:24px}.section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#9ca3af;margin-bottom:8px}
      .summary-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
      .summary-card{border:1px solid #e5e7eb;border-radius:10px;padding:12px 16px}
      .summary-card .label{font-size:10px;color:#9ca3af;font-weight:600;text-transform:uppercase}
      .summary-card .value{font-size:20px;font-weight:800;margin-top:2px}
      table{width:100%;border-collapse:collapse}
      th{text-align:left;padding:8px 12px;background:#f9fafb;font-size:10px;text-transform:uppercase;font-weight:700;color:#9ca3af;border-bottom:1px solid #e5e7eb}
      td{padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:11px;color:#374151}
      tr:last-child td{border-bottom:none}.table-wrap{border:1px solid #e5e7eb;border-radius:10px;overflow:hidden}
      .two-col{display:grid;grid-template-columns:1fr 1fr;gap:16px}
      @media print{body{padding:0}}
    </style></head><body>
      <div class="header">
        <div><h1>Das Auto Spa</h1><div class="sub">Reports &amp; Analytics</div></div>
        <div class="meta"><div>Generated: ${dateStr}</div>${filterInfo ? `<div style="margin-top:4px">${filterInfo}</div>` : ""}</div>
      </div>
      <div class="section">
        <div class="section-title">Summary</div>
        <div class="summary-grid">
          <div class="summary-card"><div class="label">Total Bookings</div><div class="value">${totalBookings}</div></div>
          <div class="summary-card"><div class="label">Completed</div><div class="value">${completedBookings}</div></div>
          <div class="summary-card"><div class="label">Total Revenue</div><div class="value">RM ${totalRevenue.toFixed(2)}</div></div>
          <div class="summary-card"><div class="label">Avg. Booking</div><div class="value">RM ${avgBookingValue.toFixed(0)}</div></div>
        </div>
      </div>
      <div class="two-col">
        <div class="section">
          <div class="section-title">Service Distribution</div>
          <div class="table-wrap"><table><thead><tr><th>Service</th><th>Count</th><th>%</th></tr></thead><tbody>${serviceRows}</tbody></table></div>
        </div>
        <div class="section">
          <div class="section-title">Status Breakdown</div>
          <div class="table-wrap"><table><thead><tr><th>Status</th><th>Count</th></tr></thead><tbody>${statusRows}</tbody></table></div>
        </div>
      </div>
      <div class="section">
        <div class="section-title">Operational Trends</div>
        <div class="table-wrap"><table><thead><tr><th>Date Period</th><th>Total Orders</th><th>Total Revenue</th><th>Avg. Value</th></tr></thead><tbody>${monthRows}</tbody></table></div>
      </div>
      <div class="section">
        <div class="section-title">Booking Details (${filteredBookings.length})</div>
        <div class="table-wrap"><table><thead><tr><th>Booking ID</th><th>Customer</th><th>Service</th><th>Date</th><th>Total</th><th>Status</th></tr></thead><tbody>${bookingRows}</tbody></table></div>
      </div>
    </body></html>`;

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  const handleExport = (format: "pdf" | "csv") => {
    if (format === "csv") exportCSV();
    else exportPDF();
  };

  const adminInitials = adminName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "AD";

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
              <SidebarMenuButton onClick={onNavigateToManageUsers} tooltip="Manage Users">
                <Users />
                <span>Manage Users</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Reports & Analytics" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white">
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

        {/* SCROLLABLE CONTENT */}
        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-gray-800 mb-1">Reports & Analytics</h1>
                  <p className="text-gray-500">Business insights and performance metrics</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleExport("csv")} className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 font-medium transition-all">
                    <FileSpreadsheet className="w-4 h-4" /> Export CSV
                  </button>
                  <button onClick={() => handleExport("pdf")} className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 font-medium transition-all">
                    <FileText className="w-4 h-4" /> Export PDF
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-6">
                <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Data Filters</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">Start Date</label>
                    <input type="date" value={dateRange.start} onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">End Date</label>
                    <input type="date" value={dateRange.end} onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">Service Type</label>
                    <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-gray-500">
                      <option value="all">All Services</option>
                      <option value="Basic Wash">Basic Wash</option>
                      <option value="Premium Wash">Premium Wash</option>
                      <option value="Interior Cleaning">Interior Cleaning</option>
                      <option value="Full Package">Full Package</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Total Bookings</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{totalBookings}</CardTitle>
                    <CardAction><Calendar className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">All recorded bookings</CardFooter>
                </Card>
                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Completed</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{completedBookings}</CardTitle>
                    <CardAction><CheckCircle className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">Successfully delivered</CardFooter>
                </Card>
                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Total Revenue</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">RM {totalRevenue}</CardTitle>
                    <CardAction><DollarSign className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">From completed bookings</CardFooter>
                </Card>
                <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs">
                  <CardHeader>
                    <CardDescription>Avg. Booking</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">RM {avgBookingValue.toFixed(0)}</CardTitle>
                    <CardAction><TrendingUp className="w-5 h-5 text-muted-foreground" /></CardAction>
                  </CardHeader>
                  <CardFooter className="text-sm text-muted-foreground">Average per booking</CardFooter>
                </Card>
              </div>

              {/* Charts Section */}
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                {/* SERVICE DISTRIBUTION — Donut Pie Chart */}
                <ServiceDistributionChart serviceBreakdown={serviceBreakdown} totalBookings={totalBookings} />

                {/* STATUS BREAKDOWN — Horizontal Bar Chart */}
                <StatusBreakdownChart statusBreakdown={statusBreakdown} totalBookings={totalBookings} />
              </div>

              {/* Monthly Trend Table */}
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-8 border-b border-gray-50 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-purple-600" />
                  <h2 className="text-lg font-bold text-gray-800">Operational Trends</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50 text-gray-400 text-xs uppercase font-bold">
                      <tr>
                        <th className="px-8 py-4">Date Period</th>
                        <th className="px-8 py-4">Total Orders</th>
                        <th className="px-8 py-4">Total Revenue</th>
                        <th className="px-8 py-4">Avg. Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {Object.entries(monthlyData).length === 0 ? (
                        <tr><td colSpan={4} className="px-8 py-12 text-center text-gray-400 font-medium">No data found for this period</td></tr>
                      ) : (
                        Object.entries(monthlyData).map(([month, data]) => (
                          <tr key={month} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-8 py-4 text-sm font-bold text-gray-800">{month}</td>
                            <td className="px-8 py-4 text-sm font-medium text-gray-600">{data.count}</td>
                            <td className="px-8 py-4 text-sm font-bold text-green-600">RM {data.revenue}</td>
                            <td className="px-8 py-4 text-sm text-gray-400">RM {data.count > 0 ? (data.revenue / data.count).toFixed(2) : "0.00"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Reviews moved to dedicated AdminReviewsPage */}
              <div className="mt-6 bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex items-center gap-4">
                <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                <p className="text-sm text-gray-600">Customer reviews and ratings have moved to the <strong>Reviews</strong> page.</p>
                <button onClick={onNavigateToReviews} className="ml-auto px-4 py-2 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-all shrink-0">
                  Go to Reviews
                </button>
              </div>

            </div>
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

const PIE_COLORS = ["#030213", "#4b5563", "#6b7280", "#9ca3af", "#d1d5db"];

function ServiceDistributionChart({
  serviceBreakdown,
  totalBookings,
}: {
  serviceBreakdown: Record<string, number>;
  totalBookings: number;
}) {
  const entries = Object.entries(serviceBreakdown);
  const chartData = entries.map(([service, count], i) => ({
    service,
    count,
    fill: PIE_COLORS[i % PIE_COLORS.length],
  }));

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex flex-col">
      <div className="flex items-center gap-2 mb-4 shrink-0">
        <BarChart3 className="w-5 h-5 text-gray-900" />
        <h2 className="text-lg font-bold text-gray-800">Service Distribution</h2>
      </div>
      {chartData.length === 0 ? (
        <p className="text-center text-sm text-gray-400 py-10">No data available</p>
      ) : (
        <>
          <div className="flex justify-center">
            <PieChart width={220} height={220}>
              <Tooltip formatter={(value, name) => [value, name]} />
              <Pie data={chartData} dataKey="count" nameKey="service" innerRadius={60} outerRadius={100} strokeWidth={4}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                          <tspan x={viewBox.cx} y={(viewBox.cy || 0) - 8} fontSize={24} fontWeight="bold" fill="#111">
                            {totalBookings}
                          </tspan>
                          <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 14} fontSize={11} fill="#9ca3af">
                            Total
                          </tspan>
                        </text>
                      );
                    }
                  }}
                />
              </Pie>
            </PieChart>
          </div>
          <div className="mt-4 space-y-1.5">
            {chartData.map((d) => {
              const pct = totalBookings > 0 ? ((d.count / totalBookings) * 100).toFixed(0) : "0";
              return (
                <div key={d.service} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.fill }} />
                    <span className="text-gray-600">{d.service}</span>
                  </div>
                  <span className="font-semibold text-gray-900">{d.count} ({pct}%)</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  "Completed": "#030213",
  "Confirmed": "#4b5563",
  "Assigned": "#6b7280",
  "In Progress": "#374151",
  "En Route": "#1f2937",
  "Completion Pending": "#9ca3af",
  "Cancelled": "#ef4444",
  "Issue/Delayed": "#f97316",
  "Pending": "#d1d5db",
};

function StatusBreakdownChart({
  statusBreakdown,
  totalBookings: _totalBookings,
}: {
  statusBreakdown: Record<string, number>;
  totalBookings: number;
}) {
  const entries = Object.entries(statusBreakdown);
  const chartData = entries.map(([status, count]) => ({
    status,
    count,
    fill: STATUS_COLORS[status] ?? "#6b7280",
  }));
  const chartConfig = { count: { label: "Bookings" } };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex flex-col">
      <div className="flex items-center gap-2 mb-4 shrink-0">
        <BarChart3 className="w-5 h-5 text-gray-900" />
        <h2 className="text-lg font-bold text-gray-800">Status Breakdown</h2>
      </div>
      {chartData.length === 0 ? (
        <p className="text-center text-sm text-gray-400 py-10">No data available</p>
      ) : (
        <ChartContainer config={chartConfig} className="flex-1 min-h-[180px] w-full">
          <BarChart
            accessibilityLayer
            data={chartData}
            layout="vertical"
            margin={{ left: 0, right: 40, top: 4, bottom: 4 }}
          >
            <YAxis
              dataKey="status"
              type="category"
              tickLine={false}
              tickMargin={8}
              axisLine={false}
              width={145}
              tick={{ fontSize: 11, fill: "#6b7280" }}
            />
            <XAxis dataKey="count" type="number" hide />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <Bar dataKey="count" radius={4} barSize={18} />
          </BarChart>
        </ChartContainer>
      )}
    </div>
  );
}
