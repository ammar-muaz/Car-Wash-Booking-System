import { useEffect, useState } from "react";
import { Calendar, MapPin, Car, History, Settings, LogOut, MoreVertical, LayoutDashboard, Star, Clock, X, Moon, Sun, HelpCircle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { timeSlots } from "../data/bookingOptions";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface Booking {
  id: string;
  bookingId: string;
  service: string;
  date: string;
  timeSlot: string;
  address: string;
  carDetails: string;
  amount: number;
  status: "Pending" | "Confirmed" | "Assigned" | "En Route" | "In Progress" | "Completion Pending" | "Issue/Delayed" | "Completed" | "Cancelled";
  paymentStatus: string;
  proofOfCompletion?: string;
}

interface BookingRow {
  id: string;
  booking_id: string;
  service_name: string;
  scheduled_date: string;
  time_slot: string;
  address: string;
  car_details: string;
  amount: number;
  status: Booking["status"];
  payment_status: string | null;
  proof_of_completion_url: string | null;
  created_at: string;
}

interface BookingHistoryScreenProps {
  bookings?: Booking[];
  userName?: string;
  onBack?: () => void;
  onBookNow?: () => void;
  onManageProfile?: () => void;
  onLogout?: () => void;
  onCancelBooking?: (id: string) => void;
  onRescheduleBooking?: (id: string, date: string, timeSlot: string) => void;
  onViewReviews?: () => void;
  onGetHelp?: () => void;
}

export function BookingHistoryScreen({
  bookings,
  userName,
  onBack,
  onBookNow,
  onManageProfile,
  onLogout,
  onCancelBooking,
  onRescheduleBooking,
  onViewReviews,
  onGetHelp,
}: BookingHistoryScreenProps) {
  const { theme, toggleTheme } = useTheme();
  const [localBookings, setLocalBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [localName, setLocalName] = useState(userName || "");
  const [localEmail, setLocalEmail] = useState("");

  useEffect(() => {
    const fetchEmail = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase.from("profiles").select("email").eq("id", userData.user.id).single();
      setLocalEmail(data?.email || userData.user.email || "");
    };
    fetchEmail();
  }, []);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTimeSlot, setRescheduleTimeSlot] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

  // Rating state
  const [ratingTarget, setRatingTarget] = useState<Booking | null>(null);
  const [ratingValue, setRatingValue] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratedBookingIds, setRatedBookingIds] = useState<Set<string>>(new Set());
  const [reviewDataByBookingId, setReviewDataByBookingId] = useState<Record<string, { rating: number; comment: string | null; admin_reply: string | null }>>({});

  // Filter state
  const [filterDate, setFilterDate] = useState("");

  // Cancel confirmation state
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);

  const mapBooking = (row: BookingRow): Booking => ({
    id: row.id,
    bookingId: row.booking_id,
    service: row.service_name,
    date: row.scheduled_date,
    timeSlot: row.time_slot,
    address: row.address,
    carDetails: row.car_details,
    amount: Number(row.amount),
    status: row.status,
    paymentStatus: row.payment_status || "",
    proofOfCompletion: row.proof_of_completion_url || undefined,
  });

  useEffect(() => {
    const loadProfile = async () => {
      if (userName) {
        setLocalName(userName);
      } else {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { data } = await supabase.from("profiles").select("full_name, email").eq("id", userData.user.id).single();
          if (data?.full_name) setLocalName(data.full_name);
          setLocalEmail(data?.email || userData.user.email || "");
        }
      }
    };

    const loadBookingsData = async () => {
      if (bookings) return;
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) { setLoading(false); return; }
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (!error && data) {
        setLocalBookings(data.map((row: BookingRow) => mapBooking(row)));
      }
      setLoading(false);
    };

    const loadReviews = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase
        .from("reviews")
        .select("booking_id, rating, comment, admin_reply")
        .eq("user_id", userData.user.id);
      if (data) {
        const ids = new Set<string>();
        const map: Record<string, { rating: number; comment: string | null; admin_reply: string | null }> = {};
        data.forEach((r: { booking_id: string; rating: number; comment: string | null; admin_reply: string | null }) => {
          ids.add(r.booking_id);
          map[r.booking_id] = { rating: r.rating, comment: r.comment, admin_reply: r.admin_reply };
        });
        setRatedBookingIds(ids);
        setReviewDataByBookingId(map);

        // Mark all admin-replied reviews as seen so the dot clears on the dashboard
        const repliedIds = data
          .filter((r) => r.admin_reply)
          .map((r) => r.booking_id);
        if (repliedIds.length > 0) {
          const key = `das_seen_replies_${userData.user.id}`;
          const seen: string[] = JSON.parse(localStorage.getItem(key) || "[]");
          localStorage.setItem(key, JSON.stringify(Array.from(new Set([...seen, ...repliedIds]))));
        }
      }
    };

    loadProfile();
    loadBookingsData();
    loadReviews();
  }, [bookings, userName]);

  const activeBookings = bookings ?? localBookings;
  const initials = localName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
  const sortedBookings = [...activeBookings]
    .filter((b) => !filterDate || b.date === filterDate)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const minRescheduleDate = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const reschedulableStatuses: Booking["status"][] = ["Pending", "Confirmed", "Assigned"];

  const getStatusColor = (status: Booking["status"]) => {
    switch (status) {
      case "Completed": return "bg-green-100 text-green-700";
      case "Confirmed": case "Assigned": return "bg-gray-100 text-gray-900";
      case "En Route": return "bg-purple-100 text-purple-700";
      case "In Progress": return "bg-yellow-100 text-yellow-700";
      case "Completion Pending": return "bg-teal-100 text-teal-700";
      case "Issue/Delayed": case "Cancelled": return "bg-red-100 text-red-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTimeSlot) return;
    setRescheduling(true);
    const { error } = await supabase
      .from("bookings")
      .update({ scheduled_date: rescheduleDate, time_slot: rescheduleTimeSlot })
      .eq("id", rescheduleTarget.id);
    if (!error) {
      setLocalBookings((prev) =>
        prev.map((b) =>
          b.id === rescheduleTarget.id
            ? { ...b, date: rescheduleDate, timeSlot: rescheduleTimeSlot }
            : b
        )
      );
      onRescheduleBooking?.(rescheduleTarget.id, rescheduleDate, rescheduleTimeSlot);
      setRescheduleTarget(null);
    }
    setRescheduling(false);
  };

  const handleSubmitRating = async () => {
    if (!ratingTarget || ratingValue === 0) return;
    setSubmittingRating(true);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { setSubmittingRating(false); return; }
    const { error } = await supabase.from("reviews").insert({
      booking_id: ratingTarget.id,
      user_id: userData.user.id,
      rating: ratingValue,
      comment: ratingComment.trim() || null,
    });
    if (!error) {
      setRatedBookingIds((prev) => new Set([...prev, ratingTarget.id]));
      setReviewDataByBookingId((prev) => ({
        ...prev,
        [ratingTarget.id]: { rating: ratingValue, comment: ratingComment.trim() || null, admin_reply: null },
      }));
      setRatingTarget(null);
    }
    setSubmittingRating(false);
  };

  const handleCancelConfirmed = (id: string) => {
    setCancelConfirmId(null);
    onCancelBooking?.(id);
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
                  <span className="truncate text-xs text-muted-foreground">Customer Portal</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="gap-1 px-2">
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onBack} tooltip="Dashboard">
                <LayoutDashboard />
                <span>Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onBookNow} tooltip="Book a Car Wash">
                <Car />
                <span>Book a Car Wash</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Booking History" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white">
                <History />
                <span>Booking History</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onViewReviews} tooltip="My Reviews">
                <Star />
                <span>My Reviews</span>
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
                  <span className="truncate font-semibold">{localName || "Customer"}</span>
                  <span className="truncate text-xs text-muted-foreground">{localEmail}</span>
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
                        <span className="truncate font-semibold">{localName || "Customer"}</span>
                        <span className="truncate text-xs text-muted-foreground">{localEmail}</span>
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

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-5xl mx-auto">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-4">
              <h1 className="text-2xl font-bold text-gray-800 mb-1">Booking History</h1>
              <p className="text-gray-500">View and manage your past and upcoming bookings</p>
            </div>

            <div className="flex items-center justify-end gap-2 mb-4">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-300 transition-all"
              />
              {filterDate && (
                <button
                  onClick={() => setFilterDate("")}
                  className="px-3 py-2 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl bg-white shadow-sm hover:bg-gray-50 transition-all"
                >
                  Clear
                </button>
              )}
            </div>

            {sortedBookings.length === 0 ? (
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-12 text-center">
                <Car className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">
                  {loading ? "Loading bookings..." : filterDate ? "No bookings on this date" : "No bookings yet"}
                </p>
                <p className="text-sm text-gray-400">{loading || filterDate ? "" : "Your car wash journey starts here!"}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {sortedBookings.map((booking) => (
                  <div key={booking.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md transition-all">
                    <div className="flex flex-col md:flex-row md:items-start justify-between mb-6 gap-4">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-bold text-gray-800">{booking.service}</h3>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(booking.status)}`}>{booking.status}</span>
                        </div>
                        <p className="text-sm font-mono text-gray-400">ID: {booking.bookingId}</p>
                      </div>
                      <div className="flex items-center justify-between md:justify-end gap-4">
                        <span className="text-2xl font-bold text-gray-900">RM {booking.amount}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                      <div className="flex items-start gap-3">
                        <Calendar className="w-5 h-5 text-gray-700 shrink-0" />
                        <div>
                          <p className="text-xs text-gray-400 font-semibold uppercase">Schedule</p>
                          <p className="text-sm text-gray-700 font-medium">{booking.date}</p>
                          <p className="text-xs text-gray-500">{booking.timeSlot}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <MapPin className="w-5 h-5 text-red-500 shrink-0" />
                        <div>
                          <p className="text-xs text-gray-400 font-semibold uppercase">Location</p>
                          <p className="text-sm text-gray-700 font-medium">{booking.address}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Car className="w-5 h-5 text-indigo-500 shrink-0" />
                        <div>
                          <p className="text-xs text-gray-400 font-semibold uppercase">Vehicle</p>
                          <p className="text-sm text-gray-700 font-medium">{booking.carDetails}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-5 h-5 flex items-center justify-center shrink-0">
                          <div className={`w-2.5 h-2.5 rounded-full ${booking.paymentStatus === "Paid" ? "bg-green-500" : "bg-yellow-500"}`} />
                        </div>
                        <div>
                          <p className="text-xs text-gray-400 font-semibold uppercase">Payment</p>
                          <p className="text-sm text-gray-700 font-medium">{booking.paymentStatus || "Unpaid"}</p>
                        </div>
                      </div>
                    </div>

                    {/* Proof of completion photo */}
                    {booking.proofOfCompletion && (
                      <div className="mt-6 pt-4 border-t border-gray-100">
                        <p className="text-xs text-gray-400 font-semibold uppercase mb-3">Proof of Completion</p>
                        <img
                          src={booking.proofOfCompletion}
                          alt="Proof of completion"
                          className="w-full max-w-sm rounded-xl border border-gray-100 object-cover"
                        />
                      </div>
                    )}

                    {/* Action buttons */}
                    {reschedulableStatuses.includes(booking.status) && (
                      <div className="flex flex-wrap gap-3 mt-6 pt-4 border-t border-gray-100">
                        <button
                          onClick={() => {
                            setRescheduleTarget(booking);
                            setRescheduleDate(booking.date);
                            setRescheduleTimeSlot(booking.timeSlot);
                          }}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-50 text-gray-900 text-sm font-semibold hover:bg-gray-100 transition-all"
                        >
                          <Clock className="w-4 h-4" />
                          Reschedule
                        </button>
                        <button
                          onClick={() => setCancelConfirmId(booking.id)}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 transition-all"
                        >
                          <X className="w-4 h-4" />
                          Cancel
                        </button>
                      </div>
                    )}

                    {booking.status === "Completed" && !ratedBookingIds.has(booking.id) && (
                      <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                        <button
                          onClick={() => {
                            setRatingTarget(booking);
                            setRatingValue(0);
                            setRatingComment("");
                          }}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-50 text-yellow-600 text-sm font-semibold hover:bg-yellow-100 transition-all"
                        >
                          <Star className="w-4 h-4" />
                          Rate this wash
                        </button>
                      </div>
                    )}

                    {booking.status === "Completed" && ratedBookingIds.has(booking.id) && (
                      <div className="mt-6 pt-4 border-t border-gray-100">
                        <span className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 text-green-600 text-sm font-semibold w-fit">
                          <Star className="w-4 h-4 fill-green-500" />
                          Reviewed
                        </span>
                        {reviewDataByBookingId[booking.id]?.admin_reply && (
                          <div className="mt-3 ml-2 pl-4 border-l-2 border-gray-200 bg-gray-50 rounded-r-xl p-3">
                            <p className="text-xs font-bold text-gray-900 mb-1">Owner's Reply</p>
                            <p className="text-sm text-blue-800">{reviewDataByBookingId[booking.id].admin_reply}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </SidebarInset>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
            <h2 className="text-xl font-bold text-gray-800 mb-1">Reschedule Booking</h2>
            <p className="text-sm text-gray-500 mb-6">ID: {rescheduleTarget.bookingId} &middot; {rescheduleTarget.service}</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">New Date</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  min={minRescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">New Time Slot</label>
                <select
                  value={rescheduleTimeSlot}
                  onChange={(e) => setRescheduleTimeSlot(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all"
                >
                  <option value="">Select a time slot</option>
                  {timeSlots.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setRescheduleTarget(null)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                disabled={!rescheduleDate || !rescheduleTimeSlot || rescheduling}
                onClick={handleReschedule}
                className="flex-1 py-3 rounded-xl bg-gray-900 text-white font-semibold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                {rescheduling ? "Rescheduling..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {ratingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
            <h2 className="text-xl font-bold text-gray-800 mb-1">Rate Your Experience</h2>
            <p className="text-sm text-gray-500 mb-6">{ratingTarget.service} &middot; {ratingTarget.bookingId}</p>
            <div className="flex gap-2 justify-center mb-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className="focus:outline-none transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-10 h-10 transition-all ${star <= ratingValue ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`}
                  />
                </button>
              ))}
            </div>
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Comments <span className="text-gray-400 font-normal">(Optional)</span></label>
              <textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="Tell us about your experience..."
                rows={3}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all resize-none"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setRatingTarget(null)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition-all"
              >
                Skip
              </button>
              <button
                disabled={ratingValue === 0 || submittingRating}
                onClick={handleSubmitRating}
                className="flex-1 py-3 rounded-xl bg-gray-900 text-white font-semibold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                {submittingRating ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelConfirmId && (() => {
        const booking = activeBookings.find((b) => b.id === cancelConfirmId);
        if (!booking) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
              <div className="flex items-center justify-center w-14 h-14 rounded-full bg-red-100 mx-auto mb-5">
                <X className="w-7 h-7 text-red-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-800 text-center mb-2">Cancel Booking?</h2>
              <p className="text-sm text-gray-500 text-center mb-1">{booking.service}</p>
              <p className="text-sm font-mono text-gray-400 text-center mb-6">ID: {booking.bookingId}</p>
              <p className="text-sm text-gray-600 text-center mb-8">
                This action cannot be undone. Your booking will be permanently cancelled.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setCancelConfirmId(null)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition-all"
                >
                  Keep Booking
                </button>
                <button
                  onClick={() => handleCancelConfirmed(cancelConfirmId)}
                  className="flex-1 py-3 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-all"
                >
                  Yes, Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </SidebarProvider>
  );
}
