import { Calendar, Clock, Car, Trash2 } from "lucide-react";
import React from "react";

interface Booking {
  id: string;
  service: string;
  date: string;
  time: string;
  vehicle: string;
  price: number;
}

interface BookingCardProps {
  booking: Booking;
  onDelete: (id: string) => void;
}

export function BookingCard({ booking, onDelete }: BookingCardProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="mb-1">{booking.service}</h3>
          <p className="text-gray-900">RM {booking.price}</p>
        </div>
        <button
          onClick={() => onDelete(booking.id)}
          className="text-gray-400 hover:text-red-500 transition-colors"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Calendar className="w-4 h-4" />
          <span>{booking.date}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Clock className="w-4 h-4" />
          <span>{booking.time}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Car className="w-4 h-4" />
          <span>{booking.vehicle}</span>
        </div>
      </div>
    </div>
  );
}
