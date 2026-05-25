import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { NotificationBell } from "./NotificationBell";

export function HeaderBell() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id);
    });
  }, []);

  if (!userId) return null;

  return (
    <NotificationBell
      userId={userId}
      onSeeMore={() =>
        window.dispatchEvent(new CustomEvent("das-navigate", { detail: "notifications" }))
      }
    />
  );
}
