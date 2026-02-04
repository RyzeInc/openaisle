"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  SignedIn,
  SignedOut,
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import {
  ShieldCheck,
  Lock,
  MapPin,
  ListChecks,
  Scan,
  Users,
  ChevronRight,
  Apple,
  Play,
  ExternalLink,
  Heart,
  Award,
  TrendingUp,
  Store,
  ArrowRight,
} from "lucide-react";

// Simulated live ticker data
const tickerMessages = [
  { user: "SarahK", action: "saved $4.12 on infant formula", location: "Chicago" },
  { user: "MikeT", action: "verified eggs at $3.25", location: "4th St. Market" },
  { user: "JennaM", action: "saved $2.89 on cereal", location: "Brooklyn" },
  { user: "CarlosR", action: "found $1.50 cheaper milk", location: "Austin" },
  { user: "EmmaL", action: "verified bread at $2.99", location: "Pike Place" },
  { user: "DavidW", action: "saved $5.23 on baby food", location: "Seattle" },
];

// Counter component for animated numbers
function AnimatedCounter({ end, duration = 2000, prefix = "", suffix = "" }: { 
  end: number; 
  duration?: number; 
  prefix?: string; 
  suffix?: string;
}) {
  const [count, setCount] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasStarted) {
          setHasStarted(true);
        }
      },
      { threshold: 0.1 }
    );

    const element = document.getElementById(`counter-${end}`);
    if (element) observer.observe(element);

    return () => observer.disconnect();
  }, [end, hasStarted]);

  useEffect(() => {
    if (!hasStarted) return;

    let startTime: number | null = null;
    const animate = (currentTime: number) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      setCount(Math.floor(progress * end));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [hasStarted, end, duration]);

  return (
    <span id={`counter-${end}`}>
      {prefix}{count.toLocaleString()}{suffix}
    </span>
  );
}

// Live Ticker Component
function LiveTicker() {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % tickerMessages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-emerald-500/10 py-3 border-y border-emerald-500/20">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-2">
        <span className="relative flex h-2 w-2 mr-1">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-lg shadow-emerald-500/50"></span>
        </span>
        <p className="text-sm text-gray-700 dark:text-gray-300 animate-fade-in">
          <span className="font-semibold text-emerald-600">@{tickerMessages[currentIndex].user}</span>
          {" "}{tickerMessages[currentIndex].action} in{" "}
          <span className="font-medium">{tickerMessages[currentIndex].location}</span>
        </p>
      </div>
    </div>
  );
}

// Navigation Component
function Navigation() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "glass-nav shadow-sm border-b border-gray-200/50 dark:border-gray-700/50"
          : "bg-transparent"
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative">
              <Image
                src="/icons/icon-192.png"
                alt="OpenAisle"
                width={36}
                height={36}
                className="rounded-xl transition-transform group-hover:scale-105"
              />
            </div>
            <span className="text-xl font-bold tracking-tight">
              <span className="text-[#4f6cff]">Open</span>
              <span className="text-gray-900 dark:text-white">Aisle</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <Link href="#mission" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#4f6cff] transition-colors">
              The PBC Charter
            </Link>
            <Link href="#features" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#4f6cff] transition-colors">
              Live Price Map
            </Link>
            <Link href="#impact" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#4f6cff] transition-colors">
              Community Impact
            </Link>
            <Link href="#families" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#4f6cff] transition-colors">
              For Families
            </Link>
          </div>

          {/* Auth & CTA */}
          <div className="flex items-center gap-3">
            <SignedOut>
              <SignInButton mode="modal">
                <button className="hidden sm:inline-flex text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#4f6cff] transition-colors">
                  Sign in
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="inline-flex items-center gap-2 bg-[#10b981] hover:bg-[#059669] text-white px-4 py-2 rounded-full text-sm font-semibold transition-all hover:shadow-lg hover:shadow-emerald-500/25">
                  Start Saving Today
                  <ArrowRight className="w-4 h-4" />
                </button>
              </SignUpButton>
            </SignedOut>
            <SignedIn>
              <Link
                href="https://scan.openaisle.app"
                className="inline-flex items-center gap-2 bg-[#10b981] hover:bg-[#059669] text-white px-4 py-2 rounded-full text-sm font-semibold transition-all hover:shadow-lg hover:shadow-emerald-500/25"
              >
                Open App
                <ArrowRight className="w-4 h-4" />
              </Link>
              <UserButton />
            </SignedIn>
          </div>
        </div>
      </nav>
    </header>
  );
}

