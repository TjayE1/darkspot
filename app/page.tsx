"use client";

import dynamic from "next/dynamic";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

export default function Home() {
  return (
    <main className="flex h-dvh w-full flex-col bg-[#0a0a12] text-white">
      <header className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
        <h1 className="text-2xl font-bold">DarkSpot 🌌</h1>
        <span className="text-xs text-gray-400 sm:text-sm">
          Find the best dark-sky stargazing locations.
        </span>
      </header>
      <div className="relative min-h-0 flex-1">
        <MapView />
      </div>
    </main>
  );
}