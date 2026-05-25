import { useEffect, useState } from "react";
import {
  ChevronLeft, MapPin, Calendar, Clock, AlertCircle,
  MapPinOff, Info, Sparkles, Menu, MoreVertical, Settings, Truck,
  LogOut, LayoutDashboard, Car, History, Mail, Phone, Trash2, Star
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { timeSlots, KVALLEY_AREAS, KVALLEY_AREA_OPTIONS, getTravelFee } from "../data/bookingOptions";
import React from "react";

interface LocationDateScreenProps {
  onNext: (data: {
    address: string;
    date: string;
    timeSlot: string;
    travelFee: number;
    selectedArea: string;
  }, redirectMode?: "summary") => void;
  onBack: () => void;
  initialData?: {
    address: string;
    date: string;
    timeSlot: string;
    travelFee?: number;
    selectedArea?: string;
  };
  redirectMode?: "summary";
  // Layout Props
  onLogout?: () => void;
  onManageProfile?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
}

interface SavedAddress {
  id: string;
  label: string;
  detailedAddress: string;
  selectedArea: string;
}

const parseDraftAddress = (address: string) => {
  if (!address) return { selectedArea: "", detailedAddress: "" };
  const matched = KVALLEY_AREA_OPTIONS.find((area) => address.endsWith(`, ${area.name}`));
  if (matched) {
    return {
      selectedArea: matched.name,
      detailedAddress: address.slice(0, -(matched.name.length + 2)),
    };
  }
  const fallback = KVALLEY_AREA_OPTIONS.find((area) => address.includes(area.name));
  return {
    selectedArea: fallback?.name || "",
    detailedAddress: address,
  };
};

export function LocationDateScreen({ 
  onNext, onBack, initialData, redirectMode, onLogout, onManageProfile, onViewHistory, onViewReviews
}: LocationDateScreenProps) {
  const initialParsedAddress = initialData?.address ? parseDraftAddress(initialData.address) : { selectedArea: "", detailedAddress: "" };
  const [data, setData] = useState({
    selectedArea: initialData?.selectedArea || initialParsedAddress.selectedArea,
    detailedAddress: initialParsedAddress.detailedAddress,
    date: initialData?.date || "",
    timeSlot: initialData?.timeSlot || "",
    travelFee: initialData?.travelFee ?? getTravelFee(initialData?.selectedArea || initialParsedAddress.selectedArea),
  });
  
  const [isLocationValid, setIsLocationValid] = useState<boolean | null>(null);
  const [validationMessage, setValidationMessage] = useState("");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");

  // Saved addresses
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [saveAddress, setSaveAddress] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);

  // Layout states
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  // Slot availability
  const [bookedSlots, setBookedSlots] = useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (data.selectedArea) {
      setIsLocationValid(true);
      setValidationMessage("");
    } else {
      setIsLocationValid(null);
      setValidationMessage("");
    }
  }, [data.selectedArea]);

  useEffect(() => {
    setData((prev) => ({
      ...prev,
      travelFee: getTravelFee(prev.selectedArea),
    }));
  }, [data.selectedArea]);

  const hasInitialLocation = Boolean(
    initialData &&
      (initialData.address || initialData.date || initialData.timeSlot || initialData.selectedArea)
  );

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

      const { data: addrData } = await supabase
        .from("saved_addresses")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (addrData && isMounted) {
        setSavedAddresses(addrData.map((a: any) => ({
          id: a.id,
          label: a.label,
          detailedAddress: a.detailed_address,
          selectedArea: a.selected_area,
        })));
      }

      if (!hasInitialLocation) {
        const { data: draft, error } = await supabase
          .from("booking_drafts")
          .select("service_address, scheduled_date, time_slot, travel_fee")
          .eq("user_id", userData.user.id)
          .single();
        if (!error && draft && isMounted) {
          const parsed = parseDraftAddress(draft.service_address || "");
          const draftArea = parsed.selectedArea;
          const travelFee = typeof draft.travel_fee === "number" ? draft.travel_fee : getTravelFee(draftArea);
          setData({
            selectedArea: draftArea,
            detailedAddress: parsed.detailedAddress,
            date: draft.scheduled_date || "",
            timeSlot: draft.time_slot || "",
            travelFee,
          });
        }
      }
      setLoadingDraft(false);
    };
    loadDraft();
    return () => { isMounted = false; };
  }, [hasInitialLocation]);

  useEffect(() => {
    if (!data.date) {
      setBookedSlots(new Set());
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    supabase
      .from("bookings")
      .select("time_slot")
      .eq("scheduled_date", data.date)
      .not("status", "eq", "Cancelled")
      .then(({ data: rows, error }) => {
        if (cancelled) return;
        if (!error && rows) {
          const booked = new Set<string>(rows.map((r: { time_slot: string }) => r.time_slot));
          setBookedSlots(booked);
          // Clear the selected slot if it just became booked
          setData((prev) => ({
            ...prev,
            timeSlot: booked.has(prev.timeSlot) ? "" : prev.timeSlot,
          }));
        } else {
          setBookedSlots(new Set());
        }
        setLoadingSlots(false);
      });
    return () => { cancelled = true; };
  }, [data.date]);

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    setData((prev) => ({
      ...prev,
      selectedArea: addr.selectedArea,
      detailedAddress: addr.detailedAddress,
      travelFee: getTravelFee(addr.selectedArea),
    }));
  };

  const handleDeleteSavedAddress = async (id: string) => {
    setDeletingAddressId(id);
    await supabase.from("saved_addresses").delete().eq("id", id);
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
    setDeletingAddressId(null);
  };

  const handleChange = (field: string, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocationValid) {
      const { data: userData } = await supabase.auth.getUser();
      const combinedAddress = `${data.detailedAddress}, ${data.selectedArea}`.trim();
      if (userData.user) {
        await supabase.from("booking_drafts").upsert({
          user_id: userData.user.id,
          service_address: combinedAddress,
          scheduled_date: data.date,
          time_slot: data.timeSlot,
          travel_fee: data.travelFee,
          updated_at: new Date().toISOString(),
        });

        if (saveAddress && data.selectedArea && data.detailedAddress.trim()) {
          const alreadySaved = savedAddresses.some(
            (a) => a.selectedArea === data.selectedArea && a.detailedAddress.trim() === data.detailedAddress.trim()
          );
          if (!alreadySaved) {
            const { data: newAddr } = await supabase
              .from("saved_addresses")
              .insert({
                user_id: userData.user.id,
                label: data.selectedArea,
                detailed_address: data.detailedAddress,
                selected_area: data.selectedArea,
              })
              .select()
              .single();
            if (newAddr) {
              setSavedAddresses((prev) => [{
                id: newAddr.id,
                label: newAddr.label,
                detailedAddress: newAddr.detailed_address,
                selectedArea: newAddr.selected_area,
              }, ...prev]);
            }
          }
        }
      }
      onNext({
        address: combinedAddress,
        date: data.date,
        timeSlot: data.timeSlot,
        travelFee: data.travelFee,
        selectedArea: data.selectedArea,
      }, redirectMode);
    }
  };

  const isValid = data.selectedArea && data.detailedAddress.trim() && data.date && data.timeSlot && isLocationValid === true;
  const today = new Date().toISOString().split("T")[0];
  const initials = userName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";
  const isTodaySelected = data.date === today;
  const disableBefore = new Date(Date.now() + 60 * 60 * 1000);

  const getSlotStartDate = (slot: string, dateStr: string) => {
    const [start] = slot.split(" - ");
    if (!start) return null;
    const [time, meridian] = start.split(" ");
    if (!time || !meridian) return null;
    const [hoursStr, minutesStr] = time.split(":");
    const yearMonthDay = dateStr.split("-").map(Number);
    if (yearMonthDay.length !== 3) return null;
    const [year, month, day] = yearMonthDay;
    if (!year || !month || !day) return null;
    let hours = Number(hoursStr);
    const minutes = Number(minutesStr);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    if (meridian === "PM" && hours !== 12) hours += 12;
    if (meridian === "AM" && hours === 12) hours = 0;
    return new Date(year, month - 1, day, hours, minutes, 0, 0);
  };
  const isSlotBooked = (slot: string) => bookedSlots.has(slot);

  const isSlotPast = (slot: string) => {
    if (!isTodaySelected) return false;
    const slotStart = getSlotStartDate(slot, data.date);
    return slotStart ? slotStart.getTime() < disableBefore.getTime() : false;
  };

  const isSlotDisabled = (slot: string) => {
    if (loadingDraft || loadingSlots) return true;
    return isSlotBooked(slot) || isSlotPast(slot);
  };

  const allSlotsUnavailable =
    Boolean(data.date) &&
    !loadingSlots &&
    !loadingDraft &&
    timeSlots.every((slot) => isSlotBooked(slot) || isSlotPast(slot));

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

              {savedAddresses.length > 0 && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-4">
                  <p className="text-sm font-semibold text-gray-700 mb-3">Saved Addresses</p>
                  <div className="space-y-2">
                    {savedAddresses.map((addr) => (
                      <div key={addr.id} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl">
                        <button
                          type="button"
                          onClick={() => handleSelectSavedAddress(addr)}
                          className="flex-1 flex items-start gap-3 text-left hover:opacity-80 transition-opacity"
                        >
                          <MapPin className="w-5 h-5 text-gray-700 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{addr.selectedArea}</p>
                            <p className="text-xs text-gray-500">{addr.detailedAddress}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedAddress(addr.id)}
                          disabled={deletingAddressId === addr.id}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-8 mb-6">
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Location & Date</h1>
                <p className="text-gray-500 mb-6">Step 4: Where and when should we detailing your ride?</p>

                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-5 mb-8">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-gray-900 mt-0.5" />
                    <div>
                      <h3 className="text-blue-900 font-bold mb-1">Service Coverage</h3>
                      <p className="text-sm text-gray-900 leading-relaxed">
                        We currently provide mobile detailing across <strong>Klang Valley</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-8">
                  <div className="grid md:grid-cols-2 gap-8 items-start">
                    {/* Left column — Location */}
                    <div className="space-y-6">
                      <div>
                        <label className="flex items-center gap-2 mb-3 text-sm font-bold text-gray-700 uppercase tracking-wider">
                          <MapPin className="w-4 h-4" /> Service Area
                        </label>
                        <select
                          value={data.selectedArea}
                          onChange={(e) => handleChange("selectedArea", e.target.value)}
                          required
                          disabled={loadingDraft}
                          className={`w-full px-5 py-4 border-2 rounded-2xl focus:outline-none transition-all resize-none ${
                            isLocationValid === false ? "border-red-200 bg-red-50/30 focus:border-red-400" : isLocationValid === true ? "border-green-200 bg-green-50/30 focus:border-green-400" : "border-gray-100 bg-gray-50 focus:border-blue-500"
                          }`}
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
                        <label className="flex items-center gap-2 mb-3 text-sm font-bold text-gray-700 uppercase tracking-wider">
                          <MapPin className="w-4 h-4" /> Detailed Address
                        </label>
                        <textarea
                          value={data.detailedAddress}
                          onChange={(e) => handleChange("detailedAddress", e.target.value)}
                          placeholder="Unit number, building name, street address"
                          required
                          rows={3}
                          disabled={loadingDraft}
                          className="w-full px-5 py-4 border-2 rounded-2xl focus:outline-none transition-all resize-none border-gray-100 bg-gray-50 focus:border-blue-500"
                        />
                        {isLocationValid === false && (
                          <div className="mt-3 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-700">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            <p className="text-sm font-medium">{validationMessage}</p>
                          </div>
                        )}
                      </div>

                      <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-gray-900 font-semibold">
                          <Truck className="w-5 h-5" />
                          <span>Travel Fee</span>
                        </div>
                        <div className="text-blue-900 font-bold">
                          {data.selectedArea ? `RM ${data.travelFee}` : "Select an area"}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 py-1">
                        <input
                          type="checkbox"
                          id="saveAddress"
                          checked={saveAddress}
                          onChange={(e) => setSaveAddress(e.target.checked)}
                          className="w-4 h-4 accent-blue-600 cursor-pointer"
                        />
                        <label htmlFor="saveAddress" className="text-sm text-gray-600 cursor-pointer select-none">
                          Save this address for future bookings
                        </label>
                      </div>
                    </div>

                    {/* Right column — Date & Time */}
                    <div className="space-y-6">
                      <div>
                        <label className="flex items-center gap-2 mb-3 text-sm font-bold text-gray-700 uppercase tracking-wider">
                          <Calendar className="w-4 h-4" /> Scheduled Date
                        </label>
                        <input
                          type="date"
                          value={data.date}
                          onChange={(e) => handleChange("date", e.target.value)}
                          min={today}
                          required
                          disabled={loadingDraft}
                          className="w-full px-5 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-blue-500 outline-none transition-all"
                        />
                      </div>

                      {data.date && (
                        <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                          <label className="flex items-center gap-2 mb-4 text-sm font-bold text-gray-700 uppercase tracking-wider">
                            <Clock className="w-4 h-4" /> Select Time Slot
                            {loadingSlots && (
                              <span className="text-xs font-normal text-gray-400 normal-case">Checking availability...</span>
                            )}
                          </label>
                          {allSlotsUnavailable ? (
                            <div className="flex items-start gap-3 px-5 py-4 bg-red-50 border border-red-100 rounded-2xl text-red-700">
                              <Info className="w-5 h-5 shrink-0 mt-0.5" />
                              <p className="text-sm font-medium">No available slots for this date. Please choose another date.</p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-3">
                              {timeSlots.map((slot) => {
                                const disabled = isSlotDisabled(slot);
                                const booked = !loadingSlots && isSlotBooked(slot);
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => !disabled && handleChange("timeSlot", slot)}
                                    disabled={disabled}
                                    className={`px-3 py-3 rounded-xl border-2 text-sm font-bold transition-all text-center ${
                                      disabled
                                        ? "border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed"
                                        : data.timeSlot === slot
                                          ? "border-gray-900 bg-gray-900 text-white shadow-lg shadow-gray-100"
                                          : "border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200"
                                    }`}
                                  >
                                    <div>{slot}</div>
                                    {booked && (
                                      <div className="text-[10px] font-semibold mt-0.5 text-red-400">Unavailable</div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!isValid}
                    className="w-full bg-gray-900 text-white py-5 rounded-2xl font-black text-lg hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all shadow-xl shadow-gray-100"
                  >
                    Continue
                  </button>
                </form>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}


