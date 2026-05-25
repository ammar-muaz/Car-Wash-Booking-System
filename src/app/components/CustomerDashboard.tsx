import { useEffect, useState } from "react";
import {
  Car, History, Sparkles, UserCog, LogOut, MoreVertical,
  LayoutDashboard, ShieldCheck, Settings, Clock, Mail, Phone, MapPin, Calendar, CheckCircle, Star,
  Moon, Sun, HelpCircle} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "./ui/card";
import { NotificationBell } from "./NotificationBell";

interface CustomerDashboardProps {
  userId?: string;
  userName?: string;
  onBookNow?: () => void;
  onViewHistory?: () => void;
  onManageProfile?: () => void;
  onLogout?: () => void;
  onDashboard?: () => void;
  onViewReviews?: () => void;
  onGetHelp?: () => void;
}

const ICON_CYCLE = [Car, Sparkles, ShieldCheck, Star, Clock];
const SERVICE_ICON_MAP: Record<string, React.ElementType> = {
  "Basic Wash": Car,
  "Premium Wash": Sparkles,
  "Interior Cleaning": ShieldCheck,
  "Full Package": Star,
};

const FALLBACK_SERVICES = [
  { id: "basic", name: "Basic Wash", description: "Exterior hand wash and dry", duration: "30 mins", price: 20, icon: Car },
  { id: "premium", name: "Premium Wash", description: "Exterior + interior cleaning", duration: "60 mins", price: 45, icon: Sparkles },
  { id: "interior", name: "Interior Cleaning", description: "Deep interior cleaning and vacuum", duration: "45 mins", price: 35, icon: ShieldCheck },
  { id: "full", name: "Full Package", description: "Complete detailing service", duration: "90 mins", price: 80, icon: Star },
];

