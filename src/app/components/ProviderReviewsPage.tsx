import { useEffect, useState } from "react";
import {
  Star, LayoutDashboard, Settings, LogOut, MessageSquare, MoreVertical, History, CalendarOff,
  Moon, Sun, HelpCircle
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface ProviderReview {
  id: string;
  rating: number;
  comment: string | null;
  admin_reply: string | null;
  admin_reply_at: string | null;
  created_at: string;
  booking_id: string;
  bookings: {
    customer_name: string;
    service_name: string;
  } | null;
}

interface ProviderReviewsPageProps {
  onBack?: () => void;
  onLogout?: () => void;
  onManageProfile?: () => void;
  onNavigateToHistory?: () => void;
  onNavigateToLeave?: () => void;
  onGetHelp?: () => void;
}

export function ProviderReviewsPage({
  onBack,
  onLogout,
  onManageProfile,
  onNavigateToHistory,
  onNavigateToLeave,
  onGetHelp,
}: ProviderReviewsPageProps) {
  const { theme, toggleTheme } = useTheme();
  const [reviews, setReviews] = useState<ProviderReview[]>([]);
  const [providerName, setProviderName] = useState("");
  const [providerEmail, setProviderEmail] = useState("");
  const [ratingFilter, setRatingFilter] = useState<number | "all">("all");
  const [reviewSort, setReviewSort] = useState<"newest" | "oldest" | "highest" | "lowest">("newest");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", userData.user.id)
        .single();
      if (profile) {
        setProviderName(profile.full_name);
        setProviderEmail(profile.email || userData.user.email || "");
      }

      const emailToUse = profile?.email || userData.user.email || "";

      const { data: bookingRows } = await supabase
        .from("bookings")
        .select("id")
        .or(`assigned_provider_id.eq.${userData.user.id},assigned_to.ilike.${emailToUse}`);

      if (!bookingRows || bookingRows.length === 0) {
        setLoading(false);
        return;
      }

      const bookingIds = bookingRows.map((b: { id: string }) => b.id);

      const { data: reviewRows } = await supabase
        .from("reviews")
        .select("id, rating, comment, admin_reply, admin_reply_at, created_at, booking_id, bookings(customer_name, service_name)")
        .in("booking_id", bookingIds)
        .order("created_at", { ascending: false });

      if (reviewRows) setReviews(reviewRows as unknown as ProviderReview[]);
      setLoading(false);
    };
    load();
  }, []);

  const renderStars = (rating: number) =>
    [1, 2, 3, 4, 5].map((s) => (
      <Star key={s} className={`w-4 h-4 ${s <= Math.round(rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`} />
    ));

  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  const filteredReviews = reviews
    .filter((r) => ratingFilter === "all" || r.rating === ratingFilter)
    .sort((a, b) => {
      if (reviewSort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (reviewSort === "highest") return b.rating - a.rating;
      if (reviewSort === "lowest") return a.rating - b.rating;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const initials = providerName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "P";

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
              <SidebarMenuButton onClick={onBack} tooltip="Job Dashboard">
                <LayoutDashboard />
                <span>Job Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToHistory} tooltip="Job History">
                <History />
                <span>Job History</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="My Reviews" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white">
                <Star />
                <span>My Reviews</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onNavigateToLeave} tooltip="My Leave">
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
                  <span className="truncate font-semibold">{providerName || "Provider"}</span>
                  <span className="truncate text-xs text-muted-foreground">{providerEmail}</span>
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
                        <span className="truncate font-semibold">{providerName || "Provider"}</span>
                        <span className="truncate text-xs text-muted-foreground">{providerEmail}</span>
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

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-4xl mx-auto">

              {/* Page header */}
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-yellow-50 flex items-center justify-center shrink-0">
                  <Star className="w-6 h-6 text-yellow-500 fill-yellow-500" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">My Reviews</h1>
                  <p className="text-gray-500 text-sm mt-0.5">Customer feedback on your completed jobs</p>
                </div>
                {avgRating !== null && (
                  <div className="ml-auto flex items-center gap-2 px-4 py-2 bg-yellow-50 border border-yellow-100 rounded-2xl">
                    <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                    <span className="text-xl font-black text-yellow-600">{avgRating.toFixed(1)}</span>
                    <span className="text-sm text-gray-400">/ 5</span>
                  </div>
                )}
              </div>

              {loading ? (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-16 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-gray-900 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : reviews.length === 0 ? (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-16 text-center">
                  <MessageSquare className="w-14 h-14 text-gray-200 mx-auto mb-4" />
                  <p className="text-gray-500 font-semibold text-lg">No reviews yet</p>
                  <p className="text-sm text-gray-400 mt-1">Customer reviews will appear here once they rate your completed jobs</p>
                </div>
              ) : (
                <>
                  {/* Rating overview */}
                  <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6">
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-base font-bold text-gray-800">Rating Overview</h2>
                      <span className="text-xs text-gray-400">{reviews.length} review{reviews.length !== 1 ? "s" : ""} total</span>
                    </div>
                    <div className="flex flex-col md:flex-row gap-8">
                      <div className="flex flex-col items-center justify-center bg-yellow-50 rounded-2xl px-10 py-8 shrink-0">
                        <p className="text-6xl font-black text-yellow-500">{avgRating!.toFixed(1)}</p>
                        <div className="flex gap-0.5 my-2">{renderStars(avgRating!)}</div>
                        <p className="text-sm text-gray-400">{reviews.length} review{reviews.length !== 1 ? "s" : ""}</p>
                      </div>
                      <div className="flex-1 flex flex-col justify-center space-y-2.5">
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = reviews.filter((r) => r.rating === star).length;
                          const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                          return (
                            <div key={star} className="flex items-center gap-3">
                              <button
                                onClick={() => setRatingFilter(ratingFilter === star ? "all" : star)}
                                className={`flex items-center gap-0.5 text-xs font-bold w-8 shrink-0 transition-colors ${ratingFilter === star ? "text-yellow-500" : "text-gray-400 hover:text-yellow-500"}`}
                              >
                                {star}<Star className="w-3 h-3 fill-current" />
                              </button>
                              <div className="flex-1 bg-gray-100 rounded-full h-2.5">
                                <div className="bg-yellow-400 h-2.5 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-xs text-gray-400 w-10 text-right">{count}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Reviews feed */}
                  <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                    <div className="flex flex-col sm:flex-row gap-3 mb-6">
                      <div className="flex gap-1 flex-wrap">
                        {(["all", 5, 4, 3, 2, 1] as const).map((f) => (
                          <button
                            key={f}
                            onClick={() => setRatingFilter(f)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${ratingFilter === f ? "bg-yellow-400 text-white shadow-sm" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}
                          >
                            {f === "all" ? "All" : `${f}★`}
                          </button>
                        ))}
                      </div>
                      <div className="sm:ml-auto">
                        <select
                          value={reviewSort}
                          onChange={(e) => setReviewSort(e.target.value as typeof reviewSort)}
                          className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-gray-500"
                        >
                          <option value="newest">Newest</option>
                          <option value="oldest">Oldest</option>
                          <option value="highest">Highest &#9733;</option>
                          <option value="lowest">Lowest &#9733;</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-gray-800">
                        Reviews{ratingFilter !== "all" && <span className="text-yellow-500 ml-1">{ratingFilter}★</span>}
                      </h2>
                      <span className="text-xs text-gray-400">{filteredReviews.length} shown</span>
                    </div>

                    {filteredReviews.length === 0 ? (
                      <p className="text-center text-sm text-gray-400 py-10">No reviews match this filter.</p>
                    ) : (
                      <div className="space-y-4">
                        {filteredReviews.map((r) => (
                          <div key={r.id} className="border border-gray-100 rounded-2xl p-5 hover:shadow-sm transition-all">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-3">
                              <div>
                                <p className="font-bold text-gray-800 text-sm">{r.bookings?.customer_name ?? "Customer"}</p>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <div className="flex gap-0.5">{renderStars(r.rating)}</div>
                                  <span className="text-xs text-gray-400">{r.rating}/5</span>
                                </div>
                              </div>
                              <span className="text-xs text-gray-400 shrink-0">
                                {new Date(r.created_at).toLocaleDateString("en-MY", { year: "numeric", month: "short", day: "numeric" })}
                              </span>
                            </div>

                            {r.bookings?.service_name && (
                              <div className="mb-3">
                                <span className="text-xs px-2 py-1 bg-gray-50 text-gray-900 rounded-lg font-medium">{r.bookings.service_name}</span>
                              </div>
                            )}

                            {r.comment && (
                              <p className="text-sm text-gray-600 italic mb-3">"{r.comment}"</p>
                            )}

                            {r.admin_reply && (
                              <div className="ml-4 pl-4 border-l-2 border-gray-200 bg-gray-50 rounded-r-xl p-3">
                                <p className="text-xs font-bold text-gray-900 mb-1">Response from Admin</p>
                                <p className="text-sm text-gray-700">{r.admin_reply}</p>
                                {r.admin_reply_at && (
                                  <p className="text-xs text-gray-400 mt-1">{new Date(r.admin_reply_at).toLocaleDateString()}</p>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

            </div>
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
