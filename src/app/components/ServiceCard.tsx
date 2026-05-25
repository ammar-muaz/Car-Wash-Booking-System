import { Check } from "lucide-react";
import React from "react";

interface ServiceCardProps {
  name: string;
  price: number;
  duration: string;
  features: string[];
  selected: boolean;
  onSelect: () => void;
}

export function ServiceCard({ name, price, duration, features, selected, onSelect }: ServiceCardProps) {
  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-lg border-2 p-6 transition-all ${
        selected
          ? "border-blue-500 bg-gray-50"
          : "border-gray-200 bg-white hover:border-gray-300"
      }`}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="mb-1">{name}</h3>
          <p className="text-gray-600">{duration}</p>
        </div>
        <div className="text-right">
          <p className="text-gray-900">RM {price}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {features.map((feature, index) => (
          <li key={index} className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
            <span className="text-sm text-gray-700">{feature}</span>
          </li>
        ))}
      </ul>
      {selected && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-900">Selected</p>
        </div>
      )}
    </div>
  );
}
