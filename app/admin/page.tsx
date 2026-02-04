"use client";

/**
 * Admin Backoffice - Enterprise Data Dashboard
 * 
 * Premium dark theme with glassmorphism, orange accents, 
 * and sophisticated data visualization.
 * 
 * Inspired by CY·FOCUS cybersecurity dashboard aesthetic.
 */

import React, { useEffect, useState, useCallback } from "react";
import { 
  BarChart3, 
  Zap,
  RefreshCw,
  Download,
  Database,
  TrendingUp,
  Image as ImageIcon,
  ShoppingCart,
  Store,
  Users,
  MessageSquare,
  Package,
  DollarSign,
  HardDrive,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Scan,
  Brain,
  Layers,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  CheckCircle,
  Clock,
} from "lucide-react";

// Types
interface FullStats {
  products: {
    total: number;
    withImages: number;
    fromOFF: number;
    manual: number;
    pendingModeration: number;
  };
  prices: {
    totalObservations: number;
    fromScans: number;
    manual: number;
    storeProductSnapshots: number;
  };
  stores: {
    totalStores: number;
    chains: number;
  };
  training: {
    totalScans: number;
    corrections: number;
    errorRate: string | number;
    pendingForTraining: number;
    readyForTraining: boolean;
  };
  users: {
    total: number;
    active: number;
  };
  baskets: {
    total: number;
    totalItems: number;
  };
  community: {
    posts: number;
    comments: number;
    likes: number;
  };
  contributions: {
    total: number;
    byType: {
      priceScans: number;
      priceUpdates: number;
      newProducts: number;
      photoEvidence: number;
    };
  };
  lastUpdated: number;
}

interface ImageStats {
  productImages: {
    fromOFF: number;
    userSubmitted: number;
    ingredients: number;
    nutrition: number;
    total: number;
  };
  trainingImages: {
    total: number;
    estimatedSizeKB: number;
    estimatedSizeMB: number;
  };
}

interface PriceScan {
  _id: string;
  priceCents: number;
  priceBasis?: string;
  unitPriceCents?: number;
  matchConfidence?: string;
  matchMethod?: string;
  source: string;
  observedAt: number;
  product?: {
    upc: string;
    name?: string;
    brand?: string;
  };
  store?: {
    name: string;
    chainName?: string;
  };
}

interface TrainingScan {
  _id: string;
  detectedPrice?: number;
  correctedPrice?: number;
  detectedConfidence?: number;
  userCorrected: boolean;
  barcode?: string;
  modelVersion: string;
  timestamp: number;
  usedForTraining: boolean;
}

interface DailyActivity {
  date: string;
  priceScans: number;
  trainingScans: number;
  corrections: number;
}

