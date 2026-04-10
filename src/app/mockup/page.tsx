"use client";

import { Key } from "lucide-react";

const DASHBOARD_SCREENSHOT = "/manager/home";

export default function MockupPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f3460] flex items-center justify-center p-8 lg:p-16">
      <div className="max-w-6xl w-full space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 backdrop-blur text-white">
              <Key size={24} />
            </div>
            <span className="text-3xl font-bold text-white tracking-tight">KeyStay</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold text-white leading-tight">
            The AI-powered booking system<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-rose-400">
              for small B&Bs
            </span>
          </h1>
          <p className="text-lg text-white/60 max-w-xl mx-auto">
            Set up in 15 minutes. Run from your phone. No spreadsheets. No chaos.
          </p>
        </div>

        {/* Desktop + Mobile mockup frames */}
        <div className="relative flex items-end justify-center gap-6">
          {/* Desktop frame */}
          <div className="relative">
            {/* Browser chrome */}
            <div className="bg-[#2a2a3e] rounded-t-xl px-4 py-2.5 flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-400/80" />
                <div className="h-3 w-3 rounded-full bg-yellow-400/80" />
                <div className="h-3 w-3 rounded-full bg-green-400/80" />
              </div>
              <div className="flex-1 mx-8">
                <div className="bg-white/10 rounded-full px-4 py-1 text-xs text-white/50 text-center">
                  keystay.io/manager/home
                </div>
              </div>
            </div>
            {/* Screenshot area */}
            <div className="bg-white rounded-b-xl overflow-hidden shadow-2xl shadow-black/40" style={{ width: 800, height: 500 }}>
              <iframe
                src="/manager/home"
                className="w-[1280px] h-[800px] origin-top-left border-0"
                style={{ transform: "scale(0.625)" }}
                title="Desktop dashboard"
              />
            </div>
          </div>

          {/* Mobile frame */}
          <div className="relative -ml-20 mb-0 z-10">
            {/* Phone bezel */}
            <div className="bg-[#1a1a2e] rounded-[2.5rem] p-3 shadow-2xl shadow-black/50">
              {/* Notch */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-6 bg-[#1a1a2e] rounded-b-2xl z-20" />
              {/* Screen */}
              <div className="bg-white rounded-[2rem] overflow-hidden" style={{ width: 240, height: 480 }}>
                <iframe
                  src="/manager/home"
                  className="w-[390px] h-[844px] origin-top-left border-0"
                  style={{ transform: "scale(0.615)" }}
                  title="Mobile dashboard"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Feature pills */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {[
            "🤖 AI Message Replies",
            "📱 Mobile-First",
            "🌍 4 Languages",
            "📋 Task Management",
            "📊 Real-Time Stats",
            "🔒 Secure & Isolated",
          ].map((f) => (
            <div key={f} className="bg-white/10 backdrop-blur text-white/90 text-sm font-medium px-4 py-2 rounded-full">
              {f}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
