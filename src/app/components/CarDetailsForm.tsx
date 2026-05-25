import { useEffect, useState } from "react";
import { Car, History, Settings, MoreVertical, LayoutDashboard, Trash2, LogOut, Star, Moon, Sun, HelpCircle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { carTypes } from "../data/bookingOptions";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface SavedCar {
  id: string;
  carBrand: string;
  carModel: string;
  carType: string;
  plateNumber: string;
  carColor: string;
}

interface CarDetailsFormProps {
  userName?: string;
  onNext: (carDetails: {
    carBrand: string;
    carModel: string;
    carType: string;
    plateNumber: string;
    carColor: string;
  }, redirectMode?: "summary") => void;
  onBack: () => void;
  initialData?: {
    carBrand: string;
    carModel: string;
    carType: string;
    plateNumber: string;
    carColor: string;
  };
  redirectMode?: "summary";
  onViewHistory?: () => void;
  onViewReviews?: () => void;
  onManageProfile?: () => void;
  onLogout?: () => void;
  onGetHelp?: () => void;
}

export function CarDetailsForm({
  onNext,
  onBack,
  userName,
  initialData,
  redirectMode,
  onViewHistory,
  onViewReviews,
  onManageProfile,
  onLogout,
  onGetHelp,
}: CarDetailsFormProps) {
  const { theme, toggleTheme } = useTheme();
  const [carDetails, setCarDetails] = useState({
    carBrand: initialData?.carBrand || "",
    carModel: initialData?.carModel || "",
    carType: initialData?.carType || "",
    plateNumber: initialData?.plateNumber || "",
    carColor: initialData?.carColor || "",
  });
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [clearingDraft, setClearingDraft] = useState(false);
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

  // Saved cars state
  const [savedCars, setSavedCars] = useState<SavedCar[]>([]);
  const [saveCar, setSaveCar] = useState(false);
  const [deletingCarId, setDeletingCarId] = useState<string | null>(null);

  const hasInitialCarDetails = Boolean(
    initialData &&
      (initialData.carBrand ||
        initialData.carModel ||
        initialData.carType ||
        initialData.plateNumber ||
        initialData.carColor)
  );

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoadingDraft(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoadingDraft(false);
        return;
      }

      if (!userName) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", userData.user.id)
          .single();
        if (profile?.full_name && isMounted) setLocalName(profile.full_name);
        if (isMounted) setLocalEmail(profile?.email || userData.user.email || "");
      }

      // Load saved cars
      const { data: carsData } = await supabase
        .from("saved_cars")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (carsData && isMounted) {
        setSavedCars(carsData.map((c) => ({
          id: c.id,
          carBrand: c.car_brand,
          carModel: c.car_model,
          carType: c.car_type,
          plateNumber: c.plate_number,
          carColor: c.car_color || "",
        })));
      }

      // Load draft only if no initial data was passed
      if (!hasInitialCarDetails) {
        const { data, error } = await supabase
          .from("booking_drafts")
          .select("*")
          .eq("user_id", userData.user.id)
          .order("updated_at", { ascending: false })
          .limit(1);
        if (!error && data && data[0] && isMounted) {
          setCarDetails({
            carBrand: data[0].car_brand || "",
            carModel: data[0].car_model || "",
            carType: data[0].car_type || "",
            plateNumber: data[0].plate_number || "",
            carColor: data[0].car_color || "",
          });
        }
      }
      setLoadingDraft(false);
    };
    loadData();
    return () => { isMounted = false; };
  }, [userName, hasInitialCarDetails]);

  const handleChange = (field: string, value: string) => {
    setCarDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelectSavedCar = (car: SavedCar) => {
    setCarDetails({
      carBrand: car.carBrand,
      carModel: car.carModel,
      carType: car.carType,
      plateNumber: car.plateNumber,
      carColor: car.carColor,
    });
  };

  const handleDeleteSavedCar = async (carId: string) => {
    setDeletingCarId(carId);
    await supabase.from("saved_cars").delete().eq("id", carId);
    setSavedCars((prev) => prev.filter((c) => c.id !== carId));
    setDeletingCarId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from("booking_drafts").upsert({
        user_id: userData.user.id,
        car_brand: carDetails.carBrand,
        car_model: carDetails.carModel,
        car_type: carDetails.carType,
        plate_number: carDetails.plateNumber,
        car_color: carDetails.carColor,
        updated_at: new Date().toISOString(),
      });

      if (saveCar) {
        const alreadySaved = savedCars.some(
          (c) => c.plateNumber.toUpperCase() === carDetails.plateNumber.toUpperCase()
        );
        if (!alreadySaved) {
          const { data: newCar } = await supabase
            .from("saved_cars")
            .insert({
              user_id: userData.user.id,
              car_brand: carDetails.carBrand,
              car_model: carDetails.carModel,
              car_type: carDetails.carType,
              plate_number: carDetails.plateNumber,
              car_color: carDetails.carColor,
            })
            .select()
            .single();
          if (newCar) {
            setSavedCars((prev) => [{
              id: newCar.id,
              carBrand: newCar.car_brand,
              carModel: newCar.car_model,
              carType: newCar.car_type,
              plateNumber: newCar.plate_number,
              carColor: newCar.car_color || "",
            }, ...prev]);
          }
        }
      }
    }
    onNext(carDetails, redirectMode);
  };

  const handleClearDraft = async () => {
    setClearingDraft(true);
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from("booking_drafts").delete().eq("user_id", userData.user.id);
    }
    setCarDetails({ carBrand: "", carModel: "", carType: "", plateNumber: "", carColor: "" });
    setSaveCar(false);
    setClearingDraft(false);
  };

  const isValid = carDetails.carBrand && carDetails.carModel && carDetails.carType && carDetails.plateNumber;
  const initials = localName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";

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
              <SidebarMenuButton tooltip="Book a Car Wash" className="bg-gray-900 text-white hover:bg-gray-800 hover:text-white">
                <Car />
                <span>Book a Car Wash</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onViewHistory} tooltip="Booking History">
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
          <div className="max-w-2xl mx-auto">

            {/* Saved Cars */}
            {savedCars.length > 0 && (
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-4">
                <p className="text-sm font-semibold text-gray-700 mb-3">My Saved Cars</p>
                <div className="space-y-2">
                  {savedCars.map((car) => (
                    <div
                      key={car.id}
                      className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSavedCar(car)}
                        className="flex-1 flex items-start gap-3 text-left hover:opacity-80 transition-opacity"
                      >
                        <Car className="w-5 h-5 text-gray-700 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{car.carBrand} {car.carModel}</p>
                          <p className="text-xs text-gray-500">{car.plateNumber} &middot; {car.carType}{car.carColor ? ` · ${car.carColor}` : ""}</p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedCar(car.id)}
                        disabled={deletingCarId === car.id}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center">
                  <Car className="w-6 h-6 text-gray-900" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">Car Details</h1>
                  <p className="text-gray-500">Tell us about your vehicle</p>
                </div>
              </div>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Car Brand *</label>
                    <input type="text" value={carDetails.carBrand} onChange={(e) => handleChange("carBrand", e.target.value)} placeholder="Toyota" required disabled={loadingDraft} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Car Model *</label>
                    <input type="text" value={carDetails.carModel} onChange={(e) => handleChange("carModel", e.target.value)} placeholder="Camry" required disabled={loadingDraft} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Car Type *</label>
                  <select value={carDetails.carType} onChange={(e) => handleChange("carType", e.target.value)} required disabled={loadingDraft} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all">
                    <option value="">Select car type</option>
                    {carTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">License Plate Number *</label>
                  <input type="text" value={carDetails.plateNumber} onChange={(e) => handleChange("plateNumber", e.target.value.toUpperCase())} placeholder="WXY 2003" required disabled={loadingDraft} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all uppercase font-mono" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Car Color <span className="text-gray-400 font-normal">(Optional)</span></label>
                  <input type="text" value={carDetails.carColor} onChange={(e) => handleChange("carColor", e.target.value)} placeholder="White" disabled={loadingDraft} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-500 focus:bg-white transition-all" />
                </div>

                {/* Save car checkbox */}
                <div className="flex items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    id="saveCar"
                    checked={saveCar}
                    onChange={(e) => setSaveCar(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                  <label htmlFor="saveCar" className="text-sm text-gray-600 cursor-pointer select-none">
                    Save this car for future bookings
                  </label>
                </div>

                <div className="pt-2 space-y-3">
                  <button type="submit" disabled={!isValid} className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-all shadow-lg shadow-gray-100">
                    Next: Select Service
                  </button>
                  <button type="button" onClick={handleClearDraft} disabled={clearingDraft || loadingDraft} className="w-full text-gray-500 py-3 font-medium hover:text-gray-700 transition-colors">
                    {clearingDraft ? "Clearing..." : "Clear form"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