// Animated gradient background orb
function GradientOrb({ className }: { className?: string }) {
  return (
    <div className={`absolute rounded-full blur-[100px] opacity-30 pointer-events-none ${className}`} />
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState<FullStats | null>(null);
  const [imageStats, setImageStats] = useState<ImageStats | null>(null);
  const [priceScans, setPriceScans] = useState<PriceScan[]>([]);
  const [trainingScans, setTrainingScans] = useState<TrainingScan[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DailyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<'overview' | 'training' | 'activity'>('overview');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const [statsRes, imagesRes, pricesRes, trainingRes, activityRes] = await Promise.all([
        fetch("/api/admin/stats"),
        fetch("/api/admin/images?limit=20"),
        fetch("/api/admin/price-scans?limit=30"),
        fetch("/api/admin/training-scans?limit=30"),
        fetch("/api/admin/activity?days=14"),
      ]);
      
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      
      if (imagesRes.ok) {
        const imgData = await imagesRes.json();
        setImageStats(imgData.stats);
      }
      
      if (pricesRes.ok) {
        const priceData = await pricesRes.json();
        setPriceScans(priceData.scans || []);
      }
      
      if (trainingRes.ok) {
        const trainData = await trainingRes.json();
        setTrainingScans(trainData.scans || []);
      }
      
      if (activityRes.ok) {
        const actData = await activityRes.json();
        setDailyActivity(actData.activity || []);
      }
      
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // No auto-refresh - manual refresh only to minimize Convex usage
  }, [fetchData]);

  const formatPrice = (cents?: number) => {
    if (cents === undefined) return "—";
    return `$${(cents / 100).toFixed(2)}`;
  };

  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  // Calculate max for bar chart scaling
  const maxActivity = Math.max(...dailyActivity.map(d => d.priceScans), 1);

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white overflow-x-hidden relative">
      {/* Background gradient orbs */}
      <GradientOrb className="w-[600px] h-[600px] bg-orange-500 -top-40 -right-40" />
      <GradientOrb className="w-[400px] h-[400px] bg-orange-600 bottom-20 -left-20" />
      <GradientOrb className="w-[300px] h-[300px] bg-amber-500 top-1/2 right-1/4" />
      
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-black/40 backdrop-blur-xl border-r border-white/5 z-50 hidden lg:flex flex-col">
        {/* Logo */}
        <div className="p-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Layers className="size-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">OPENAISLE</h1>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Admin Console</p>
            </div>
          </div>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          <NavItem icon={<BarChart3 />} label="Dashboard" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
          <NavItem icon={<Brain />} label="ML Training" active={activeTab === 'training'} onClick={() => setActiveTab('training')} />
          <NavItem icon={<Activity />} label="Activity" active={activeTab === 'activity'} onClick={() => setActiveTab('activity')} />
          <div className="pt-4 mt-4 border-t border-white/5">
            <NavItem icon={<Scan />} label="Price Scans" badge={priceScans.length.toString()} />
            <NavItem icon={<ImageIcon />} label="Images" badge={imageStats ? (imageStats.productImages.total + imageStats.trainingImages.total).toString() : "0"} />
            <NavItem icon={<Database />} label="Products" badge={stats?.products.total.toString()} />
          </div>
        </nav>
        
        {/* User/status footer */}
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-red-500" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">Admin</div>
              <div className="text-xs text-zinc-500">All Environments</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <main className="lg:ml-64 min-h-screen">
        {/* Top header bar */}
        <header className="sticky top-0 z-40 backdrop-blur-xl bg-black/20 border-b border-white/5">
          <div className="flex items-center justify-between px-6 py-4">
            {/* Mobile logo */}
            <div className="lg:hidden flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center">
                <Layers className="size-4" />
              </div>
              <span className="font-bold">OPENAISLE</span>
            </div>
            
            {/* Breadcrumb */}
            <div className="hidden lg:flex items-center gap-2 text-sm">
              <span className="text-zinc-500">🏠</span>
              <ChevronRight className="size-4 text-zinc-600" />
              <span className="text-zinc-400">Admin</span>
              <ChevronRight className="size-4 text-zinc-600" />
              <span className="text-white capitalize">{activeTab}</span>
            </div>
            
            {/* Right actions */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 bg-white/5 rounded-full px-3 py-1.5">
                <div className={`w-2 h-2 rounded-full ${loading ? 'bg-orange-500 animate-pulse' : 'bg-green-500'}`} />
                {lastRefresh.toLocaleTimeString()}
              </div>
              <button
                onClick={fetchData}
                disabled={loading}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`size-4 ${loading ? 'animate-spin text-orange-400' : 'text-zinc-400'}`} />
              </button>
              <a
                href="/api/admin/export-training"
                download
                className="hidden sm:flex items-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-all shadow-lg shadow-orange-500/20"
              >
                <Download className="size-4" />
                Export
              </a>
            </div>
          </div>
        </header>

        {/* Error banner */}
        {error && (
          <div className="mx-6 mt-4 bg-red-500/10 border border-red-500/30 backdrop-blur-xl rounded-xl p-4 flex items-center gap-3">
            <AlertCircle className="size-5 text-red-400 flex-shrink-0" />
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Content */}
        <div className="p-6 pb-32">
          {activeTab === 'overview' && (
            <OverviewTab 
              stats={stats} 
              imageStats={imageStats} 
              priceScans={priceScans}
              dailyActivity={dailyActivity}
              formatPrice={formatPrice}
              formatTimeAgo={formatTimeAgo}
              maxActivity={maxActivity}
            />
          )}
          {activeTab === 'training' && (
            <TrainingTab 
              stats={stats}
              trainingScans={trainingScans}
            />
          )}
          {activeTab === 'activity' && (
            <ActivityTab 
              dailyActivity={dailyActivity}
              priceScans={priceScans}
              maxActivity={maxActivity}
              formatPrice={formatPrice}
              formatTimeAgo={formatTimeAgo}
            />
          )}
        </div>

        {/* Mobile export footer */}
        <div className="fixed bottom-0 left-0 right-0 lg:left-64 p-4 bg-black/80 backdrop-blur-xl border-t border-white/5 sm:hidden">
          <div className="flex gap-2">
            <a
              href="/api/admin/export-training"
              download
              className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl font-medium"
            >
              <Download className="size-4" />
              Export Pending
            </a>
            <a
              href="/api/admin/export-training?includeUsed=true"
              download
              className="flex-1 flex items-center justify-center gap-2 bg-white/10 text-white py-3 rounded-xl font-medium border border-white/10"
            >
              <Download className="size-4" />
              Export All
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}

// ============ NAVIGATION ============

function NavItem({ 
  icon, 
  label, 
  active, 
  onClick,
  badge,
}: { 
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
        active 
          ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' 
          : 'text-zinc-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <span className={active ? 'text-orange-400' : 'text-zinc-500'}>{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {badge && (
        <span className="text-xs bg-white/10 px-2 py-0.5 rounded-full">{badge}</span>
      )}
    </button>
  );
}

