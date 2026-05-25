import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft, User, Car, Package, MapPin, Calendar, Clock,
  Camera, Upload, CheckCircle, AlertTriangle, X, FileText,
  Navigation, LayoutDashboard, MoreVertical,
  Settings, LogOut, Star, History, CalendarOff,
  Moon, Sun, HelpCircle
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";
import { HeaderBell } from "./HeaderBell";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarInset } from "./ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { useTheme } from "../../lib/ThemeContext";

interface Booking {
  id: string;
  bookingId: string;
  userId: string;
  customerName: string;
  service: string;
  date: string;
  timeSlot: string;
  address: string;
  carDetails: string;
  amount: number;
  status: "Pending" | "Confirmed" | "In Progress" | "Completed" | "Cancelled" | "Assigned" | "En Route" | "Issue/Delayed" | "Completion Pending";
  assignedTo?: string;
  aiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
  } | null;
  specialInstructions?: string;
  proofOfCompletion?: string;
  issueReport?: {
    reason: string;
    remarks: string;
    reportedAt: string;
  };
}

interface JobDetailsScreenProps {
  booking?: Booking;
  onBack?: () => void;
  onUpdateStatus?: (id: string, newStatus: Booking["status"]) => void;
  onUploadProof?: (id: string, imageUrl: string) => void;
  onReportIssue?: (id: string, reason: string, remarks: string) => void;
  onManageProfile?: () => void;
  onLogout?: () => void;
  providerName?: string;
  providerEmail?: string;
  onNavigateToHistory?: () => void;
  onNavigateToReviews?: () => void;
  onNavigateToLeave?: () => void;
  onGetHelp?: () => void;
}

