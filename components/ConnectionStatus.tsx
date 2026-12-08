"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

const RECONNECT_DISPLAY_DELAY = 2000;

export default function ConnectionStatus({
  status,
  message,
  reconnect,
  error,
}: {
  status: string;
  message: string;
  reconnect: () => void;
  error?: string;
}) {
  const [showReconnect, setShowReconnect] = useState(false);

  const connectionProblem = status !== "connected";

  useEffect(() => {
    if (!connectionProblem) {
      setShowReconnect(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setShowReconnect(true);
    }, RECONNECT_DISPLAY_DELAY);

    return () => window.clearTimeout(timer);
  }, [connectionProblem]);

  if (!connectionProblem || !showReconnect) return null;

  return (
    <div
      role="status"
      className="relative z-20 mx-auto my-3 max-w-lg rounded-2xl bg-white p-4 text-center text-slate-800 shadow dark:bg-slate-800 dark:text-slate-100"
    >
      <p className="font-black">
        {status === "loading"
          ? "Connecting to room..."
          : status === "reconnecting"
            ? "Reconnecting..."
            : "Something went wrong"}
      </p>

      {(message || error) && (
        <p className="mt-1 break-words text-sm">
          {message || error}
        </p>
      )}

      <button
        type="button"
        onClick={reconnect}
        className="mt-2 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 font-bold text-white"
      >
        <RefreshCw className="h-4 w-4" />
        Reconnect now
      </button>

      <button
        type="button"
        onClick={() => window.location.reload()}
        className="ml-2 mt-2 rounded-xl px-3 py-2 text-sm font-bold underline"
      >
        Reload page
      </button>
    </div>
  );
}