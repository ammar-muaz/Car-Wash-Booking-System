import { useState, useEffect } from "react";
import { ChevronLeft, CreditCard, Wallet, Banknote, CheckCircle, Sparkles, Menu, MoreVertical, Settings, LogOut, LayoutDashboard, Car, History, Star } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";

interface PaymentScreenProps {
  amount: number;
  onPaymentComplete?: (paymentMethod: string) => void;
  onBack?: () => void;
  // Layout Props kekal
  onLogout?: () => void;
  onManageProfile?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
}

type PaymentMethod = "card" | "ewallet" | "cash";

export function PaymentScreen({ amount, onPaymentComplete, onBack, onLogout, onManageProfile, onViewHistory, onViewReviews }: PaymentScreenProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [processing, setProcessing] = useState(false);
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
  }, []);

  const handlePayment = async () => {
    if (!selectedMethod) return;
    setProcessing(true);
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from("booking_drafts").upsert({
        user_id: userData.user.id,
        payment_method: selectedMethod,
        updated_at: new Date().toISOString(),
      });
    }
    setTimeout(() => {
      setProcessing(false);
      onPaymentComplete?.(selectedMethod);
    }, 2000);
  };

  const paymentMethods = [
    { id: "card" as PaymentMethod, name: "Credit/Debit Card", icon: CreditCard, description: "Visa, Mastercard" },
    { id: "ewallet" as PaymentMethod, name: "E-Wallet", icon: Wallet, description: "Apple Pay, PayPal" },
    { id: "cash" as PaymentMethod, name: "Cash on Service", icon: Banknote, description: "Pay when detailing is done" },
  ];

  const initials = userName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";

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
          <button onClick={onBack} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all"><LayoutDashboard className="w-5 h-5" />{isSidebarOpen && <span className="font-medium">Dashboard</span>}</button>
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gray-900 text-white shadow-md shadow-blue-200"><Car className="w-5 h-5" />{isSidebarOpen && <span className="font-medium">Book a Car Wash</span>}</button>
          <button onClick={onViewHistory} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all"><History className="w-5 h-5" />{isSidebarOpen && <span className="font-medium">Booking History</span>}</button>
          <button onClick={onViewReviews} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all"><Star className="w-5 h-5" />{isSidebarOpen && <span className="font-medium">My Reviews</span>}</button>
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

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center gap-4 px-4 md:px-8 z-30 shrink-0">
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
          <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors"><ChevronLeft className="w-5 h-5" /><span>Back</span></button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Secure Payment</h1>
                <p className="text-gray-500">Step 6: Select your preferred payment method</p>
              </div>

              <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-3xl shadow-xl p-8 mb-6 text-white text-center">
                <p className="text-sm opacity-80 uppercase font-black tracking-widest mb-1">Total Amount</p>
                <p className="text-5xl font-black">RM {amount}</p>
              </div>

              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6 mb-6">
                <h3 className="text-gray-800 font-bold mb-6">Select Payment Method</h3>
                <div className="space-y-3">
                  {paymentMethods.map((method) => {
                    const Icon = method.icon;
                    const isActive = selectedMethod === method.id;
                    return (
                      <button key={method.id} onClick={() => setSelectedMethod(method.id)} disabled={processing} className={`w-full p-5 rounded-2xl border-2 transition-all text-left flex items-center gap-4 ${isActive ? "border-gray-900 bg-gray-50/50 ring-4 ring-gray-100" : "border-gray-100 hover:border-gray-200 bg-gray-50"}`}>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isActive ? "bg-gray-900 text-white shadow-lg shadow-gray-100" : "bg-white text-gray-400"}`}><Icon className="w-6 h-6" /></div>
                        <div className="flex-1"><p className="text-gray-800 font-bold">{method.name}</p><p className="text-xs text-gray-500 font-medium">{method.description}</p></div>
                        {isActive && <CheckCircle className="w-6 h-6 text-gray-900" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedMethod === "card" && (
                <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6 mb-6 space-y-4">
                  <h3 className="text-gray-800 font-bold mb-2">Card Details</h3>
                  <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">Card Number</label><input type="text" placeholder="#### #### #### ####" className="w-full px-5 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-gray-900 outline-none font-medium" /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">Expiry</label><input type="text" placeholder="MM/YY" className="w-full px-5 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-gray-900 outline-none font-medium" /></div>
                    <div><label className="block text-xs font-bold text-gray-400 uppercase mb-2">CVV</label><input type="text" placeholder="•••" className="w-full px-5 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-gray-900 outline-none font-medium" /></div>
                  </div>
                </div>
              )}

              <button onClick={handlePayment} disabled={!selectedMethod || processing} className="w-full bg-gray-900 text-white py-5 rounded-2xl font-black text-lg hover:bg-gray-800 disabled:bg-gray-200 transition-all shadow-xl shadow-gray-100 flex items-center justify-center gap-3">
                {processing ? <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin" /> : null}
                <span>{processing ? "Processing Securely..." : `Confirm & Pay RM ${amount}`}</span>
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

