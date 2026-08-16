"use client";

interface LoadingProps {
  label?: string;
}

export default function Loading({ label = "Loading…" }: LoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 px-6 py-8"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-blue-500" />
      <p className="text-sm text-gray-300">{label}</p>
      <span className="sr-only">Loading</span>
    </div>
  );
}