// ============ OVERVIEW TAB ============

function OverviewTab({ 
  stats, 
  imageStats,
  priceScans,
  dailyActivity,
  formatPrice,
  formatTimeAgo,
  maxActivity,
}: {
  stats: FullStats | null;
  imageStats: ImageStats | null;
  priceScans: PriceScan[];
  dailyActivity: DailyActivity[];
  formatPrice: (cents?: number) => string;
  formatTimeAgo: (ts: number) => string;
  maxActivity: number;
}) {
  return (
    <>
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          label="Total Products"
          value={stats?.products.total ?? 0}
          change={stats?.products.manual ?? 0}
          changeLabel="manual"
          icon={<Package className="size-5" />}
          color="orange"
        />
        <KPICard
          label="Price Scans"
          value={stats?.prices.totalObservations ?? 0}
          change={priceScans.length > 0 ? priceScans.length : undefined}
          changeLabel="recent"
          icon={<DollarSign className="size-5" />}
          color="green"
          trend="up"
        />
        <KPICard
          label="Stores"
          value={stats?.stores.totalStores ?? 0}
          change={stats?.stores.chains}
          changeLabel="chains"
          icon={<Store className="size-5" />}
          color="blue"
        />
        <KPICard
          label="Users"
          value={stats?.users.total ?? 0}
          change={stats?.users.active}
          changeLabel="active"
          icon={<Users className="size-5" />}
          color="purple"
        />
      </div>

      {/* Two-column layout */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column - Charts & Activity */}
        <div className="lg:col-span-2 space-y-6">
          {/* Activity Chart */}
          <GlassCard title="Activity (7 Days)" icon={<TrendingUp className="size-5" />}>
            <div className="h-48 flex items-end gap-2 pt-4">
              {dailyActivity.slice(-7).map((day, i) => {
                const height = (day.priceScans / maxActivity) * 100;
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
                    <div className="w-full flex flex-col items-center">
                      <span className="text-xs text-zinc-500 mb-1">{day.priceScans}</span>
                      <div 
                        className="w-full rounded-t-md bg-gradient-to-t from-orange-600 to-orange-400 relative overflow-hidden transition-all"
                        style={{ height: `${Math.max(height, 4)}%` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12" />
                      </div>
                    </div>
                    <span className="text-[10px] text-zinc-500">{day.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Recent Scans Table */}
          <GlassCard title="Recent Price Scans" icon={<Scan className="size-5" />} action={
            <span className="text-xs text-zinc-500">{priceScans.length} total</span>
          }>
            <div className="overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-zinc-500 border-b border-white/5">
                    <th className="text-left py-3 font-medium">Product</th>
                    <th className="text-left py-3 font-medium hidden sm:table-cell">Store</th>
                    <th className="text-right py-3 font-medium">Price</th>
                    <th className="text-right py-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {priceScans.slice(0, 8).map((scan) => (
                    <tr key={scan._id} className="hover:bg-white/5 transition-colors">
                      <td className="py-3">
                        <div className="font-medium text-sm truncate max-w-[200px]">
                          {scan.product?.name || scan.product?.upc || "Unknown"}
                        </div>
                        <div className="text-xs text-zinc-500">{scan.product?.brand}</div>
                      </td>
                      <td className="py-3 text-sm text-zinc-400 hidden sm:table-cell">
                        {scan.store?.chainName || scan.store?.name || "—"}
                      </td>
                      <td className="py-3 text-right">
                        <span className="font-mono font-medium text-green-400">
                          {formatPrice(scan.priceCents)}
                        </span>
                        {scan.priceBasis && scan.priceBasis !== "each" && (
                          <span className="text-xs text-zinc-500">/{scan.priceBasis}</span>
                        )}
                      </td>
                      <td className="py-3 text-right text-xs text-zinc-500">
                        {formatTimeAgo(scan.observedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {priceScans.length === 0 && (
                <div className="text-center py-8 text-zinc-500 text-sm">
                  No price scans recorded yet
                </div>
              )}
            </div>
          </GlassCard>
        </div>

        {/* Right column - Stats breakdown */}
        <div className="space-y-6">
          {/* Image Storage */}
          <GlassCard title="Image Storage" icon={<ImageIcon className="size-5" />}>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400 text-sm">Product Images</span>
                <span className="font-mono font-medium">{imageStats?.productImages.total ?? 0}</span>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
                  style={{ width: `${Math.min(((imageStats?.productImages.fromOFF ?? 0) / Math.max(imageStats?.productImages.total ?? 1, 1)) * 100, 100)}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-zinc-500 text-xs mb-1">From OFF</div>
                  <div className="font-medium">{imageStats?.productImages.fromOFF ?? 0}</div>
                </div>
                <div>
                  <div className="text-zinc-500 text-xs mb-1">User Upload</div>
                  <div className="font-medium">{imageStats?.productImages.userSubmitted ?? 0}</div>
                </div>
              </div>
              <div className="pt-4 border-t border-white/5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-400">Training Images</span>
                  <span className="font-mono">{imageStats?.trainingImages.total ?? 0}</span>
                </div>
                <div className="flex items-center gap-2 mt-2 text-xs text-zinc-500">
                  <HardDrive className="size-3" />
                  ~{imageStats?.trainingImages.estimatedSizeMB ?? 0} MB estimated
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Community Stats */}
          <GlassCard title="Community" icon={<MessageSquare className="size-5" />}>
            <div className="space-y-3">
              <StatRow label="Posts" value={stats?.community.posts ?? 0} />
              <StatRow label="Comments" value={stats?.community.comments ?? 0} />
              <StatRow label="Baskets" value={stats?.baskets.total ?? 0} />
              <StatRow label="Basket Items" value={stats?.baskets.totalItems ?? 0} />
            </div>
          </GlassCard>

          {/* Training Status */}
          <div className={`rounded-2xl p-4 border ${
            stats?.training.readyForTraining 
              ? 'bg-green-500/10 border-green-500/30' 
              : 'bg-orange-500/10 border-orange-500/30'
          }`}>
            <div className="flex items-center gap-3">
              {stats?.training.readyForTraining ? (
                <CheckCircle className="size-8 text-green-400" />
              ) : (
                <Zap className="size-8 text-orange-400" />
              )}
              <div>
                <div className="font-medium">
                  {stats?.training.readyForTraining ? "Ready for Training!" : "Collecting Data"}
                </div>
                <div className="text-xs text-zinc-400">
                  {stats?.training.corrections ?? 0} corrections • {stats?.training.errorRate}% error rate
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ============ TRAINING TAB ============

function TrainingTab({ 
  stats,
  trainingScans,
}: {
  stats: FullStats | null;
  trainingScans: TrainingScan[];
}) {
  const formatPrice = (val?: number) => val !== undefined ? `$${val.toFixed(2)}` : "—";
  
  // Calculate derived stats
  const totalScans = stats?.training.totalScans ?? 0;
  const corrections = stats?.training.corrections ?? 0;
  const accurate = totalScans - corrections;
  const accuracyRate = totalScans > 0 ? ((accurate / totalScans) * 100).toFixed(1) : "0";
  const pendingCount = stats?.training.pendingForTraining ?? 0;
  const usedCount = totalScans - pendingCount;
  
  // Group scans by confidence buckets
  const confidenceBuckets = {
    high: trainingScans.filter(s => (s.detectedConfidence ?? 0) >= 0.8).length,
    medium: trainingScans.filter(s => (s.detectedConfidence ?? 0) >= 0.5 && (s.detectedConfidence ?? 0) < 0.8).length,
    low: trainingScans.filter(s => (s.detectedConfidence ?? 0) < 0.5).length,
  };

  return (
    <>
      {/* Model Status Hero Card */}
      <div className={`rounded-2xl p-6 mb-6 border backdrop-blur-xl relative overflow-hidden ${
        stats?.training.readyForTraining 
          ? 'bg-gradient-to-br from-green-500/10 to-emerald-500/5 border-green-500/20' 
          : 'bg-gradient-to-br from-orange-500/10 to-amber-500/5 border-orange-500/20'
      }`}>
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
            backgroundSize: '24px 24px'
          }} />
        </div>
        
        <div className="relative flex flex-col lg:flex-row items-start lg:items-center gap-6">
          {/* Circular Progress */}
          <div className="relative">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50" cy="50" r="40"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-white/5"
              />
              <circle
                cx="50" cy="50" r="40"
                fill="none"
                stroke="url(#progressGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${(corrections / 50) * 251.2} 251.2`}
                className="transition-all duration-1000"
              />
              <defs>
                <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={stats?.training.readyForTraining ? "#22c55e" : "#f97316"} />
                  <stop offset="100%" stopColor={stats?.training.readyForTraining ? "#10b981" : "#eab308"} />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold">{corrections}</span>
              <span className="text-xs text-zinc-500">/ 50</span>
            </div>
          </div>
          
          {/* Status info */}
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {stats?.training.readyForTraining ? (
                <span className="px-2 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">Ready</span>
              ) : (
                <span className="px-2 py-1 rounded-full bg-orange-500/20 text-orange-400 text-xs font-medium">Collecting</span>
              )}
              <span className="text-xs text-zinc-500">Model v1.0-base</span>
            </div>
            <h3 className="text-xl font-semibold mb-1">
              {stats?.training.readyForTraining 
                ? "Training Data Ready!" 
                : "Collecting Training Samples"
              }
            </h3>
            <p className="text-zinc-400 text-sm mb-4">
              {stats?.training.readyForTraining 
                ? "You have enough corrections for a meaningful training run. Export and run the fine-tuning script."
                : `${50 - corrections} more corrections needed. Keep scanning and correcting prices!`
              }
            </p>
            
            {/* Mini stats row */}
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-xs text-zinc-400">{accurate} accurate</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-orange-500" />
                <span className="text-xs text-zinc-400">{corrections} corrected</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-xs text-zinc-400">{pendingCount} pending</span>
              </div>
            </div>
          </div>
          
          {/* Export buttons */}
          <div className="flex flex-col gap-2">
            <a
              href="/api/admin/export-training"
              download
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-medium transition-all ${
                stats?.training.readyForTraining
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/20 hover:shadow-green-500/40'
                  : 'bg-white/10 text-white border border-white/10 hover:bg-white/20'
              }`}
            >
              <Download className="size-4" />
              Export Pending
            </a>
            <a
              href="/api/admin/export-training?includeUsed=true"
              download
              className="flex items-center gap-2 px-5 py-3 rounded-xl font-medium bg-white/5 text-zinc-400 border border-white/5 hover:bg-white/10 transition-all text-sm"
            >
              <Download className="size-4" />
              Export All Data
            </a>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MiniMetricCard 
          label="Total Samples" 
          value={totalScans} 
          icon={<Database className="size-4" />}
          color="blue"
        />
        <MiniMetricCard 
          label="Accuracy Rate" 
          value={`${accuracyRate}%`} 
          icon={<TrendingUp className="size-4" />}
          color="green"
          subtext={`${accurate} / ${totalScans}`}
        />
        <MiniMetricCard 
          label="Error Rate" 
          value={`${stats?.training.errorRate ?? 0}%`} 
          icon={<AlertCircle className="size-4" />}
          color="orange"
          subtext={`${corrections} corrections`}
        />
        <MiniMetricCard 
          label="Pending Export" 
          value={pendingCount} 
          icon={<Clock className="size-4" />}
          color="purple"
          subtext={`${usedCount} used`}
        />
      </div>

      {/* Two Column Layout */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left - Dataset Breakdown */}
        <div className="lg:col-span-2 space-y-6">
          {/* Dataset Partition Card */}
          <GlassCard title="Dataset Partition" icon={<Layers className="size-5" />}>
            <div className="grid sm:grid-cols-3 gap-6">
              {/* Accuracy Donut */}
              <div className="flex flex-col items-center">
                <div className="relative w-28 h-28">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="12" className="text-white/5" />
                    <circle 
                      cx="50" cy="50" r="40" fill="none" 
                      stroke="#22c55e" strokeWidth="12" strokeLinecap="round"
                      strokeDasharray={`${(accurate / Math.max(totalScans, 1)) * 251.2} 251.2`}
                    />
                    <circle 
                      cx="50" cy="50" r="40" fill="none" 
                      stroke="#f97316" strokeWidth="12" strokeLinecap="round"
                      strokeDasharray={`${(corrections / Math.max(totalScans, 1)) * 251.2} 251.2`}
                      strokeDashoffset={`-${(accurate / Math.max(totalScans, 1)) * 251.2}`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold">{accuracyRate}%</span>
                  </div>
                </div>
                <span className="text-xs text-zinc-500 mt-2">Accuracy</span>
                <div className="flex gap-3 mt-2 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-zinc-400">Correct</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-orange-500" />
                    <span className="text-zinc-400">Corrected</span>
                  </div>
                </div>
              </div>

              {/* Stacked Progress Bar */}
              <div className="sm:col-span-2 flex flex-col justify-center">
                <div className="mb-4">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-zinc-400">Sample Distribution</span>
                    <span className="font-mono text-zinc-500">{totalScans} total</span>
                  </div>
                  <div className="h-4 bg-white/5 rounded-full overflow-hidden flex">
                    <div 
                      className="bg-gradient-to-r from-green-500 to-green-400 transition-all"
                      style={{ width: `${(accurate / Math.max(totalScans, 1)) * 100}%` }}
                    />
                    <div 
                      className="bg-gradient-to-r from-orange-500 to-orange-400 transition-all"
                      style={{ width: `${(corrections / Math.max(totalScans, 1)) * 100}%` }}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 rounded-xl p-3">
                    <div className="text-2xl font-bold text-green-400">{accurate}</div>
                    <div className="text-xs text-zinc-500">Accurate Scans</div>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3">
                    <div className="text-2xl font-bold text-orange-400">{corrections}</div>
                    <div className="text-xs text-zinc-500">User Corrections</div>
                  </div>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Recent Scans Table */}
          <GlassCard 
            title="Training Samples" 
            icon={<Brain className="size-5" />}
            action={
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">{accurate} ✓</span>
                <span className="text-xs px-2 py-1 rounded-full bg-orange-500/20 text-orange-400">{corrections} ⚠</span>
              </div>
            }
          >
            <div className="overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-zinc-500 border-b border-white/5">
                    <th className="text-left py-3 font-medium">Status</th>
                    <th className="text-left py-3 font-medium">Detected</th>
                    <th className="text-left py-3 font-medium">Corrected</th>
                    <th className="text-left py-3 font-medium hidden sm:table-cell">Confidence</th>
                    <th className="text-right py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {trainingScans.slice(0, 10).map((scan) => (
                    <tr key={scan._id} className="hover:bg-white/5 transition-colors">
                      <td className="py-3">
                        {scan.userCorrected ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-orange-500/10 text-orange-400 text-xs">
                            <AlertCircle className="size-3" />
                            Corrected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-green-500/10 text-green-400 text-xs">
                            <CheckCircle className="size-3" />
                            Accurate
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-mono text-sm">
                        {formatPrice(scan.detectedPrice)}
                      </td>
                      <td className="py-3 font-mono text-sm">
                        {scan.userCorrected ? (
                          <span className="text-orange-400">{formatPrice(scan.correctedPrice)}</span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="py-3 hidden sm:table-cell">
                        {scan.detectedConfidence !== undefined && (
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  scan.detectedConfidence >= 0.8 ? 'bg-green-500' : 
                                  scan.detectedConfidence >= 0.5 ? 'bg-yellow-500' : 'bg-red-500'
                                }`}
                                style={{ width: `${scan.detectedConfidence * 100}%` }}
                              />
                            </div>
                            <span className="text-xs text-zinc-500 font-mono">
                              {(scan.detectedConfidence * 100).toFixed(0)}%
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-right text-xs text-zinc-500">
                        {new Date(scan.timestamp).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {trainingScans.length === 0 && (
                <div className="text-center py-12 text-zinc-500">
                  <Brain className="size-12 mx-auto mb-4 opacity-50" />
                  <p>No training samples collected yet</p>
                  <p className="text-xs mt-1">Start scanning prices to build your dataset</p>
                </div>
              )}
            </div>
          </GlassCard>
        </div>

        {/* Right Column - Confidence & Logs */}
        <div className="space-y-6">
          {/* Confidence Distribution */}
          <GlassCard title="Confidence Distribution" icon={<BarChart3 className="size-5" />}>
            <div className="space-y-4">
              <ConfidenceBar 
                label="High (80%+)" 
                value={confidenceBuckets.high} 
                total={trainingScans.length}
                color="green"
              />
              <ConfidenceBar 
                label="Medium (50-80%)" 
                value={confidenceBuckets.medium} 
                total={trainingScans.length}
                color="yellow"
              />
              <ConfidenceBar 
                label="Low (<50%)" 
                value={confidenceBuckets.low} 
                total={trainingScans.length}
                color="red"
              />
            </div>
            <div className="mt-4 pt-4 border-t border-white/5 text-xs text-zinc-500">
              Low confidence scans are more valuable for training as they represent edge cases.
            </div>
          </GlassCard>

          {/* Training Logs */}
          <GlassCard title="Recent Corrections" icon={<Activity className="size-5" />}>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {trainingScans.filter(s => s.userCorrected).slice(0, 8).map((scan, i) => (
                <div key={scan._id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="size-4 text-orange-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{formatPrice(scan.detectedPrice)}</span>
                      <ChevronRight className="size-3 text-zinc-600" />
                      <span className="font-mono text-sm text-orange-400">{formatPrice(scan.correctedPrice)}</span>
                    </div>
                    <div className="text-xs text-zinc-500 truncate">
                      {scan.barcode ? `UPC: ${scan.barcode}` : 'No barcode'}
                    </div>
                  </div>
                  <div className="text-xs text-zinc-600">
                    {new Date(scan.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              ))}
              {trainingScans.filter(s => s.userCorrected).length === 0 && (
                <div className="text-center py-8 text-zinc-500 text-sm">
                  No corrections yet
                </div>
              )}
            </div>
          </GlassCard>

          {/* Model Info */}
          <div className="bg-white/[0.02] rounded-2xl p-4 border border-white/5">
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Brain className="size-4 text-zinc-400" />
              Model Information
            </h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500">Base Model</span>
                <span className="font-mono text-xs">PaddleOCR v2.6</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Current Version</span>
                <span className="font-mono text-xs">v1.0-base</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Last Training</span>
                <span className="text-zinc-400">Never</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Target Accuracy</span>
                <span className="text-green-400">95%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// Mini metric card for training stats
function MiniMetricCard({ 
  label, 
  value, 
  icon, 
  color,
  subtext,
}: { 
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: "blue" | "green" | "orange" | "purple";
  subtext?: string;
}) {
  const colorClasses = {
    blue: 'text-blue-400 bg-blue-500/10',
    green: 'text-green-400 bg-green-500/10',
    orange: 'text-orange-400 bg-orange-500/10',
    purple: 'text-purple-400 bg-purple-500/10',
  };

  return (
    <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-xl p-4">
      <div className={`inline-flex p-2 rounded-lg ${colorClasses[color]} mb-3`}>
        {icon}
      </div>
      <div className="text-2xl font-bold">{typeof value === 'number' ? value.toLocaleString() : value}</div>
      <div className="text-xs text-zinc-500">{label}</div>
      {subtext && <div className="text-xs text-zinc-600 mt-1">{subtext}</div>}
    </div>
  );
}

// Confidence distribution bar
function ConfidenceBar({ 
  label, 
  value, 
  total,
  color,
}: { 
  label: string;
  value: number;
  total: number;
  color: "green" | "yellow" | "red";
}) {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  const colorClasses = {
    green: 'from-green-500 to-green-400',
    yellow: 'from-yellow-500 to-yellow-400',
    red: 'from-red-500 to-red-400',
  };

  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-zinc-500">{value}</span>
      </div>
      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full bg-gradient-to-r ${colorClasses[color]} transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// ============ ACTIVITY TAB ============

function ActivityTab({ 
  dailyActivity,
  priceScans,
  maxActivity,
  formatPrice,
  formatTimeAgo,
}: {
  dailyActivity: DailyActivity[];
  priceScans: PriceScan[];
  maxActivity: number;
  formatPrice: (cents?: number) => string;
  formatTimeAgo: (ts: number) => string;
}) {
  return (
    <>
      {/* Activity Chart - Full Width */}
      <GlassCard title="Daily Activity (14 Days)" icon={<TrendingUp className="size-5" />} className="mb-6">
        <div className="h-64 flex items-end gap-1.5 pt-8 px-2">
          {dailyActivity.map((day) => {
            const height = (day.priceScans / maxActivity) * 100;
            const correctionHeight = day.corrections > 0 ? (day.corrections / maxActivity) * 100 : 0;
            return (
              <div key={day.date} className="flex-1 flex flex-col items-center gap-2 group">
                <div className="w-full flex flex-col items-center relative">
                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/90 backdrop-blur-xl rounded-lg p-2 text-xs whitespace-nowrap z-10 border border-white/10 pointer-events-none">
                    <div className="font-medium">{day.date}</div>
                    <div className="text-orange-400">{day.priceScans} scans</div>
                    <div className="text-red-400">{day.corrections} corrections</div>
                  </div>
                  
                  {/* Stacked bars */}
                  <div className="w-full flex flex-col-reverse">
                    <div 
                      className="w-full rounded-t bg-gradient-to-t from-orange-600 to-orange-400 relative overflow-hidden transition-all"
                      style={{ height: `${Math.max(height - correctionHeight, 2)}px`, minHeight: '2px' }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    </div>
                    {correctionHeight > 0 && (
                      <div 
                        className="w-full bg-gradient-to-t from-red-600 to-red-400 rounded-t"
                        style={{ height: `${correctionHeight}px` }}
                      />
                    )}
                  </div>
                </div>
                <span className="text-[9px] text-zinc-600 group-hover:text-zinc-400 transition-colors">
                  {day.date.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-white/5 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-gradient-to-r from-orange-600 to-orange-400" />
            <span className="text-zinc-400">Price Scans</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-gradient-to-r from-red-600 to-red-400" />
            <span className="text-zinc-400">Corrections</span>
          </div>
        </div>
      </GlassCard>

      {/* Activity Feed */}
      <GlassCard title="Recent Activity Feed" icon={<Activity className="size-5" />}>
        <div className="space-y-4 max-h-[600px] overflow-y-auto">
          {priceScans.map((scan, i) => (
            <div key={scan._id} className="flex items-start gap-4 group">
              {/* Timeline dot */}
              <div className="relative">
                <div className="w-3 h-3 rounded-full bg-orange-500 group-hover:scale-125 transition-transform" />
                {i < priceScans.length - 1 && (
                  <div className="absolute top-3 left-1.5 w-px h-12 bg-gradient-to-b from-orange-500/50 to-transparent" />
                )}
              </div>
              
              {/* Content */}
              <div className="flex-1 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">Price Recorded</span>
                    <span className="font-mono text-green-400 text-sm">{formatPrice(scan.priceCents)}</span>
                  </div>
                  <span className="text-xs text-zinc-500">{formatTimeAgo(scan.observedAt)}</span>
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  {scan.product?.name || scan.product?.upc || "Unknown product"}
                </div>
                {scan.store && (
                  <div className="text-xs text-zinc-500 mt-0.5">
                    at {scan.store.chainName || scan.store.name}
                  </div>
                )}
              </div>
            </div>
          ))}
          {priceScans.length === 0 && (
            <div className="text-center py-12 text-zinc-500">
              <Activity className="size-12 mx-auto mb-4 opacity-50" />
              <p>No activity recorded yet</p>
            </div>
          )}
        </div>
      </GlassCard>
    </>
  );
}

// ============ SHARED COMPONENTS ============

function GlassCard({ 
  title, 
  icon, 
  children,
  action,
  className = "",
}: { 
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          {icon && <span className="text-zinc-400">{icon}</span>}
          <h3 className="font-medium text-sm">{title}</h3>
        </div>
        {action}
      </div>
      <div className="p-5">
        {children}
      </div>
    </div>
  );
}

function KPICard({ 
  label, 
  value, 
  change,
  changeLabel,
  icon, 
  color,
  trend,
  isPercentage,
}: { 
  label: string;
  value: number | string;
  change?: number;
  changeLabel?: string;
  icon: React.ReactNode;
  color: "orange" | "green" | "blue" | "purple" | "red";
  trend?: "up" | "down";
  isPercentage?: boolean;
}) {
  const colorClasses = {
    orange: 'from-orange-500 to-orange-600 shadow-orange-500/20',
    green: 'from-green-500 to-emerald-500 shadow-green-500/20',
    blue: 'from-blue-500 to-cyan-500 shadow-blue-500/20',
    purple: 'from-purple-500 to-violet-500 shadow-purple-500/20',
    red: 'from-red-500 to-rose-500 shadow-red-500/20',
  };
  
  const iconColorClasses = {
    orange: 'text-orange-400',
    green: 'text-green-400',
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    red: 'text-red-400',
  };

  return (
    <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-5 relative overflow-hidden group hover:bg-white/[0.05] transition-all">
      {/* Glow effect */}
      <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${colorClasses[color]} opacity-0 group-hover:opacity-20 blur-2xl transition-opacity`} />
      
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className={`p-2 rounded-xl bg-white/5 ${iconColorClasses[color]}`}>
            {icon}
          </div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs ${trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-zinc-500'}`}>
              {trend === 'up' && <ArrowUpRight className="size-3" />}
              {trend === 'down' && <ArrowDownRight className="size-3" />}
              <span>{change} {changeLabel}</span>
            </div>
          )}
        </div>
        <div className="text-3xl font-bold tracking-tight">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </div>
        <div className="text-xs text-zinc-500 mt-1 uppercase tracking-wider">{label}</div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
      <span className="text-sm text-zinc-400">{label}</span>
      <span className="font-mono font-medium">{value.toLocaleString()}</span>
    </div>
  );
}
