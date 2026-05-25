import { useState } from "react";
import { Droplet, Mail, Lock } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import React from "react";

interface TimeSlotProps {
  time: string;
  available: boolean;
  selected: boolean;
  onSelect: () => void;
}

export function TimeSlot({ time, available, selected, onSelect }: TimeSlotProps) {
  return (
    <button
      onClick={onSelect}
      disabled={!available}
      className={`px-4 py-3 rounded-lg border transition-all ${
        selected
          ? "bg-gray-800 text-white border-blue-500"
          : available
          ? "bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50"
          : "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
      }`}
    >
      {time}
    </button>
  );
}
