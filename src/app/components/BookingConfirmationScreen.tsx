import { useEffect, useState } from "react";
import {
  CheckCircle, Calendar, Clock, MapPin, Car, DollarSign, Home,
  Sparkles, Menu, MoreVertical, Settings, LogOut, LayoutDashboard, History, Mail, Phone, Star
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";

interface ConfirmationData {
  bookingId: string;
  service: string;
  date: string;
  timeSlot: string;
  address: string;
  carDetails: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: string;
}

interface BookingConfirmationScreenProps {
  confirmationData?: ConfirmationData;
  onGoHome?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
  // Layout Props
  onLogout?: () => void;
  onManageProfile?: () => void;
}

export function BookingConfirmationScreen({
  confirmationData,
  onGoHome,
  onViewHistory,
  onViewReviews,
  onLogout,
  onManageProfile,
}: BookingConfirmationScreenProps) {
  const [localConfirmation, setLocalConfirmation] = useState<ConfirmationData | null>(confirmationData || null);
  const [loading, setLoading] = useState(false);
  
  // Layout states
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const loadUser = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", userData.user.id).single();
        if (profile?.full_name) setUserName(profile.full_name);
        if (profile?.email) setUserEmail(profile.email);
      }
    };
    loadUser();

    if (confirmationData) {
      setLocalConfirmation(confirmationData);
      return;
    }

    const load = async () => {
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (!error && data && data[0]) {
        const row = data[0];
        setLocalConfirmation({
          bookingId: row.booking_id,
          service: row.service_name,
          date: row.scheduled_date,
          timeSlot: row.time_slot,
          address: row.address,
          carDetails: row.car_details,
          amount: Number(row.amount),
          paymentMethod: row.payment_method || "cash",
          paymentStatus: row.payment_status || "Pending",
        });
      }
      setLoading(false);
    };

    load();
  }, [confirmationData]);

  const initials = userName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";

  if (!localConfirmation) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-gray-900 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">{loading ? "Loading confirmation..." : "No booking found."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* SIDEBAR */}
      {isSidebarOpen && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={() => setIsSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 bg-white border-r border-gray-200 transition-all duration-300 overflow-hidden md:relative md:inset-auto md:z-auto flex flex-col ${isSidebarOpen ? "w-64 translate-x-0" : "w-64 -translate-x-full md:w-16 md:translate-x-0 collapsed"}`}>
        <div className={`flex items-center h-16 border-b border-gray-100 shrink-0 ${isSidebarOpen ? "gap-3 px-6" : "justify-center"}`}>
          <Sparkles className="w-6 h-6 text-gray-900 shrink-0" />
          {isSidebarOpen && <span className="text-xl font-bold text-gray-800">Das Auto Spa</span>}
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <button onClick={onGoHome} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all">
            <LayoutDashboard className="w-5 h-5" />
            {isSidebarOpen && <span className="font-medium">Dashboard</span>}
          </button>
          <button onClick={onGoHome} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all">
            <Car className="w-5 h-5" />
            {isSidebarOpen && <span className="font-medium">Book a Car Wash</span>}
          </button>
          <button onClick={onViewHistory} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all">
            <History className="w-5 h-5" />
            {isSidebarOpen && <span className="font-medium">Booking History</span>}
          </button>
          <button onClick={onViewReviews} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all">
            <Star className="w-5 h-5" />
            {isSidebarOpen && <span className="font-medium">My Reviews</span>}
          </button>
        </nav>
        <div className={`border-t border-gray-100 p-3 shrink-0 ${!isSidebarOpen ? "flex justify-center" : ""}`}>
          {isSidebarOpen ? (
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-white font-bold text-xs shrink-0">{initials}</div>
              <div className="flex-1 min-w-0">
                <p className="truncate font-semibold text-sm text-gray-800">{userName}</p>
                <p className="truncate text-xs text-gray-500">{userEmail}</p>
              </div>
              <div className="relative">
                <button className="p-1 rounded-md hover:bg-gray-100 outline-none" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
                  <MoreVertical className="h-4 w-4 text-gray-500" />
                </button>
                {isProfileMenuOpen && (
                  <div className="absolute bottom-full right-0 mb-2 w-56 bg-white rounded-lg shadow-xl border border-gray-100 py-1 z-50">
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 mb-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-white font-bold text-xs shrink-0">{initials}</div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate text-gray-800">{userName}</p>
                        <p className="truncate text-xs text-gray-500">{userEmail}</p>
                      </div>
                    </div>
                    <button onClick={() => { setIsProfileMenuOpen(false); onManageProfile?.(); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                      <Settings className="w-4 h-4 text-gray-400" /> Settings
                    </button>
                    <div className="border-t border-gray-100 my-1" />
                    <button onClick={() => { setIsProfileMenuOpen(false); onLogout?.(); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                      <LogOut className="w-4 h-4" /> Log out
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-white font-bold text-xs">{initials}</div>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center gap-4 px-4 md:px-8 z-30 shrink-0">
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-6">
              
              {/* Success Banner */}
              <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-8 text-center">
                <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-green-100">
                  <CheckCircle className="w-12 h-12 text-green-600" />
                </div>
                <h1 className="text-3xl font-black text-gray-900 mb-2">Booking Confirmed!</h1>
                <p className="text-gray-500 font-medium">Your detailing experience is officially scheduled.</p>
              </div>

              {/* Details Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 overflow-hidden">
                <div className="bg-gray-900 p-4 flex justify-between items-center text-white">
                  <span className="text-sm font-bold uppercase tracking-widest opacity-80">Reference ID</span>
                  <span className="font-mono text-lg font-bold">{localConfirmation.bookingId}</span>
                </div>
                <div className="p-6 md:p-8 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-gray-50 rounded-lg"><Car className="w-5 h-5 text-gray-900" /></div>
                      <div><p className="text-xs font-bold text-gray-400 uppercase">Service</p><p className="font-bold text-gray-800">{localConfirmation.service}</p></div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-purple-50 rounded-lg"><Car className="w-5 h-5 text-purple-600" /></div>
                      <div><p className="text-xs font-bold text-gray-400 uppercase">Vehicle</p><p className="font-bold text-gray-800">{localConfirmation.carDetails}</p></div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-red-50 rounded-lg"><Calendar className="w-5 h-5 text-red-600" /></div>
                      <div><p className="text-xs font-bold text-gray-400 uppercase">Date</p><p className="font-bold text-gray-800">{localConfirmation.date}</p></div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-yellow-50 rounded-lg"><Clock className="w-5 h-5 text-yellow-600" /></div>
                      <div><p className="text-xs font-bold text-gray-400 uppercase">Time Slot</p><p className="font-bold text-gray-800">{localConfirmation.timeSlot}</p></div>
                    </div>
                  </div>
                  <div className="flex items-start gap-4 pt-4 border-t border-gray-50">
                    <div className="p-2 bg-indigo-50 rounded-lg"><MapPin className="w-5 h-5 text-indigo-600" /></div>
                    <div><p className="text-xs font-bold text-gray-400 uppercase">Service Location</p><p className="font-medium text-gray-700 leading-relaxed">{localConfirmation.address}</p></div>
                  </div>
                </div>
              </div>

              {/* Payment Status Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-50 rounded-2xl flex items-center justify-center"><DollarSign className="w-6 h-6 text-green-600" /></div>
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase">Total Amount</p>
                    <p className="text-2xl font-black text-gray-900">RM {localConfirmation.amount}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-gray-400 uppercase mb-1">Status</p>
                  <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-black uppercase tracking-wider">{localConfirmation.paymentStatus}</span>
                </div>
              </div>

              {/* What's Next Card */}
              <div className="bg-gray-50 border border-gray-100 rounded-3xl p-6">
                <h3 className="text-blue-900 font-bold mb-4 flex items-center gap-2"><Sparkles className="w-5 h-5" /> What's Next?</h3>
                <ul className="space-y-3">
                  <li className="flex items-start gap-3 text-sm text-blue-800 font-medium">
                    <span className="bg-gray-200 text-gray-900 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px]">1</span>
                    Our team will arrive at your location within the scheduled time window.
                  </li>
                  <li className="flex items-start gap-3 text-sm text-blue-800 font-medium">
                    <span className="bg-gray-200 text-gray-900 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px]">2</span>
                    You can track your detatiler's status in the "Booking History" section.
                  </li>
                </ul>
              </div>

              {/* Bottom Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button onClick={onGoHome} className="w-full py-4 bg-white border-2 border-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-50 transition-all flex items-center justify-center gap-2">
                  <Home className="w-5 h-5" /> Go to Dashboard
                </button>
                <button onClick={onViewHistory} className="w-full py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-lg shadow-gray-100">
                  View My Bookings
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