// Hero Section
function HeroSection() {
  return (
    <section className="relative pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-emerald-50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-800" />
      <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-30 dark:opacity-10" />
      
      {/* Floating elements */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-blue-400/20 rounded-full blur-3xl animate-float" />
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl animate-float-delayed" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Copy */}
          <div className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 bg-blue-100 dark:bg-blue-900/30 text-[#4f6cff] px-4 py-1.5 rounded-full text-sm font-medium mb-6">
              <ShieldCheck className="w-4 h-4" />
              Public Benefit Corporation
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-gray-900 dark:text-white leading-tight">
              Price Transparency{" "}
              <span className="text-[#4f6cff]">for the Public Good.</span>
            </h1>
            
            <p className="mt-6 text-lg sm:text-xl text-gray-600 dark:text-gray-300 leading-relaxed max-w-2xl">
              OpenAisle is a Public Benefit Corporation. We don't answer to shareholders; we answer to{" "}
              <span className="font-semibold text-gray-900 dark:text-white">shoppers</span>. 
              Access real-time, community-verified grocery prices so no family ever overpays for essentials again.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <SignedOut>
                <SignUpButton mode="modal">
                  <button className="inline-flex items-center justify-center gap-2 bg-[#4f6cff] hover:bg-[#3d5ae8] text-white px-6 py-3.5 rounded-2xl text-base font-semibold transition-all hover:shadow-xl hover:shadow-blue-500/25 hover:-translate-y-0.5">
                    <Apple className="w-5 h-5" />
                    Download for iOS
                  </button>
                </SignUpButton>
              </SignedOut>
              <SignedIn>
                <Link
                  href="https://scan.openaisle.app"
                  className="inline-flex items-center justify-center gap-2 bg-[#4f6cff] hover:bg-[#3d5ae8] text-white px-6 py-3.5 rounded-2xl text-base font-semibold transition-all hover:shadow-xl hover:shadow-blue-500/25 hover:-translate-y-0.5"
                >
                  <Scan className="w-5 h-5" />
                  Open Scanner
                </Link>
              </SignedIn>
              <Link
                href="#impact"
                className="inline-flex items-center justify-center gap-2 border-2 border-gray-200 dark:border-gray-700 hover:border-[#4f6cff] text-gray-700 dark:text-gray-200 px-6 py-3.5 rounded-2xl text-base font-semibold transition-all hover:bg-blue-50 dark:hover:bg-blue-900/20"
              >
                View Local Impact Report
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>

            {/* Trust badges */}
            <div className="mt-10 flex items-center gap-6 justify-center lg:justify-start text-sm text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#10b981]" />
                <span>80M+ Users</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#10b981]" />
                <span>$14M Saved</span>
              </div>
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#10b981]" />
                <span>50K+ Stores</span>
              </div>
            </div>
          </div>

          {/* Right: Phone mockup */}
          <div className="relative flex justify-center lg:justify-end">
            <div className="relative">
              {/* Phone frame */}
              <div className="relative w-[280px] sm:w-[320px] h-[580px] sm:h-[640px] bg-gray-900 rounded-[3rem] p-3 shadow-2xl shadow-gray-900/30">
                <div className="absolute top-8 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-full z-10" />
                <div className="w-full h-full bg-white rounded-[2.5rem] overflow-hidden relative">
                  {/* App UI mockup */}
                  <div className="absolute inset-0 bg-gradient-to-b from-blue-50 to-white p-4">
                    <div className="flex items-center justify-between mb-4 mt-6">
                      <span className="text-xs font-semibold text-gray-400">PRICE CHECK</span>
                      <span className="text-xs text-[#10b981] font-medium">✓ Verified</span>
                    </div>
                    
                    {/* Product card */}
                    <div className="bg-white rounded-2xl shadow-lg p-4 border border-gray-100">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 bg-blue-100 rounded-xl flex items-center justify-center text-2xl">
                          🥛
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 text-sm">Organic Whole Milk</h3>
                          <p className="text-xs text-gray-500">1 Gallon • Horizon</p>
                          <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-2xl font-bold text-gray-900 price-verified cursor-pointer">$4.99</span>
                            <span className="text-sm text-gray-400 line-through">$5.49</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-4 flex items-center justify-between bg-emerald-50 rounded-xl p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-[#10b981] rounded-full flex items-center justify-center">
                            <TrendingUp className="w-3 h-3 text-white" />
                          </div>
                          <span className="text-sm font-medium text-[#10b981]">Save $0.50</span>
                        </div>
                        <span className="text-xs text-gray-500">vs. avg price</span>
                      </div>
                    </div>

                    {/* Store comparison */}
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Nearby Prices</p>
                      {[
                        { store: "Trader Joe's", price: "$4.99", distance: "0.2 mi", best: true, verified: true },
                        { store: "Whole Foods", price: "$5.49", distance: "0.4 mi", best: false, verified: true },
                        { store: "Safeway", price: "$5.29", distance: "0.8 mi", best: false, verified: false },
                      ].map((item, i) => (
                        <div key={i} className={`flex items-center justify-between p-3 rounded-xl transition-all hover:scale-[1.02] cursor-pointer ${item.best ? "bg-emerald-50 border border-emerald-200" : "bg-gray-50"}`}>
                          <div className="flex items-center gap-2">
                            {item.best && <span className="text-emerald-500 text-xs">★</span>}
                            <span className={`text-sm ${item.best ? "font-semibold text-gray-900" : "text-gray-600"}`}>{item.store}</span>
                            {item.verified && <span className="text-[10px] text-emerald-600">✓</span>}
                          </div>
                          <div className="text-right">
                            <span className={`text-sm font-semibold price-verified ${item.best ? "text-[#10b981]" : "text-gray-700"}`}>{item.price}</span>
                            <p className="text-xs text-gray-400">{item.distance}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating notification */}
              <div className="absolute -left-4 sm:-left-16 top-1/3 bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-4 max-w-[200px] animate-float border border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 bg-[#10b981] rounded-full flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-xs font-semibold text-[#10b981]">Better Deal Found!</span>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  This is <span className="font-bold">$1.50 cheaper</span> at the store 0.4 miles away.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// PBC Advantage Section
function PBCAdvantageSection() {
  const cards = [
    {
      icon: <ShieldCheck className="w-8 h-8" />,
      title: "No Corporate Bias",
      description: "We don't take kickbacks from grocery chains. Our data is powered by people, for people.",
      color: "blue",
    },
    {
      icon: <Lock className="w-8 h-8" />,
      title: "Data Privacy First",
      description: "Your shopping habits aren't for sale. As a PBC, your privacy is baked into our legal charter.",
      color: "emerald",
    },
    {
      icon: <MapPin className="w-8 h-8" />,
      title: "Aisle-Level Precision",
      description: "We don't give you 'estimated' averages. We give you the exact price on the exact shelf at your exact store.",
      color: "violet",
    },
  ];

  return (
    <section id="mission" className="py-20 lg:py-28 bg-white dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <span className="inline-flex items-center gap-2 bg-blue-100 dark:bg-blue-900/30 text-[#4f6cff] px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            A 100% Independent Project
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white">
            Why We're Different
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            As a Public Benefit Corporation, our legal structure ensures your interests come first—always.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {cards.map((card, index) => (
            <div
              key={index}
              className="group relative bg-white dark:bg-gray-800 rounded-3xl p-8 border-2 border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-xl hover:border-[#4f6cff]/50 transition-all duration-300 hover:-translate-y-1 animate-slide-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-6 ${
                card.color === "blue" ? "bg-blue-100 text-[#4f6cff]" :
                card.color === "emerald" ? "bg-emerald-100 text-[#10b981]" :
                "bg-violet-100 text-violet-600"
              }`}>
                {card.icon}
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                {card.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                {card.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Feature Suite Section
function FeatureSuiteSection() {
  const features = [
    {
      icon: <ListChecks className="w-6 h-6" />,
      title: "Smart List Builder",
      description: "Your shopping list automatically re-orders itself based on the layout of your chosen store to save you time wandering the aisles.",
      visual: (
        <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-4 space-y-2">
          {["Produce", "Dairy", "Bakery", "Frozen"].map((aisle, i) => (
            <div key={i} className="flex items-center gap-3 bg-white dark:bg-gray-700 rounded-xl p-3 shadow-sm">
              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center text-sm font-bold text-[#4f6cff]">
                {i + 1}
              </div>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{aisle}</span>
              <span className="ml-auto text-xs text-gray-400">{3 - i} items</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      icon: <Scan className="w-6 h-6" />,
      title: "Better Deal Scanner",
      description: "Scan any barcode and instantly see if there's a better price nearby. Never miss a deal again.",
      visual: (
        <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-4">
          <div className="relative">
            <div className="w-full h-32 bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl flex items-center justify-center">
              <div className="w-20 h-20 border-4 border-[#4f6cff] rounded-xl animate-pulse" />
            </div>
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-[#10b981] text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg animate-bounce-subtle">
              💰 $1.50 cheaper 0.4mi away!
            </div>
          </div>
        </div>
      ),
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Community Ledger",
      description: "See how much money OpenAisle has returned to the pockets of families in your specific zip code.",
      visual: (
        <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-4">
          <div className="text-center mb-4">
            <span className="text-xs text-gray-500 uppercase tracking-wide">Your Zip Code: 98101</span>
          </div>
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl p-4 text-white text-center">
            <p className="text-xs opacity-80 mb-1">Community Savings</p>
            <p className="text-3xl font-bold">$127,482</p>
            <p className="text-xs opacity-80 mt-2">↑ $2,341 this week</p>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
            <span>1,247 contributors</span>
            <span>Top: @LocalHero</span>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section id="features" className="py-20 lg:py-28 bg-gray-50 dark:bg-gray-800/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <span className="inline-flex items-center gap-2 bg-emerald-100 dark:bg-emerald-900/30 text-[#10b981] px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            Your Grocery Store in Your Pocket
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white">
            Features That Actually Help
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Built by shoppers, for shoppers. Every feature is designed to save you time and money.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="bg-white dark:bg-gray-900 rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 dark:border-gray-700 hover:-translate-y-1 hover:border-[#4f6cff]/30"
            >
              <div className="p-6 pb-0">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#4f6cff]/10 text-[#4f6cff] mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
              <div className="p-6 pt-4">
                {feature.visual}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Social Proof / Human Impact Section
function SocialProofSection() {
  const testimonials = [
    {
      quote: "As a single mom, every dollar counts. OpenAisle helped me stay under budget last month and I actually had money left over for treats.",
      author: "Maria G.",
      role: "Parent of 3, Chicago",
      avatar: "👩",
    },
    {
      quote: "I've tried every shopping app. OpenAisle is the only one that gives me actual prices, not estimates. Game changer.",
      author: "David T.",
      role: "Budget-conscious shopper",
      avatar: "👨",
    },
    {
      quote: "The community aspect is what sold me. Knowing my price checks help other families in my neighborhood—that's powerful.",
      author: "Sarah L.",
      role: "Aisle Captain, Brooklyn",
      avatar: "👩‍🦱",
    },
  ];

  const aisleCaptains = [
    { name: "LocalHero", verifications: 1247 },
    { name: "PriceHunter", verifications: 982 },
    { name: "SaverMom", verifications: 876 },
  ];

  return (
    <section id="impact" className="py-20 lg:py-28 bg-white dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <span className="inline-flex items-center gap-2 bg-pink-100 dark:bg-pink-900/30 text-pink-600 px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            <Heart className="w-4 h-4" />
            Real People, Real Savings
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white">
            Human Impact
          </h2>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Main stat card */}
          <div className="lg:col-span-1 bg-gradient-to-br from-[#4f6cff] to-blue-600 rounded-3xl p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <p className="text-sm opacity-80 mb-2">Total Community Savings</p>
              <p className="text-4xl sm:text-5xl font-bold">
                <AnimatedCounter end={14234582} prefix="$" />
              </p>
              <p className="text-sm opacity-80 mt-4">and counting...</p>
              <div className="mt-6 flex items-center gap-2 text-sm">
                <TrendingUp className="w-4 h-4" />
                <span>+$12,341 today</span>
              </div>
            </div>
          </div>

          {/* Testimonials */}
          {testimonials.map((testimonial, i) => (
            <div key={i} className="bg-gray-50 dark:bg-gray-800 rounded-3xl p-6 border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-2xl">
                  {testimonial.avatar}
                </div>
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">{testimonial.author}</p>
                  <p className="text-xs text-gray-500">{testimonial.role}</p>
                </div>
              </div>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed italic">
                "{testimonial.quote}"
              </p>
            </div>
          ))}

          {/* Aisle Captains */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-3xl p-6 border border-amber-200/50 dark:border-amber-700/50">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-gray-900 dark:text-white">Top Aisle Captains</h3>
            </div>
            <div className="space-y-3">
              {aisleCaptains.map((captain, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                    i === 0 ? "bg-amber-500" : i === 1 ? "bg-gray-400" : "bg-amber-700"
                  }`}>
                    {i + 1}
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-200">@{captain.name}</span>
                  <span className="ml-auto text-sm text-gray-500">{captain.verifications} verifications</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-gray-500">
              Aisle Captains verify prices and keep our data fresh.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Mission Statement Section
function MissionStatementSection() {
  return (
    <section className="py-20 lg:py-28 bg-[#4f6cff] relative overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center" />
      </div>
      
      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-white/20 rounded-full mb-8">
          <ShieldCheck className="w-10 h-10 text-white" />
        </div>
        
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-8">
          Our Commitment to You
        </h2>
        
        <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-8 lg:p-12 border border-white/20">
          <p className="text-xl lg:text-2xl text-white leading-relaxed mb-8 font-light">
            "OpenAisle was founded on a simple belief: <span className="font-semibold">Food pricing should be a public record, not a corporate secret.</span> We are legally bound to prioritize your savings over our profits."
          </p>
          
          <div className="flex items-center justify-center gap-4">
            <div className="w-12 h-12 bg-white/20 rounded-full" />
            <div className="text-left">
              <p className="font-semibold text-white">The OpenAisle Team</p>
              <p className="text-sm text-white/70">Public Benefit Corporation, Est. 2024</p>
            </div>
          </div>
        </div>

        {/* PBC Badge */}
        <div className="mt-12 inline-flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-full px-6 py-3 border border-white/20">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#4f6cff]" />
          </div>
          <div className="text-left">
            <p className="text-xs text-white/70 uppercase tracking-wide">Certified</p>
            <p className="text-sm font-semibold text-white">Public Benefit Corporation</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// For Families Section
function ForFamiliesSection() {
  return (
    <section id="families" className="py-20 lg:py-28 bg-gray-50 dark:bg-gray-800/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div>
            <span className="inline-flex items-center gap-2 bg-pink-100 dark:bg-pink-900/30 text-pink-600 px-4 py-1.5 rounded-full text-sm font-medium mb-6">
              <Heart className="w-4 h-4" />
              Built for Families
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-6">
              Because Every Penny Matters When You're Feeding a Family
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-8 leading-relaxed">
              We built OpenAisle because we've been there—standing in the aisle, calculator in hand, wondering if we're getting the best deal. Now, the answer is always in your pocket.
            </p>
            
            <div className="space-y-4">
              {[
                "Set weekly budgets and get alerts when you're close",
                "Find the cheapest place to buy baby essentials",
                "Track price drops on your favorite items",
                "Share lists with family members",
              ].map((feature, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-[#10b981] rounded-full flex items-center justify-center flex-shrink-0">
                    <ChevronRight className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-gray-700 dark:text-gray-300">{feature}</span>
                </div>
              ))}
            </div>

            <div className="mt-10">
              <SignedOut>
                <SignUpButton mode="modal">
                  <button className="inline-flex items-center gap-2 bg-[#10b981] hover:bg-[#059669] text-white px-6 py-3.5 rounded-2xl text-base font-semibold transition-all hover:shadow-xl hover:shadow-emerald-500/25">
                    Start Saving for Your Family
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </SignUpButton>
              </SignedOut>
              <SignedIn>
                <Link
                  href="https://scan.openaisle.app"
                  className="inline-flex items-center gap-2 bg-[#10b981] hover:bg-[#059669] text-white px-6 py-3.5 rounded-2xl text-base font-semibold transition-all hover:shadow-xl hover:shadow-emerald-500/25"
                >
                  Open the App
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </SignedIn>
            </div>
          </div>

          <div className="relative">
            <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-xl border border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-gray-900 dark:text-white">Weekly Budget Tracker</h3>
                <span className="text-sm text-[#10b981] font-medium">On track! ✓</span>
              </div>
              
              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-600 dark:text-gray-300">$142.50 of $200</span>
                  <span className="font-semibold text-[#10b981]">$57.50 left</span>
                </div>
                <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#10b981] to-emerald-400 rounded-full" style={{ width: "71%" }} />
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Recent Activity</p>
                {[
                  { item: "Baby Formula", price: "$24.99", saved: "$3.50" },
                  { item: "Bread (2 loaves)", price: "$5.98", saved: "$1.00" },
                  { item: "Organic Apples", price: "$4.99", saved: "$0.75" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                    <span className="text-sm text-gray-700 dark:text-gray-200">{item.item}</span>
                    <div className="text-right">
                      <span className="text-sm font-semibold text-gray-900 dark:text-white">{item.price}</span>
                      <span className="text-xs text-[#10b981] ml-2">Saved {item.saved}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Footer Component
function Footer() {
  return (
    <footer className="bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {/* Mission */}
          <div>
            <h4 className="font-bold text-white mb-4">Mission</h4>
            <ul className="space-y-3">
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  PBC Annual Report
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Transparency Manifesto
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Our Charter
                </Link>
              </li>
            </ul>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-bold text-white mb-4">Product</h4>
            <ul className="space-y-3">
              <li>
                <Link href="https://scan.openaisle.app" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Download App
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  API for Researchers
                </Link>
              </li>
            </ul>
          </div>

          {/* Community */}
          <div>
            <h4 className="font-bold text-white mb-4">Community</h4>
            <ul className="space-y-3">
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Community Forum
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Volunteer Program
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Report a Price Error
                </Link>
              </li>
            </ul>
          </div>

          {/* Download */}
          <div>
            <h4 className="font-bold text-white mb-4">Get the App</h4>
            <div className="space-y-3">
              <button className="w-full flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors rounded-xl px-4 py-3">
                <Apple className="w-5 h-5" />
                <div className="text-left">
                  <p className="text-[10px] text-gray-400">Download on the</p>
                  <p className="text-sm font-semibold">App Store</p>
                </div>
              </button>
              <button className="w-full flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors rounded-xl px-4 py-3">
                <Play className="w-5 h-5" />
                <div className="text-left">
                  <p className="text-[10px] text-gray-400">Get it on</p>
                  <p className="text-sm font-semibold">Google Play</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Logo and social */}
        <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image
              src="/icons/icon-192.png"
              alt="OpenAisle"
              width={32}
              height={32}
              className="rounded-lg"
            />
            <span className="font-bold">
              <span className="text-[#4f6cff]">Open</span>Aisle
            </span>
          </div>
          
          <p className="text-sm text-gray-400">
            Made for the community, by the community.
          </p>
          
          <p className="text-xs text-gray-500">
            © 2024 OpenAisle PBC. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

// Main Page Component
export default function Home() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <Navigation />
      <main>
        <HeroSection />
        <LiveTicker />
        <PBCAdvantageSection />
        <FeatureSuiteSection />
        <SocialProofSection />
        <MissionStatementSection />
        <ForFamiliesSection />
      </main>
      <Footer />
    </div>
  );
}
