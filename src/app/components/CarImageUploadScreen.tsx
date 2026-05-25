import { useEffect, useState } from "react";
import {
  ChevronLeft, Camera, Sparkles, X,
  Menu, MoreVertical, UserCog, LogOut, LayoutDashboard,
  Car, History, Star
} from "lucide-react";
import { uploadPublicImage } from "../../lib/storage";
import { supabase } from "../../lib/supabaseClient";
import React from "react";

interface CarImageUploadScreenProps {
  onAnalysisComplete: (analysis: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
    imageUrl: string;
  }) => void;
  onSkip: () => void;
  onBack: () => void;
  initialAiAnalysis?: {
    dirtLevel: "Clean" | "Moderate" | "Very Dirty";
    imageUrl: string;
  } | null;
  // Added props for layout consistency
  onLogout?: () => void;
  onManageProfile?: () => void;
  onViewHistory?: () => void;
  onViewReviews?: () => void;
}

export function CarImageUploadScreen({
  onAnalysisComplete,
  onSkip,
  onBack,
  initialAiAnalysis,
  onLogout,
  onManageProfile,
  onViewHistory,
  onViewReviews,
}: CarImageUploadScreenProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(initialAiAnalysis?.imageUrl || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{ dirtLevel: "Clean" | "Moderate" | "Very Dirty"; imageUrl: string } | null>(null);

  // Layout states
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");

  const hasInitialAiImage = Boolean(initialAiAnalysis?.imageUrl);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      setLoadingDraft(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoadingDraft(false);
        return;
      }

      // Load Profile for name
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", userData.user.id)
        .single();

      if (profile?.full_name && isMounted) setUserName(profile.full_name);
      if (profile?.email && isMounted) setUserEmail(profile.email);

      // Load Draft
      if (!hasInitialAiImage) {
        const { data: draft, error } = await supabase
          .from("booking_drafts")
          .select("ai_image_url")
          .eq("user_id", userData.user.id)
          .single();
        
        if (!error && draft?.ai_image_url && isMounted) {
          setSelectedImage(draft.ai_image_url);
        }
      }
      setLoadingDraft(false);
    };

    loadData();
    return () => { isMounted = false; };
  }, [hasInitialAiImage]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setSelectedImage(previewUrl);
      setUploadError("");
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile || !selectedImage) return;
    setAnalyzing(true);
    setUploadError("");

    try {
      // Convert file to base64 for AI analysis
      const imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(",")[1]); // strip data:...;base64, prefix
        };
        reader.onerror = reject;
        reader.readAsDataURL(selectedFile);
      });

      // Call AI analysis endpoint
      const aiRes = await fetch("/api/analyze-car", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mediaType: selectedFile.type }),
      });

      if (!aiRes.ok) {
        const err = await aiRes.json().catch(() => ({ error: "Analysis failed" }));
        throw new Error(err.error || "Analysis failed");
      }

      const { dirtLevel } = await aiRes.json() as { dirtLevel: "Clean" | "Moderate" | "Very Dirty" };

      // Upload image to storage
      const publicUrl = await uploadPublicImage("car-images", selectedFile, "ai-analysis");

      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        await supabase.from("booking_drafts").upsert({
          user_id: userData.user.id,
          ai_image_url: publicUrl,
          ai_dirt_level: dirtLevel,
          updated_at: new Date().toISOString(),
        });
      }

      setAnalysisResult({ dirtLevel, imageUrl: publicUrl });
    } catch (error) {
      console.error("Analysis failed", error);
      setUploadError(error instanceof Error ? error.message : "Analysis failed. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRemoveImage = () => {
    if (selectedImage?.startsWith("blob:")) URL.revokeObjectURL(selectedImage);
    setSelectedImage(null);
    setSelectedFile(null);
    setAnalysisResult(null);
  };

  const handleReanalyze = () => {
    setAnalysisResult(null);
    setUploadError("");
  };

  const initials = userName.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* SIDEBAR */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 bg-white border-r border-gray-200 transition-all duration-300 overflow-hidden md:relative md:inset-auto md:z-auto flex flex-col ${isSidebarOpen ? "w-64 translate-x-0" : "w-64 -translate-x-full md:w-16 md:translate-x-0 collapsed"}`}>
        <div className={`flex items-center h-16 border-b border-gray-100 shrink-0 ${isSidebarOpen ? "gap-3 px-6" : "justify-center"}`}>
          <Sparkles className="w-6 h-6 text-gray-900 shrink-0" />
          {isSidebarOpen && <span className="text-xl font-bold text-gray-800">Das Auto Spa</span>}
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <button onClick={onBack} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 transition-all">
            <LayoutDashboard className="w-5 h-5" />
            {isSidebarOpen && <span className="font-medium">Dashboard</span>}
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gray-900 text-white shadow-md shadow-blue-200">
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
                      <UserCog className="w-4 h-4 text-gray-400" /> Manage Profile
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
          <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors">
            <ChevronLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <main className="p-4 md:p-8">
            <div className="max-w-2xl mx-auto">
              <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-gray-800">AI Car Analysis</h1>
                    <p className="text-gray-500">Step 2: Analysis for smart recommendation</p>
                  </div>
                </div>

                <div className="bg-purple-50 border border-purple-100 rounded-2xl p-5 mb-8">
                  <h3 className="text-purple-900 font-bold mb-2">How it works</h3>
                  <ul className="space-y-2 text-sm text-purple-700">
                    <li className="flex items-start gap-2"><span>•</span> <span>Upload a clear photo of your vehicle's exterior.</span></li>
                    <li className="flex items-start gap-2"><span>•</span> <span>Our AI detects the dirt level.</span></li>
                    <li className="flex items-start gap-2"><span>•</span> <span>Get a personalized package recommendation instantly.</span></li>
                  </ul>
                </div>

                {analysisResult ? (
                  /* ── ANALYSIS RESULT ── */
                  <div className="mb-8">
                    <div className="relative rounded-3xl overflow-hidden border-4 border-white shadow-xl mb-6">
                      <img src={selectedImage!} alt="Analyzed car" className="w-full h-56 object-cover" />
                    </div>

                    {/* Result card */}
                    <div className={`rounded-2xl border-2 p-5 mb-6 ${
                      analysisResult.dirtLevel === "Clean"
                        ? "bg-green-50 border-green-200"
                        : analysisResult.dirtLevel === "Moderate"
                        ? "bg-yellow-50 border-yellow-200"
                        : "bg-red-50 border-red-200"
                    }`}>
                      <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-2">Analysis Result</p>
                      <div className="flex items-center gap-3 mb-3">
                        <span className={`text-3xl font-extrabold ${
                          analysisResult.dirtLevel === "Clean"
                            ? "text-green-600"
                            : analysisResult.dirtLevel === "Moderate"
                            ? "text-yellow-600"
                            : "text-red-600"
                        }`}>
                          {analysisResult.dirtLevel}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          analysisResult.dirtLevel === "Clean"
                            ? "bg-green-100 text-green-700"
                            : analysisResult.dirtLevel === "Moderate"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-red-100 text-red-700"
                        }`}>
                          {analysisResult.dirtLevel === "Clean"
                            ? "Minimal dust detected"
                            : analysisResult.dirtLevel === "Moderate"
                            ? "Noticeable dirt or grime"
                            : "Heavy mud or thick stains"}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        {analysisResult.dirtLevel === "Clean"
                          ? "Your car looks well-maintained. A basic wash should be sufficient."
                          : analysisResult.dirtLevel === "Moderate"
                          ? "Your car has visible dirt. A standard wash is recommended."
                          : "Your car needs a thorough cleaning. A premium wash package is recommended."}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3">
                      <button
                        onClick={() => onAnalysisComplete(analysisResult)}
                        className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-lg flex items-center justify-center gap-2"
                      >
                        <Sparkles className="w-5 h-5" />
                        Use Recommendation
                      </button>
                      <button
                        onClick={handleReanalyze}
                        className="w-full bg-white text-gray-700 py-3.5 rounded-2xl font-semibold hover:bg-gray-50 transition-all border border-gray-200"
                      >
                        Re-analyze
                      </button>
                    </div>
                  </div>
                ) : !selectedImage ? (
                  <div className="border-2 border-dashed border-gray-200 rounded-3xl p-12 text-center mb-8 hover:border-blue-400 hover:bg-gray-50/30 transition-all group">
                    <label className="cursor-pointer">
                      <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                      <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                        <Camera className="w-10 h-10 text-gray-400" />
                      </div>
                      <p className="text-lg font-bold text-gray-800 mb-1">Click to Upload Image</p>
                      <p className="text-sm text-gray-500">Supports: JPG, PNG (Max 10MB)</p>
                    </label>
                  </div>
                ) : (
                  <div className="mb-8">
                    <div className="relative rounded-3xl overflow-hidden border-4 border-white shadow-xl group">
                      <img src={selectedImage} alt="Car preview" className="w-full h-72 object-cover transition-transform duration-500 group-hover:scale-105" />
                      <button onClick={handleRemoveImage} className="absolute top-4 right-4 bg-white/90 backdrop-blur rounded-full p-2 shadow-lg hover:bg-red-500 hover:text-white transition-all">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <button
                      onClick={handleAnalyze}
                      disabled={analyzing || loadingDraft}
                      className="w-full mt-6 bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-gray-800 disabled:opacity-50 transition-all shadow-lg shadow-gray-100 flex items-center justify-center gap-2"
                    >
                      {analyzing ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>AI is analyzing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5" />
                          <span>Analyze Car with AI</span>
                        </>
                      )}
                    </button>
                    {uploadError && <p className="mt-4 text-sm text-red-600 text-center font-medium bg-red-50 p-2 rounded-lg">{uploadError}</p>}
                  </div>
                )}

                {!analysisResult && (
                  <button
                    onClick={onSkip}
                    disabled={analyzing}
                    className="w-full bg-gray-50 text-gray-600 py-4 rounded-2xl font-bold hover:bg-gray-100 transition-all border border-gray-100"
                  >
                    Skip AI & Choose Package Manually
                  </button>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}