export function JobDetailsScreen({
  booking,
  onBack,
  onUpdateStatus,
  onUploadProof,
  onManageProfile,
  onLogout,
  providerName,
  providerEmail,
  onNavigateToHistory,
  onNavigateToReviews,
  onNavigateToLeave,
  onGetHelp,
}: JobDetailsScreenProps) {
  const { theme, toggleTheme } = useTheme();
  const [localBooking, setLocalBooking] = useState<Booking | null>(booking || null);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isReady, setIsReady] = useState(true);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [proofImage, setProofImage] = useState<string | null>(booking?.proofOfCompletion || null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [focusTick, setFocusTick] = useState(0);
  const [renderKey, setRenderKey] = useState(0);
  const latestBookingRef = useRef<Booking | null>(booking || null);
  const latestProofFileRef = useRef<File | null>(null);
  const latestProofImageRef = useRef<string | null>(booking?.proofOfCompletion || null);
  const isSubmittingRef = useRef(false);
  const submitStartedAtRef = useRef<number | null>(null);

  const [jobReview, setJobReview] = useState<{ rating: number; comment: string | null } | null>(null);

  const localProviderName = providerName || "";
  const localProviderEmail = providerEmail || "";

  const loadBooking = useCallback(async () => {
    if (booking) {
      setLocalBooking((prev) => {
        if (!prev) return booking;
        const regressiveStatuses = ["Assigned", "Confirmed", "En Route"];
        const shouldKeepStatus =
          (prev.status === "In Progress" || prev.status === "Completion Pending") &&
          regressiveStatuses.includes(booking.status);
        return {
          ...booking,
          status: shouldKeepStatus ? prev.status : booking.status,
          proofOfCompletion: prev.proofOfCompletion || booking.proofOfCompletion,
        };
      });
      setProofImage((prev) => prev || booking.proofOfCompletion || null);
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
        .or(`assigned_provider_id.eq.${userData.user.id},assigned_to.ilike.${userData.user.email}`)
        .order("created_at", { ascending: false })
        .limit(1);

      if (!error && data && data[0]) {
        const row = data[0];
        setLocalBooking({
          id: row.id,
          bookingId: row.booking_id,
          userId: row.user_id,
          customerName: row.customer_name,
          service: row.service_name,
          date: row.scheduled_date,
          timeSlot: row.time_slot,
          address: row.address,
          carDetails: row.car_details,
          amount: Number(row.amount),
          status: row.status,
          assignedTo: row.assigned_to || undefined,
          aiAnalysis: row.ai_dirt_level ? { dirtLevel: row.ai_dirt_level } : null,
          specialInstructions: row.special_instructions || undefined,
          proofOfCompletion: row.proof_of_completion_url || undefined,
          issueReport: row.issue_reason ? {
                reason: row.issue_reason,
                remarks: row.issue_remarks || "",
                reportedAt: row.issue_reported_at || "",
              } : undefined,
        });
        setProofImage(row.proof_of_completion_url || null);
      }
      setLoading(false);
    };
    await load();
  }, [booking]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  useEffect(() => {
    latestBookingRef.current = localBooking;
  }, [localBooking]);

  useEffect(() => {
    latestProofFileRef.current = proofFile;
  }, [proofFile]);

  useEffect(() => {
    latestProofImageRef.current = proofImage;
  }, [proofImage]);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  const getProofStorageKey = (bookingId?: string) => `jobProofDraft:${bookingId || "latest"}`;

  const fileFromDataUrl = (dataUrl: string, name: string, type?: string, lastModified?: number) => {
    const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
    if (!match) return null;
    const mime = type || match[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], name, { type: mime, lastModified });
  };

  const restoreProofFromStorage = () => {
    const bookingId = localBooking?.bookingId;
    const key = getProofStorageKey(bookingId);
    const fallbackKey = getProofStorageKey();
    const stored = sessionStorage.getItem(key) || sessionStorage.getItem(fallbackKey);
    if (!stored || proofFile || proofImage) return;
    try {
      const parsed = JSON.parse(stored) as { name?: string; type?: string; lastModified?: number };
      if (parsed?.name) {
        setUploadError("Proof image needs to be reselected after leaving the page.");
      }
      if (stored && key !== fallbackKey && sessionStorage.getItem(fallbackKey)) {
        sessionStorage.removeItem(fallbackKey);
      }
    } catch (error) {
      console.warn("Failed to restore proof draft metadata", error);
    }
  };

  const resyncSubmitState = () => {
    if (!localBooking && latestBookingRef.current) {
      setLocalBooking(latestBookingRef.current);
    }
    if (!proofFile && latestProofFileRef.current) {
      setProofFile(latestProofFileRef.current);
    }
    if (!proofImage && latestProofImageRef.current) {
      setProofImage(latestProofImageRef.current);
    }
  };

  const recoverStuckSubmit = () => {
    if (!isSubmittingRef.current) return;
    const startedAt = submitStartedAtRef.current;
    if (!startedAt) return;
    if (Date.now() - startedAt < 20000) return;
    setIsSubmitting(false);
    isSubmittingRef.current = false;
    submitStartedAtRef.current = null;
    setUploadError("Upload timed out. Please try again.");
  };

  useEffect(() => {
    if (!localBooking) return;
    if (proofFile || proofImage) return;
    restoreProofFromStorage();
  }, [localBooking?.bookingId]);

  useEffect(() => {
    const handleFocus = () => {
      setIsReady(false);
      recoverStuckSubmit();
      restoreProofFromStorage();
      resyncSubmitState();
      if (loading && (proofFile || proofImage)) {
        setLoading(false);
      }
      setFocusTick((prev) => prev + 1);
      setRenderKey((prev) => prev + 1);
      loadBooking();
      supabase.auth.getSession().then(({ data }) => {
        setSessionExpired(!data.session);
      });
      setIsReady(true);
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadBooking, localBooking?.bookingId, proofFile, proofImage, loading, isSubmitting]);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setSessionExpired(true);
        setUploadError("Session expired. Please refresh to continue.");
      } else {
        setSessionExpired(false);
      }
    });
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        recoverStuckSubmit();
        restoreProofFromStorage();
        resyncSubmitState();
        if (loading && (proofFile || proofImage)) {
          setLoading(false);
        }
        setFocusTick((prev) => prev + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [localBooking?.bookingId, proofFile, proofImage, loading, isSubmitting]);

  useEffect(() => {
    if (!localBooking?.id) return;
    if (localBooking.status !== "Completed" && localBooking.status !== "Completion Pending") return;
    supabase
      .from("reviews")
      .select("rating, comment")
      .eq("booking_id", localBooking.id)
      .single()
      .then(({ data }) => { if (data) setJobReview(data); });
  }, [localBooking?.id, localBooking?.status]);

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Failed to read image"));
      };
      reader.onerror = () => reject(reader.error || new Error("Failed to read image"));
      reader.readAsDataURL(file);
    });

  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = src;
    });

  const compressDataUrl = async (dataUrl: string) => {
    const img = await loadImage(dataUrl);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not available");
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    return canvas.toDataURL("image/jpeg", 0.75);
  };

  const withTimeout = async <T,>(promise: Promise<T>, ms: number, message: string) => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), ms);
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  const uploadProofViaServer = async (file: File, bookingId: string) => {
    const dataUrl = await readFileAsDataUrl(file);
    const endpoint =
      (import.meta as { env?: Record<string, string> }).env?.VITE_UPLOAD_ENDPOINT ||
      "http://localhost:5174/api/upload-proof";
    const response = await withTimeout(
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataUrl,
          bookingId,
          bucket: "completion-proofs",
          folder: "proofs",
        }),
      }),
      10000,
      "Upload server timeout"
    );
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `Upload server failed (${response.status})`);
    }
    const payload = (await response.json()) as { publicUrl?: string; error?: string };
    if (payload.error) {
      throw new Error(payload.error);
    }
    if (!payload.publicUrl) {
      throw new Error("Upload server missing publicUrl");
    }
    return payload.publicUrl;
  };

  const buildUploadFile = async (file: File | null, imageUrl: string | null) => {
    if (file) {
      const dataUrl = await readFileAsDataUrl(file);
      const compressed = await compressDataUrl(dataUrl);
      return fileFromDataUrl(compressed, "proof.jpg");
    }
    if (imageUrl) {
      if (imageUrl.startsWith("data:")) {
        const compressed = await compressDataUrl(imageUrl);
        return fileFromDataUrl(compressed, "proof.jpg");
      }
      if (imageUrl.startsWith("blob:") || imageUrl.startsWith("http")) {
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        const dataUrl = await readFileAsDataUrl(new File([blob], "proof.jpg", { type: blob.type || "image/jpeg" }));
        const compressed = await compressDataUrl(dataUrl);
        return fileFromDataUrl(compressed, "proof.jpg");
      }
    }
    return null;
  };

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setProofFile(file);
      setUploadError("");
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        setProofImage(reader.result);
        const key = getProofStorageKey(localBooking?.bookingId);
        try {
          sessionStorage.setItem(
            key,
            JSON.stringify({
              name: file.name,
              type: file.type,
              lastModified: file.lastModified,
            })
          );
        } catch (error) {
          console.warn("Failed to store proof draft", error);
        }
      };
      reader.readAsDataURL(file);
    }
  }, [localBooking?.bookingId]);

  const handleSubmitCompletion = useCallback(async () => {
    console.log("Submit Initiated");
    if (isSubmittingRef.current) {
      if (isSubmitting) return;
      isSubmittingRef.current = false;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    submitStartedAtRef.current = Date.now();
    try {
      resyncSubmitState();
      let hasSession = false;
      try {
        const { data: cachedSession } = await withTimeout(
          supabase.auth.getSession(),
          8000,
          "Session Fetch Timeout"
        );
        hasSession = Boolean(cachedSession.session);
      } catch (error) {
        console.warn("Session fetch timed out; proceeding with existing auth.", error);
        hasSession = true;
      }
      if (!hasSession) {
        const { data: refreshedSession } = await withTimeout(
          supabase.auth.refreshSession(),
          8000,
          "Session Refresh Timeout"
        );
        hasSession = Boolean(refreshedSession.session);
      }
      if (!hasSession) {
        window.alert("Session expired. Please refresh.");
        return;
      }

      console.log("Submit clicked", {
        hasProofFile: Boolean(proofFile),
        hasProofImage: Boolean(proofImage),
        bookingId: localBooking?.bookingId,
        focusTick,
      });

      const bookingForSubmit = localBooking || latestBookingRef.current;
      const proofFileForSubmit = proofFile || latestProofFileRef.current;
      const proofImageForSubmit = proofImage || latestProofImageRef.current;

      if (!bookingForSubmit) {
        setUploadError("Job details are missing. Please refresh and try again.");
        return;
      }

      let uploadFile: File | null = null;
      try {
        uploadFile = await buildUploadFile(proofFileForSubmit, proofImageForSubmit);
      } catch (error) {
        console.warn("Failed to prepare proof image", error);
        setUploadError("Proof image could not be prepared. Please reselect the photo.");
        return;
      }
      if (!uploadFile) {
        setUploadError("Proof image is missing. Please reselect the photo.");
        return;
      }

      setUploadError("");
      setSubmitStatus("Uploading proof...");
      setIsSubmitting(true);

      console.log("Upload starting", { size: uploadFile.size, type: uploadFile.type });
      const publicUrl = await withTimeout(
        uploadProofViaServer(uploadFile, bookingForSubmit.id),
        60000,
        "Upload Timeout"
      );
      console.log("Upload finished", { publicUrl });
      setLocalBooking((prev) =>
        prev ? { ...prev, proofOfCompletion: publicUrl, status: "Completion Pending" } : prev
      );
      if (onUploadProof) {
        Promise.resolve(onUploadProof(bookingForSubmit.id, publicUrl)).catch((error) => {
          console.warn("onUploadProof failed", error);
        });
      }
      if (onUpdateStatus) {
        Promise.resolve(onUpdateStatus(bookingForSubmit.id, "Completion Pending")).catch((error) => {
          console.warn("onUpdateStatus failed", error);
        });
      }
      sessionStorage.removeItem(getProofStorageKey(bookingForSubmit.bookingId));
      setSubmitStatus("Proof submitted successfully.");
      setShowSuccessModal(true);
    } catch (error) {
      const rawMessage =
        error instanceof Error && error.message
          ? error.message
          : typeof error === "string"
            ? error
            : "Upload failed. Please try again.";
      setUploadError(rawMessage);
      window.alert(`Submission Error: ${rawMessage}`);
      console.error("Submission error:", error);
    } finally {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
      submitStartedAtRef.current = null;
    }
  }, [localBooking, proofFile, proofImage]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed": return "bg-green-100 text-green-700 border-green-300";
      case "In Progress": return "bg-yellow-100 text-yellow-700 border-yellow-300";
      case "Issue/Delayed": return "bg-red-100 text-red-700 border-red-300";
      default: return "bg-gray-100 text-gray-900 border-gray-300";
    }
  };

  const canProgressStatus = () => localBooking && ["Assigned", "En Route", "Confirmed"].includes(localBooking.status);

  const getNextStatus = (): Booking["status"] => {
    if (!localBooking) return "Pending";
    if (localBooking.status === "Assigned" || localBooking.status === "Confirmed") return "En Route";
    if (localBooking.status === "En Route") return "In Progress";
    return localBooking.status;
  };

  const getNextStatusLabel = () => {
    if (!localBooking) return "";
    if (localBooking.status === "Assigned" || localBooking.status === "Confirmed") return "Start Journey (En Route)";
    if (localBooking.status === "En Route") return "Begin Detailing (In Progress)";
    return "";
  };

  const getTodayLocalStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };

  const parseSlotStartTime = (timeSlot: string): Date | null => {
    const startPart = timeSlot.split(" - ")[0]?.trim();
    if (!startPart) return null;
    const match = startPart.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3].toUpperCase();
    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    const result = new Date();
    result.setHours(hours, minutes, 0, 0);
    return result;
  };

  const isActionable = (): boolean => {
    if (!localBooking) return false;
    const todayStr = getTodayLocalStr();
    const scheduledDate = localBooking.date;
    if (scheduledDate > todayStr) return false;
    if (scheduledDate === todayStr) {
      const slotStart = parseSlotStartTime(localBooking.timeSlot);
      if (slotStart && new Date() < slotStart) return false;
    }
    return true;
  };

  const getScheduleLockMessage = (): string => {
    if (!localBooking) return "";
    const todayStr = getTodayLocalStr();
    const scheduledDate = localBooking.date;
    if (scheduledDate > todayStr) return `Actions available on ${scheduledDate}`;
    if (scheduledDate === todayStr) {
      const slotStart = localBooking.timeSlot.split(" - ")[0]?.trim();
      return `Actions available from ${slotStart}`;
    }
    return "";
  };

  const mapsUrl = localBooking
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(localBooking.address)}`
    : "#";

  if (!localBooking) return null;

  const initials = localProviderName.split(" ").filter((p) => /^[a-zA-Z]/.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "P";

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
              <SidebarMenuButton onClick={onNavigateToReviews} tooltip="My Reviews">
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
                  <span className="truncate font-semibold">{localProviderName || "Provider"}</span>
                  <span className="truncate text-xs text-muted-foreground">{localProviderEmail}</span>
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
                        <span className="truncate font-semibold">{localProviderName || "Provider"}</span>
                        <span className="truncate text-xs text-muted-foreground">{localProviderEmail}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onManageProfile}>
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onGetHelp}><HelpCircle className="mr-2 h-4 w-4" /><span>Get Help</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onLogout} className="text-red-600 focus:text-red-600">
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
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-gray-500 hover:text-gray-900 font-semibold text-sm transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
          <div className="ml-auto"><HeaderBell /></div>
        </header>

        <div className="flex-1 overflow-y-auto" key={isReady ? "ready" : "reset"}>
          <main className="p-4 md:p-8">
            <div className="max-w-4xl mx-auto space-y-6">

              {/* Header */}
              <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Booking ID: {localBooking.bookingId}</p>
                  <h1 className="text-2xl font-bold text-gray-900">Job Detail Summary</h1>
                </div>
                <span className={`px-4 py-1.5 rounded-full text-sm font-bold border ${getStatusColor(localBooking.status)}`}>
                  {localBooking.status}
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {/* Customer & Vehicle */}
                <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-5 text-gray-900">
                    <User className="w-5 h-5" />
                    <h2 className="font-bold text-base">Customer & Vehicle</h2>
                  </div>
                  <div className="space-y-4" key={`submit-${focusTick}`}>
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase mb-1">Customer Name</p>
                      <p className="text-gray-800 font-medium">{localBooking.customerName}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase mb-1">Vehicle Details</p>
                      <div className="flex items-center gap-2 text-gray-800">
                        <Car className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="font-medium">{localBooking.carDetails}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Service Package */}
                <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-5 text-gray-900">
                    <Package className="w-5 h-5" />
                    <h2 className="font-bold text-base">Service Package</h2>
                  </div>
                  <div className="border border-gray-100 rounded-xl p-4">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-gray-800">{localBooking.service}</span>
                      <span className="text-xl font-black text-gray-900">RM {localBooking.amount}</span>
                    </div>
                    {localBooking.aiAnalysis && (
                      <span className="inline-block mt-2 text-[10px] px-2 py-1 bg-gray-100 text-gray-700 rounded-full font-bold">
                        AI Dirt Level: {localBooking.aiAnalysis.dirtLevel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Location & Schedule */}
              <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100 shadow-sm">
                <div className="flex items-center gap-2.5 mb-5 text-red-500">
                  <MapPin className="w-5 h-5" />
                  <h2 className="font-bold text-base">Location & Schedule</h2>
                </div>
                <div className="grid md:grid-cols-2 gap-8">
                  <div>
                    <p className="text-xs text-gray-400 font-bold uppercase mb-2">Service Location</p>
                    <p className="text-gray-800 font-medium leading-relaxed mb-3">{localBooking.address}</p>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-gray-700 font-semibold text-sm hover:text-gray-900 transition-colors"
                    >
                      <Navigation className="w-4 h-4" />Open in Google Maps
                    </a>
                  </div>
                  <div className="space-y-4 md:border-l md:border-gray-100 md:pl-8">
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase mb-1">Scheduled Date</p>
                      <div className="flex items-center gap-2 text-gray-800 font-medium">
                        <Calendar className="w-4 h-4 text-gray-400" />{localBooking.date}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase mb-1">Time Slot</p>
                      <div className="flex items-center gap-2 text-gray-800 font-medium">
                        <Clock className="w-4 h-4 text-gray-400" />{localBooking.timeSlot}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Special Instructions */}
              {localBooking.specialInstructions && (
                <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-4 text-orange-500">
                    <FileText className="w-5 h-5" />
                    <h2 className="font-bold text-base">Special Instructions</h2>
                  </div>
                  <p className="text-gray-700 bg-orange-50 p-4 rounded-xl border border-orange-100 text-sm italic">
                    "{localBooking.specialInstructions}"
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100 shadow-sm space-y-6">
                {canProgressStatus() && (
                  isActionable() ? (
                    <button
                      onClick={async () => {
                        const nextStatus = getNextStatus();
                        setLocalBooking((prev) => prev ? { ...prev, status: nextStatus } : prev);
                        if (onUpdateStatus) {
                          onUpdateStatus(localBooking.id, nextStatus);
                        } else {
                          await supabase.from("bookings").update({ status: nextStatus }).eq("id", localBooking.id);
                          setLocalBooking((prev) => prev ? { ...prev, status: nextStatus } : prev);
                        }
                      }}
                      className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle className="w-5 h-5" />{getNextStatusLabel()}
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <button
                        disabled
                        className="w-full py-4 bg-gray-100 text-gray-400 rounded-xl font-bold cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <CheckCircle className="w-5 h-5" />{getNextStatusLabel()}
                      </button>
                      <div className="flex items-center gap-2 px-4 py-3 bg-amber-50 border border-amber-100 rounded-xl text-sm text-amber-700 font-medium">
                        <Clock className="w-4 h-4 shrink-0" />
                        {getScheduleLockMessage()}
                      </div>
                    </div>
                  )
                )}

                {localBooking.status === "In Progress" && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                      <Camera className="w-5 h-5 text-gray-900" />Submit Job Completion
                    </h3>
                    {proofImage ? (
                      <div className="relative">
                        <img src={proofImage} alt="Proof" className="w-full h-64 object-cover rounded-xl border-2 border-gray-200" />
                        <button
                          onClick={() => {
                            setProofImage(null);
                            setProofFile(null);
                            sessionStorage.removeItem(getProofStorageKey(localBooking?.bookingId));
                          }}
                          className="absolute top-4 right-4 bg-red-500 text-white p-2 rounded-full shadow-xl"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor="job-proof-upload"
                        className="flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 transition-all"
                      >
                        <Upload className="w-10 h-10 text-gray-400 mb-2" />
                        <p className="text-sm font-bold text-gray-500">Click to capture work proof</p>
                        <input
                          id="job-proof-upload"
                          name="job-proof-upload"
                          type="file"
                          className="hidden"
                          accept="image/*"
                          capture="environment"
                          onChange={handleImageUpload}
                        />
                      </label>
                    )}
                    <button
                      onClick={handleSubmitCompletion}
                      aria-disabled={isSubmitting}
                      disabled={isSubmitting}
                      type="button"
                      style={{ pointerEvents: "auto" }}
                      key={renderKey}
                      className={`relative z-10 w-full py-4 rounded-xl font-bold transition-all ${
                        isSubmitting ? "bg-gray-100 text-gray-400" : "bg-gray-900 text-white hover:bg-gray-800"
                      }`}
                    >
                      {isSubmitting ? "Submitting... Please Wait" : "Complete & Submit Verification"}
                    </button>
                    {sessionExpired && (
                      <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
                        Session expired. Please refresh to continue.
                      </div>
                    )}
                    {submitStatus && (
                      <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700">
                        {submitStatus}
                      </div>
                    )}
                    {uploadError && (
                      <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                        {uploadError}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Customer Rating */}
              {jobReview && (
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                  <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                    Customer Rating
                  </h3>
                  <div className="flex items-center gap-2 mb-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-6 h-6 ${s <= jobReview.rating ? "fill-amber-400 text-amber-400" : "text-gray-200 fill-gray-200"}`}
                      />
                    ))}
                    <span className="ml-1 text-sm font-bold text-gray-700">{jobReview.rating} / 5</span>
                  </div>
                  {jobReview.comment && (
                    <p className="text-sm text-gray-600 italic">"{jobReview.comment}"</p>
                  )}
                </div>
              )}

              {/* Issue History */}
              {localBooking.issueReport && (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-red-700 font-bold mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />Active Issue Report
                  </h3>
                  <p className="text-sm text-red-600"><strong>Reason:</strong> {localBooking.issueReport.reason}</p>
                  {localBooking.issueReport.remarks && (
                    <p className="text-sm text-red-600 mt-1"><strong>Remarks:</strong> {localBooking.issueReport.remarks}</p>
                  )}
                  <p className="text-[10px] text-red-400 mt-2 italic">
                    Reported on {new Date(localBooking.issueReport.reportedAt).toLocaleString()}
                  </p>
                </div>
              )}

            </div>
          </main>
        </div>
      </SidebarInset>

      {/* SUCCESS MODAL */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50 border-4 border-green-100">
                <CheckCircle className="h-7 w-7 text-green-600" />
              </div>
              <h2 className="text-lg font-bold text-gray-900">Submitted Successfully!</h2>
              <p className="mt-1 text-sm text-gray-500 leading-relaxed">Your proof has been sent for verification.</p>
            </div>
            <button
              onClick={() => setShowSuccessModal(false)}
              className="w-full rounded-xl bg-gray-900 py-3 font-bold text-white hover:bg-gray-800 transition-all"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </SidebarProvider>
  );
}