export function CustomerDashboard({
  userId,
  userName,
  onBookNow,
  onViewHistory,
  onManageProfile,
  onLogout,
  onDashboard,
  onViewReviews,
  onGetHelp,
}: CustomerDashboardProps) {
  const { theme, toggleTheme } = useTheme();
  const [localName, setLocalName] = useState(userName || "");
  const [localEmail, setLocalEmail] = useState("");
  const [activeNav, setActiveNav] = useState<"home" | "book" | "history">("home");
  const [dashboardServices, setDashboardServices] = useState(FALLBACK_SERVICES);

  useEffect(() => {
    supabase.from("services").select("id, name, description, duration, price").eq("is_active", true).order("created_at", { ascending: true }).then(({ data, error }) => {
      if (!error && data && data.length > 0) {
        setDashboardServices(data.map((row: any, i: number) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          duration: row.duration,
          price: Number(row.price),
          icon: SERVICE_ICON_MAP[row.name] ?? ICON_CYCLE[i % ICON_CYCLE.length],
        })));
      }
    });
  }, []);

  useEffect(() => {
    const fetchEmail = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase.from("profiles").select("email").eq("id", userData.user.id).single();
      setLocalEmail(data?.email || userData.user.email || "");
    };
    fetchEmail();
  }, []);
  const [hasUnreadReply, setHasUnreadReply] = useState(false);

  useEffect(() => {
    if (userName) {
      setLocalName(userName);
    } else {
      const loadProfile = async () => {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) return;
        const { data, error } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", userData.user.id)
          .single();
        if (!error && data) {
          if (data.full_name) setLocalName(data.full_name);
          setLocalEmail(data.email || userData.user.email || "");
        }
      };
      loadProfile();
    }

    const checkUnreadReplies = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase
        .from("reviews")
        .select("booking_id")
        .eq("user_id", userData.user.id)
        .not("admin_reply", "is", null);
      if (!data || data.length === 0) return;
      const key = `das_seen_replies_${userData.user.id}`;
      const seen: string[] = JSON.parse(localStorage.getItem(key) || "[]");
      const seenSet = new Set(seen);
      setHasUnreadReply(data.some((r: { booking_id: string }) => !seenSet.has(r.booking_id)));
    };

    checkUnreadReplies();
  }, [userName]);

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
      return;
    }
    supabase.auth.signOut();
  };

  const handleDashboard = () => {
    setActiveNav("home");
    if (onDashboard) onDashboard();
  };

  const handleBookNow = () => {
    setActiveNav("book");
    if (onBookNow) onBookNow();
  };

  const handleViewHistory = () => {
    setActiveNav("history");
    if (onViewHistory) onViewHistory();
  };

  const initials = localName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";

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
              <SidebarMenuButton
                onClick={handleDashboard}
                tooltip="Dashboard"
                className={activeNav === "home" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <LayoutDashboard />
                <span>Dashboard</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleBookNow}
                tooltip="Book a Car Wash"
                className={activeNav === "book" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <Car />
                <span>Book a Car Wash</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleViewHistory}
                tooltip="Booking History"
                className={activeNav === "history" ? "bg-gray-900 text-white hover:bg-gray-800 hover:text-white" : ""}
              >
                <History />
                <span>Booking History</span>
                {hasUnreadReply && (
                  <span className="ml-auto w-2.5 h-2.5 rounded-full bg-gray-800 animate-pulse shrink-0" />
                )}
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
            <div className="max-w-6xl mx-auto space-y-8">

              {/* HERO BANNER */}
              <section className="rounded-3xl bg-gray-900 text-white p-8 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <p className="text-gray-400 text-sm font-medium uppercase tracking-widest mb-2">Customer Portal</p>
                  <h1 className="text-3xl md:text-4xl font-bold mb-3">Welcome back, {localName || "Guest"}!</h1>
                  <p className="text-gray-400 max-w-md leading-relaxed">Premium door-to-door car wash and detailing — we come to you, wherever you are, whenever you need us.</p>
                </div>
                <button
                  onClick={handleBookNow}
                  className="shrink-0 bg-white text-gray-900 font-bold px-8 py-3 rounded-xl hover:bg-gray-100 transition-colors self-start md:self-center"
                >
                  Book a Wash
                </button>
              </section>

              {/* QUICK STATS */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { val: "30 min", label: "Quickest Service", icon: Clock },
                  { val: "4", label: "Premium Packages", icon: Sparkles },
                  { val: "5.0 ?", label: "Average Rating", icon: CheckCircle },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 shrink-0">
                      <s.icon className="w-5 h-5 text-gray-700" />
                    </div>
                    <div>
                      <p className="text-xl font-black text-gray-900">{s.val}</p>
                      <p className="text-xs text-gray-500">{s.label}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* AVAILABLE SERVICES */}
              <section>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xl font-bold text-gray-900">Our Services</h2>
                  <button onClick={handleBookNow} className="text-sm font-semibold text-gray-700 hover:text-gray-900 underline underline-offset-4">
                    Book Now ?
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {dashboardServices.map((service) => {
                    const Icon = service.icon;
                    return (
                      <Card
                        key={service.id}
                        onClick={handleBookNow}
                        className="bg-gradient-to-t from-primary/5 to-card shadow-xs hover:-translate-y-1 hover:shadow-md transition-all cursor-pointer group"
                      >
                        <CardHeader>
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white mb-3 group-hover:scale-105 transition-transform">
                            <Icon className="w-5 h-5" />
                          </div>
                          <CardTitle className="text-base font-bold">{service.name}</CardTitle>
                          <CardDescription className="text-xs leading-relaxed">{service.description}</CardDescription>
                        </CardHeader>
                        <CardFooter className="flex items-center justify-between border-t border-border pt-3">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            <span>{service.duration}</span>
                          </div>
                          <span className="text-lg font-black text-gray-900">RM{service.price}</span>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>
              </section>

              {/* HOW IT WORKS */}
              <section>
                <h2 className="text-xl font-bold text-gray-900 mb-5">How It Works</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { step: "01", title: "Choose a Service", desc: "Pick the package that best suits your car's needs and budget.", icon: Sparkles },
                    { step: "02", title: "Pick a Date & Time", desc: "Schedule at your convenience — same-day slots available.", icon: Calendar },
                    { step: "03", title: "We Come to You", desc: "Our certified team arrives at your location fully equipped.", icon: MapPin },
                    { step: "04", title: "Enjoy the Result", desc: "Sit back and relax while we deliver a spotless finish.", icon: Car },
                  ].map((s, i) => (
                    <div key={i} className="relative bg-white rounded-2xl border border-gray-100 p-6 shadow-xs overflow-hidden">
                      <span className="absolute top-4 right-4 text-4xl font-black text-gray-100 select-none">{s.step}</span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-900 text-white mb-4">
                        <s.icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-gray-900 mb-1 text-sm">{s.title}</h3>
                      <p className="text-xs text-gray-500 leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* WHY CHOOSE US */}
              <section>
                <h2 className="text-xl font-bold text-gray-900 mb-5">Why Choose Das Auto Spa</h2>
                <div className="grid md:grid-cols-3 gap-4">
                  <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs min-h-[200px]">
                    <CardHeader className="h-full flex flex-col justify-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white mb-3">
                        <Settings className="w-5 h-5" />
                      </div>
                      <CardTitle className="text-base font-bold">Advanced Equipment</CardTitle>
                      <CardDescription className="leading-relaxed text-xs">State-of-the-art mobile washing systems with water recycling technology for an eco-friendly clean.</CardDescription>
                    </CardHeader>
                  </Card>
                  <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs min-h-[200px]">
                    <CardHeader className="h-full flex flex-col justify-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white mb-3">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <CardTitle className="text-base font-bold">Insured & Certified</CardTitle>
                      <CardDescription className="leading-relaxed text-xs">Fully insured professionals with extensive training and certification for your complete peace of mind.</CardDescription>
                    </CardHeader>
                  </Card>
                  <Card className="bg-gradient-to-t from-primary/5 to-card shadow-xs min-h-[200px]">
                    <CardHeader className="h-full flex flex-col justify-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white mb-3">
                        <Clock className="w-5 h-5" />
                      </div>
                      <CardTitle className="text-base font-bold">Flexible Scheduling</CardTitle>
                      <CardDescription className="leading-relaxed text-xs">Book same-day or schedule in advance — we work around your schedule, 7 days a week.</CardDescription>
                    </CardHeader>
                  </Card>
                </div>
              </section>

              {/* CTA BANNER */}
              <section className="bg-gray-900 rounded-2xl p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-1">Ready for a Spotless Ride?</h2>
                  <p className="text-gray-400">Book your wash in under 2 minutes. We&apos;ll handle the rest.</p>
                </div>
                <button
                  onClick={handleBookNow}
                  className="shrink-0 bg-white text-gray-900 font-bold px-8 py-3 rounded-xl hover:bg-gray-100 transition-colors"
                >
                  Book Now
                </button>
              </section>

            </div>
          </main>

          {/* BLUE FOOTER SECTION */}
          <footer className="bg-gray-800 text-gray-100 pt-12 pb-6 mt-8">
            <div className="max-w-6xl mx-auto px-4 md:px-8 grid md:grid-cols-3 gap-12 border-b border-gray-900/50 pb-12 mb-6">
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
