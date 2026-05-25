import { useEffect, useState } from "react";
import {
  ChevronLeft, Check, Clock, DollarSign, Sparkles, Star,
  Menu, MoreVertical, Settings, LogOut, LayoutDashboard,
  Car, History, Mail, Phone, MapPin
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { services as fallbackServices } from "../data/bookingOptions";
import React from "react";

interface Service {
  id: string;
  name: string;
  description: string;
  duration: string;
  price: number;
  features: string[];
}

interface ServiceSelectionScreenProps {
  onNext: (service: Service, redirectMode?: "summary") => void;
  onBack: () => void;
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
    imageUrl: string;
  } | null;
  initialData?: Service | null;
  redirectMode?: "summary";
  // Layout Props
  onLogout?: () => void;
  onManageProfile?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
}

export function ServiceSelectionScreen({ 
  onNext, onBack, aiAnalysis, initialData, redirectMode, onLogout, onManageProfile, onViewHistory, onViewReviews
}: ServiceSelectionScreenProps) {
  const [selectedService, setSelectedService] = useState<Service | null>(initialData ?? null);
  const [availableServices, setAvailableServices] = useState<Service[]>(fallbackServices);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");

  // Layout states
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const hasInitialService = Boolean(initialData);

  useEffect(() => {
    supabase.from("services").select("*").eq("is_active", true).order("created_at", { ascending: true }).then(({ data, error }) => {
      if (!error && data && data.length > 0) {
        setAvailableServices(data.map((row: any) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          duration: row.duration,
          price: Number(row.price),
          features: row.features || [],
        })));
      }
    });
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadDraft = async () => {
      setLoadingDraft(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoadingDraft(false);
        return;
      }

      const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", userData.user.id).single();
      if (profile?.full_name && isMounted) setUserName(profile.full_name);
      if (profile?.email && isMounted) setUserEmail(profile.email);

      if (!hasInitialService) {
        const { data: draft, error } = await supabase.from("booking_drafts").select("service_id").eq("user_id", userData.user.id).single();
        if (!error && draft?.service_id && isMounted) {
          const found = availableServices.find((s) => s.id === draft.service_id);
          if (found) setSelectedService(found);
        }
      }
      setLoadingDraft(false);
    };
    loadDraft();
    return () => { isMounted = false; };
  }, [hasInitialService]);

  const getRecommendedServiceName = () => {
    if (!aiAnalysis) return null;
    switch (aiAnalysis.dirtLevel) {
      case "Clean": return "Basic Wash";
      case "Moderate": return "Premium Wash";
      case "Very Dirty": return "Full Package";
      default: return null;
    }
  };

  const recommendedServiceName = getRecommendedServiceName();

  const handleNext = async () => {
    if (selectedService) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        await supabase.from("booking_drafts").upsert({
          user_id: userData.user.id,
          service_id: selectedService.id,
          service_name: selectedService.name,
          service_price: selectedService.price,
          updated_at: new Date().toISOString(),
        });
      }
      onNext(selectedService, redirectMode);
    }
  };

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

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center gap-4 px-4 md:px-8 z-30 shrink-0">
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
          <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors"><ChevronLeft className="w-5 h-5" /><span>Back</span></button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-5xl mx-auto">
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-6">
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Select Service</h1>
                <p className="text-gray-500">Step 3: Choose the best care for your vehicle</p>
              </div>

              {aiAnalysis && (
                <div className="bg-gradient-to-r from-purple-600 to-purple-700 rounded-3xl shadow-lg p-6 mb-8 text-white flex flex-col md:flex-row items-center gap-6">
                  <div className="flex-shrink-0 relative">
                    <img src={aiAnalysis.imageUrl} alt="Analysis" className="w-32 h-32 object-cover rounded-2xl border-4 border-white/20" />
                    <div className="absolute -bottom-2 -right-2 bg-white text-purple-700 rounded-full p-1.5 shadow-lg"><Sparkles className="w-4 h-4" /></div>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold mb-1">AI Recommendation</h2>
                    <p className="text-purple-100 mb-3">We detected a <span className="font-bold underline">{aiAnalysis.dirtLevel}</span> dirt level. We suggest the package below for optimal results.</p>
                    <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">AI Analysis Complete</span>
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6 mb-8">
                {availableServices.map((service) => {
                  const isRecommended = recommendedServiceName === service.name;
                  const isSelected = selectedService?.id === service.id;
                  return (
                    <div
                      key={service.id}
                      onClick={() => !loadingDraft && setSelectedService(service)}
                      className={`bg-white rounded-3xl p-6 cursor-pointer transition-all border-2 relative hover:shadow-xl ${
                        isSelected ? "border-blue-500 ring-4 ring-blue-50" : isRecommended ? "border-purple-300 shadow-md" : "border-gray-100 hover:border-gray-300"
                      }`}
                    >
                      {isRecommended && (
                        <div className="absolute -top-3 right-6 bg-gradient-to-r from-purple-600 to-purple-700 text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 shadow-lg">
                          <Star className="w-3 h-3 fill-white" /> Recommended
                        </div>
                      )}
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-lg font-bold text-gray-800">{service.name}</h3>
                          <p className="text-sm text-gray-500 mt-1">{service.description}</p>
                        </div>
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${isSelected ? "bg-gray-800 border-blue-500" : "border-gray-200"}`}>
                          {isSelected && <Check className="w-4 h-4 text-white" />}
                        </div>
                      </div>

                      <div className="flex items-center gap-6 mb-6">
                        <div className="flex items-center gap-2 text-gray-400 font-medium text-sm"><Clock className="w-4 h-4" /> {service.duration}</div>
                        <div className="text-gray-900 font-black text-xl">RM {service.price}</div>
                      </div>

                      <ul className="space-y-3">
                        {service.features.map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                            <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" /> {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left">
                  <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Selected Service</p>
                  <p className="text-lg font-bold text-gray-800">{selectedService ? selectedService.name : "None selected"}</p>
                </div>
                <button
                  onClick={handleNext}
                  disabled={!selectedService}
                  className="w-full sm:w-auto px-12 py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-gray-800 disabled:bg-gray-200 transition-all shadow-lg shadow-gray-100"
                >
                  Continue: Date & Time
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}


