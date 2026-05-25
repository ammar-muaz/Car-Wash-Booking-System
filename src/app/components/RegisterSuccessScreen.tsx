import React from "react";
import { Droplet } from "lucide-react";

interface RegisterSuccessScreenProps {
  onBackToLogin?: () => void;
}

export function RegisterSuccessScreen({
  onBackToLogin,
}: RegisterSuccessScreenProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center px-4 py-8">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        <div className="text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            <Droplet className="w-10 h-10 text-gray-900" />
            <h1 className="text-gray-900">Das Auto Spa</h1>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl text-gray-900">
              Account Created Successfully!
            </h2>
            <p className="text-gray-600">
              Please log in with your credentials to continue.
            </p>
          </div>
          <button
            onClick={onBackToLogin}
            className="w-full bg-gray-900 text-white py-3 rounded-lg hover:bg-gray-800 transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}
