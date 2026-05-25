import { ChevronLeft, Car, Wrench, MapPin, Calendar, Clock, DollarSign, Edit, Sparkles, Menu, MoreVertical, Settings, LogOut, LayoutDashboard, History, Truck, X, Star } from "lucide-react";
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import { services, carTypes, timeSlots, KVALLEY_AREAS, KVALLEY_AREA_OPTIONS, getTravelFee } from "../data/bookingOptions";

interface BookingData {
  carDetails: {
    carBrand: string;
    carModel: string;
    carType: string;
    plateNumber: string;
    carColor: string;
  };
  service: {
    id: string;
    name: string;
    description: string;
    duration: string;
    price: number;
    features: string[];
  };
  location: {
    address: string;
    date: string;
    timeSlot: string;
    travelFee: number;
    selectedArea: string;
  };
}

interface BookingSummaryScreenProps {
  bookingData?: BookingData;
  onConfirm?: () => void;
  onBack?: () => void;
  onSaveChanges?: (data: BookingData) => void;
  // Layout Props
  onLogout?: () => void;
  onManageProfile?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
}

export function BookingSummaryScreen({
  bookingData,
  onConfirm,
  onBack,
  onSaveChanges,
  onLogout,
  onManageProfile,
  onViewHistory,
  onViewReviews,
}: BookingSummaryScreenProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [draft, setDraft] = useState<BookingData | null>(bookingData ?? null);
  const [editing, setEditing] = useState({ car: false, service: false, location: false });
  const [detailedAddress, setDetailedAddress] = useState("");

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

  useEffect(() => {
    if (!bookingData) return;
    setDraft(bookingData);
    const selectedArea = bookingData.location.selectedArea;
    if (selectedArea && bookingData.location.address.endsWith(`, ${selectedArea}`)) {
      setDetailedAddress(bookingData.location.address.slice(0, -(selectedArea.length + 2)));
      return;
    }
    const matched = KVALLEY_AREA_OPTIONS.find((area) => bookingData.location.address.endsWith(`, ${area.name}`));
    if (matched) {
      setDetailedAddress(bookingData.location.address.slice(0, -(matched.name.length + 2)));
      return;
    }
    setDetailedAddress(bookingData.location.address);
  }, [bookingData]);

  if (!bookingData || !draft) return null;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  };

  const travelFee = draft.location.travelFee ?? 0;
  const totalAmount = draft.service.price + travelFee;

  const isEditing = editing.car || editing.service || editing.location;
  const canSaveCar = Boolean(
    draft.carDetails.carBrand &&
      draft.carDetails.carModel &&
      draft.carDetails.carType &&
      draft.carDetails.plateNumber
  );
  const canSaveService = Boolean(draft.service.id);
  const canSaveLocation = Boolean(
    draft.location.selectedArea &&
      detailedAddress.trim() &&
      draft.location.date &&
      draft.location.timeSlot
  );

  const handleSaveCar = async () => {
    const updated = { ...draft };
    setDraft(updated);
    await onSaveChanges?.(updated);
    setEditing((prev) => ({ ...prev, car: false }));
  };

  const handleSaveService = async () => {
    const updated = { ...draft };
    setDraft(updated);
    await onSaveChanges?.(updated);
    setEditing((prev) => ({ ...prev, service: false }));
  };

  const handleSaveLocation = async () => {
    const combinedAddress = `${detailedAddress}, ${draft.location.selectedArea}`.trim().replace(/^, /, "");
    const updated: BookingData = {
      ...draft,
      location: {
        ...draft.location,
        address: combinedAddress,
      },
    };
    setDraft(updated);
    await onSaveChanges?.(updated);
    setEditing((prev) => ({ ...prev, location: false }));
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

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center gap-4 px-4 md:px-8 z-30 shrink-0">
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
          <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors"><ChevronLeft className="w-5 h-5" /><span>Back</span></button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Booking Summary</h1>
                <p className="text-gray-500">Step 5: Final review before secure payment</p>
              </div>

              {/* Vehicle Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3 text-gray-900"><Car className="w-6 h-6" /><h3 className="font-bold text-lg">Vehicle Information</h3></div>
                  <button onClick={() => setEditing((prev) => ({ ...prev, car: true }))} className="flex items-center gap-1 text-sm font-bold text-gray-900 hover:underline"><Edit className="w-4 h-4" /> Edit</button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><p className="text-xs font-bold text-gray-400 uppercase">Brand</p><p className="font-medium">{draft.carDetails.carBrand}</p></div>
                  <div><p className="text-xs font-bold text-gray-400 uppercase">Model</p><p className="font-medium">{draft.carDetails.carModel}</p></div>
                  <div><p className="text-xs font-bold text-gray-400 uppercase">Type</p><p className="font-medium">{draft.carDetails.carType}</p></div>
                  <div><p className="text-xs font-bold text-gray-400 uppercase">Plate</p><p className="font-medium">{draft.carDetails.plateNumber}</p></div>
                  <div><p className="text-xs font-bold text-gray-400 uppercase">Color</p><p className="font-medium">{draft.carDetails.carColor || "-"}</p></div>
                </div>
              </div>

              {/* Service Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3 text-green-600"><Wrench className="w-6 h-6" /><h3 className="font-bold text-lg">Selected Service</h3></div>
                  <button onClick={() => setEditing((prev) => ({ ...prev, service: true }))} className="flex items-center gap-1 text-sm font-bold text-gray-900 hover:underline"><Edit className="w-4 h-4" /> Edit</button>
                </div>
                <div className="bg-gray-50 rounded-2xl p-4">
                  <div className="flex justify-between mb-2"><p className="font-bold text-gray-800">{draft.service.name}</p><p className="font-black text-gray-900">RM {draft.service.price}</p></div>
                  <p className="text-sm text-gray-500 leading-relaxed">{draft.service.description}</p>
                </div>
              </div>

              {/* Schedule Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3 text-red-500"><MapPin className="w-6 h-6" /><h3 className="font-bold text-lg">Location & Time</h3></div>
                  <button onClick={() => setEditing((prev) => ({ ...prev, location: true }))} className="flex items-center gap-1 text-sm font-bold text-gray-900 hover:underline"><Edit className="w-4 h-4" /> Edit</button>
                </div>
                <div className="space-y-4">
                  <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Address</p><p className="text-gray-800">{draft.location.address}</p></div>
                  <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Service Area</p><p className="text-gray-800">{draft.location.selectedArea || "-"}</p></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Date</p><div className="flex items-center gap-2 font-medium text-gray-800"><Calendar className="w-4 h-4 text-gray-400" /> {formatDate(draft.location.date)}</div></div>
                    <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Time</p><div className="flex items-center gap-2 font-medium text-gray-800"><Clock className="w-4 h-4 text-gray-400" /> {draft.location.timeSlot}</div></div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase mb-1">Travel Fee</p>
                    <div className="flex items-center gap-2 font-medium text-gray-800">
                      <Truck className="w-4 h-4 text-gray-400" /> RM {travelFee}
                    </div>
                  </div>
                </div>
              </div>

              {/* Total Amount Card */}
              <div className="bg-white rounded-3xl shadow-md border border-gray-100 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-gray-900">
                    <DollarSign className="w-6 h-6" />
                    <h3 className="font-bold text-lg">Total Amount</h3>
                  </div>
                  <div className="text-2xl font-black text-gray-900">RM {totalAmount}</div>
                </div>
                <p className="mt-2 text-sm text-gray-500">RM {draft.service.price} service + RM {travelFee} travel fee</p>
              </div>

              <button
                onClick={onConfirm}
                disabled={isEditing}
                className="w-full bg-green-600 text-white py-5 rounded-2xl font-black text-lg hover:bg-green-700 disabled:bg-gray-200 disabled:text-gray-400 transition-all shadow-xl shadow-green-100"
              >
                Proceed to Payment
              </button>
            </div>
          </main>
        </div>
      </div>

      {editing.car && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">Edit Vehicle Information</h2>
              <button onClick={() => setEditing((prev) => ({ ...prev, car: false }))} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Brand</p>
                <input
                  type="text"
                  value={draft.carDetails.carBrand}
                  onChange={(e) => setDraft((prev) => prev ? { ...prev, carDetails: { ...prev.carDetails, carBrand: e.target.value } } : prev)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Model</p>
                <input
                  type="text"
                  value={draft.carDetails.carModel}
                  onChange={(e) => setDraft((prev) => prev ? { ...prev, carDetails: { ...prev.carDetails, carModel: e.target.value } } : prev)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Type</p>
                <select
                  value={draft.carDetails.carType}
                  onChange={(e) => setDraft((prev) => prev ? { ...prev, carDetails: { ...prev.carDetails, carType: e.target.value } } : prev)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                >
                  <option value="">Select car type</option>
                  {carTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Plate</p>
                <input
                  type="text"
                  value={draft.carDetails.plateNumber}
                  onChange={(e) => setDraft((prev) => prev ? { ...prev, carDetails: { ...prev.carDetails, plateNumber: e.target.value.toUpperCase() } } : prev)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none uppercase font-mono"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Color</p>
                <input
                  type="text"
                  value={draft.carDetails.carColor}
                  onChange={(e) => setDraft((prev) => prev ? { ...prev, carDetails: { ...prev.carDetails, carColor: e.target.value } } : prev)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => setEditing((prev) => ({ ...prev, car: false }))} className="w-full sm:w-auto px-6 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all">
                Cancel
              </button>
              <button
                onClick={handleSaveCar}
                disabled={!canSaveCar}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {editing.service && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">Edit Service</h2>
              <button onClick={() => setEditing((prev) => ({ ...prev, service: false }))} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="space-y-4">
              <select
                value={draft.service.id}
                onChange={(e) => {
                  const next = services.find((service) => service.id === e.target.value);
                  if (next) {
                    setDraft((prev) => prev ? { ...prev, service: { ...next } } : prev);
                  }
                }}
                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
              >
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} - RM {service.price}
                  </option>
                ))}
              </select>
              <div className="flex justify-between">
                <p className="font-bold text-gray-800">{draft.service.name}</p>
                <p className="font-black text-gray-900">RM {draft.service.price}</p>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed">{draft.service.description}</p>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => setEditing((prev) => ({ ...prev, service: false }))} className="w-full sm:w-auto px-6 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all">
                Cancel
              </button>
              <button
                onClick={handleSaveService}
                disabled={!canSaveService}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {editing.location && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">Edit Location & Time</h2>
              <button onClick={() => setEditing((prev) => ({ ...prev, location: false }))} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Service Area</p>
                <select
                  value={draft.location.selectedArea}
                  onChange={(e) => {
                    const selectedArea = e.target.value;
                    setDraft((prev) => prev ? {
                      ...prev,
                      location: {
                        ...prev.location,
                        selectedArea,
                        travelFee: getTravelFee(selectedArea),
                      },
                    } : prev);
                  }}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                >
                  <option value="">Select your city/district</option>
                  {KVALLEY_AREAS.map((zone) => (
                    <optgroup key={zone.zone} label={`${zone.zone} (${zone.distanceRange}) - RM ${zone.fee}`}>
                      {zone.areas.map((area) => (
                        <option key={area} value={area}>{area}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Detailed Address</p>
                <textarea
                  value={detailedAddress}
                  onChange={(e) => setDetailedAddress(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase mb-1">Date</p>
                  <input
                    type="date"
                    value={draft.location.date}
                    onChange={(e) => setDraft((prev) => prev ? { ...prev, location: { ...prev.location, date: e.target.value } } : prev)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase mb-1">Time Slot</p>
                  <select
                    value={draft.location.timeSlot}
                    onChange={(e) => setDraft((prev) => prev ? { ...prev, location: { ...prev.location, timeSlot: e.target.value } } : prev)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 outline-none"
                  >
                    <option value="">Select a time slot</option>
                    {timeSlots.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase mb-1">Travel Fee</p>
                <div className="flex items-center gap-2 font-medium text-gray-800">
                  <Truck className="w-4 h-4 text-gray-400" /> RM {travelFee}
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => setEditing((prev) => ({ ...prev, location: false }))} className="w-full sm:w-auto px-6 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all">
                Cancel
              </button>
              <button
                onClick={handleSaveLocation}
                disabled={!canSaveLocation}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


