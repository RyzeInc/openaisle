"use client";

/**
 * Admin Backoffice - Enterprise Data Dashboard
 * 
 * Premium dark theme with glassmorphism, orange accents, 
 * and sophisticated data visualization.
 * 
 * Inspired by CY·FOCUS cybersecurity dashboard aesthetic.
 */

import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  Check,
  Clock,
  MapPin,
  Upload,
  Trash2,
  Map as MapIcon,
  X,
  Pencil,
  Save,
  Search,
  ChevronDown,
  Eye,
  EyeOff,
  Menu,
} from "lucide-react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { MassUpdateTab } from "@/components/admin/MassUpdateTab";
import { AddLocationForm } from "@/components/admin/AddLocationForm";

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
  productName?: string;
  productBrand?: string;
  modelVersion: string;
  timestamp: number;
  usedForTraining: boolean;
  imageBase64?: string;
}

interface DailyActivity {
  date: string;
  priceScans: number;
  trainingScans: number;
  corrections: number;
}

interface StoreLocation {
  _id: string;
  chainId: string;
  name: string;
  kind: "chain_default" | "location";
  address?: string;
  lat?: number;
  lng?: number;
  hidden?: boolean;
  createdAt: number;
  chainName: string;
  chainSlug: string;
}

interface StoreStats {
  totalLocations: number;
  totalStores: number;
  chains: number;
}

// Animated gradient background orb
function GradientOrb({ className }: { className?: string }) {
  return (
    <div className={`absolute rounded-full blur-[100px] opacity-30 pointer-events-none ${className}`} />
  );
}

/**
 * Route gate for the dashboard.
 *
 * This is a convenience layer, not the security boundary — the API routes
 * (lib/adminAuth.ts) and the Convex functions (convex/lib/auth.ts) each refuse
 * non-admins on their own. Its job is to avoid rendering a dashboard whose
 * every request would come back empty.
 */
export default function AdminPage() {
  const isAdmin = useQuery(api.users.amIAdmin, {});

  if (isAdmin === undefined) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-400">
          <RefreshCw className="w-5 h-5 animate-spin text-orange-400" />
          <span className="text-sm">Checking access…</span>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <div className="w-14 h-14 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-6 h-6 text-orange-400" />
          </div>
          <h1 className="text-lg font-semibold text-white mb-2">
            This page isn&apos;t available
          </h1>
          <p className="text-sm text-zinc-400 mb-6">
            Your account doesn&apos;t have access to the admin dashboard.
          </p>
          <a
            href="/scan"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-sm font-medium text-white transition-colors"
          >
            Back to OpenAisle
          </a>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
}

function AdminDashboard() {
  const [stats, setStats] = useState<FullStats | null>(null);
  const [imageStats, setImageStats] = useState<ImageStats | null>(null);
  const [priceScans, setPriceScans] = useState<PriceScan[]>([]);
  const [trainingScans, setTrainingScans] = useState<TrainingScan[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DailyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'training' | 'activity' | 'data' | 'locations' | 'pricescans' | 'trainingscans' | 'images' | 'products' | 'massupdate'>('overview');
  const [deleteConfirm, setDeleteConfirm] = useState<{type: string; itemId?: string} | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [storeLocations, setStoreLocations] = useState<StoreLocation[]>([]);
  const [storeStats, setStoreStats] = useState<StoreStats | null>(null);
  const [imageViewer, setImageViewer] = useState<{image: string; product?: string; confidence?: number} | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const [statsRes, imagesRes, pricesRes, trainingRes, activityRes, storesRes] = await Promise.all([
        fetch("/api/admin/stats"),
        fetch("/api/admin/images?limit=20"),
        fetch("/api/admin/price-scans?limit=30"),
        fetch("/api/admin/training-scans?limit=30"),
        fetch("/api/admin/activity?days=14"),
        fetch("/api/admin/stores"),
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
      
      if (storesRes.ok) {
        const storeData = await storesRes.json();
        setStoreLocations(storeData.locations || []);
        setStoreStats(storeData.stats || null);
      }
      
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setHydrated(true);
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

  const handleTabClick = (tab: typeof activeTab) => {
    setActiveTab(tab);
    // Close mobile menu after selection
    if (window.innerWidth < 1024) {
      setMobileMenuOpen(false);
    }
  };

  // Calculate max for bar chart scaling
  const maxActivity = Math.max(...dailyActivity.map(d => d.priceScans), 1);

  const handleDelete = async (type: string, itemId?: string) => {
    setIsDeleting(true);
    try {
      const endpoint = itemId 
        ? `/api/admin/delete?type=${type}&id=${itemId}`
        : `/api/admin/delete?type=${type}`;
      
      const response = await fetch(endpoint, { method: "DELETE" });
      
      if (response.ok) {
        // Refresh data after deletion
        await fetchData();
        setDeleteConfirm(null);
      } else {
        setError("Failed to delete data");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="app-shell select-text">
    <div className="h-full bg-[#0a0a0c] text-white overflow-y-auto overflow-x-hidden relative scrollable-content">
      {/* Background gradient orbs */}
      <GradientOrb className="w-[600px] h-[600px] bg-orange-500 -top-40 -right-40" />
      <GradientOrb className="w-[400px] h-[400px] bg-orange-600 bottom-20 -left-20" />
      <GradientOrb className="w-[300px] h-[300px] bg-amber-500 top-1/2 right-1/4" />
      
      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 bottom-0 w-64 bg-black/40 backdrop-blur-xl border-r border-white/5 z-40 flex flex-col transition-transform duration-300 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} lg:relative lg:translate-x-0`}>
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
          <NavItem icon={<BarChart3 />} label="Dashboard" active={activeTab === 'overview'} onClick={() => handleTabClick('overview')} />
          <NavItem icon={<Brain />} label="ML Training" active={activeTab === 'training'} onClick={() => handleTabClick('training')} />
          <NavItem icon={<Activity />} label="Activity" active={activeTab === 'activity'} onClick={() => handleTabClick('activity')} />
          <NavItem icon={<Database />} label="Data Management" active={activeTab === 'data'} onClick={() => handleTabClick('data')} />
          <NavItem icon={<Pencil />} label="Mass Update" active={activeTab === 'massupdate'} onClick={() => handleTabClick('massupdate')} />
          <NavItem icon={<MapPin />} label="Locations" active={activeTab === 'locations'} onClick={() => handleTabClick('locations')} badge={storeLocations.length.toString()} />
          <div className="pt-4 mt-4 border-t border-white/5">
            <NavItem icon={<Scan />} label="Price Scans" active={activeTab === 'pricescans'} badge={priceScans.length.toString()} onClick={() => handleTabClick('pricescans')} />
            <NavItem icon={<Brain />} label="Training Scans" active={activeTab === 'trainingscans'} badge={trainingScans.length.toString()} onClick={() => handleTabClick('trainingscans')} />
            <NavItem icon={<ImageIcon />} label="Images" active={activeTab === 'images'} badge={imageStats ? (imageStats.productImages.total + imageStats.trainingImages.total).toString() : "0"} onClick={() => handleTabClick('images')} />
            <NavItem icon={<ShoppingCart />} label="Products" active={activeTab === 'products'} badge={stats?.products.total.toString()} onClick={() => handleTabClick('products')} />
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
      <main className="lg:flex-1 min-h-screen">
        {/* Top header bar */}
        <header className="sticky top-0 z-40 backdrop-blur-xl bg-black/20 border-b border-white/5">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4">
            {/* Mobile menu button and logo */}
            <div className="flex items-center gap-3 lg:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center">
                  <Layers className="size-4" />
                </div>
                <span className="font-bold text-sm sm:text-base">OPENAISLE</span>
              </div>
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
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 bg-white/5 rounded-full px-3 py-1.5">
                <div className={`w-2 h-2 rounded-full ${loading ? 'bg-orange-500 animate-pulse' : 'bg-green-500'}`} />
                {hydrated ? lastRefresh.toLocaleTimeString() : '—'}
              </div>
              <button
                onClick={fetchData}
                disabled={loading}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`size-4 ${loading ? 'animate-spin text-orange-400' : 'text-zinc-400'}`} />
              </button>
              <a
                href="/api/admin/export-training"
                download
                className="hidden md:flex items-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all shadow-lg shadow-orange-500/20"
              >
                <Download className="size-4" />
                <span className="hidden sm:inline">Export</span>
              </a>
            </div>
          </div>
        </header>

        {/* Mobile menu backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Error banner */}
        {error && (
          <div className="mx-6 mt-4 bg-red-500/10 border border-red-500/30 backdrop-blur-xl rounded-xl p-4 flex items-center gap-3">
            <AlertCircle className="size-5 text-red-400 flex-shrink-0" />
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Content */}
        <div className="p-3 sm:p-4 md:p-6 pb-32">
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
          {activeTab === 'data' && (
            <DataManagementTab 
              stats={stats}
              priceScans={priceScans}
              trainingScans={trainingScans}
              imageStats={imageStats}
              formatPrice={formatPrice}
              formatTimeAgo={formatTimeAgo}
              onDelete={(type, itemId) => setDeleteConfirm({type, itemId})}
              onViewImage={(image, product, confidence) => setImageViewer({image, product, confidence})}
            />
          )}
          {activeTab === 'massupdate' && (
            <MassUpdateTab />
          )}
          {activeTab === 'locations' && (
            <LocationsTab 
              storeLocations={storeLocations}
              storeStats={storeStats}
              onRefresh={fetchData}
              setError={setError}
            />
          )}
          {activeTab === 'pricescans' && (
            <PriceScansTab 
              priceScans={priceScans}
              formatPrice={formatPrice}
              formatTimeAgo={formatTimeAgo}
            />
          )}
          {activeTab === 'trainingscans' && (
            <TrainingScansTab 
              trainingScans={trainingScans}
              onViewImage={(image, product, confidence) => setImageViewer({image, product, confidence})}
            />
          )}
          {activeTab === 'images' && (
            <ImagesTab 
              imageStats={imageStats}
              trainingScans={trainingScans}
              onViewImage={(image, product, confidence) => setImageViewer({image, product, confidence})}
            />
          )}
          {activeTab === 'products' && (
            <ProductsTab 
              stats={stats}
              onViewImage={(image, product, confidence) => setImageViewer({image, product, confidence})}
            />
          )}
        </div>

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-950 border border-white/10 rounded-xl sm:rounded-2xl p-4 sm:p-6 max-w-sm w-full">
              <h3 className="text-base sm:text-lg font-semibold text-red-400 mb-2">Delete Data</h3>
              <p className="text-sm sm:text-base text-zinc-400 mb-6">
                Are you sure you want to delete all {deleteConfirm.type}? This cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm.type, deleteConfirm.itemId)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50 text-sm"
                >
                  {isDeleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Image Viewer Modal */}
        {imageViewer && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-950 border border-white/10 rounded-lg sm:rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between p-3 sm:p-6 border-b border-white/5">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm sm:text-lg font-semibold truncate">{imageViewer.product || "Training Image"}</h3>
                  {imageViewer.confidence !== undefined && (
                    <p className="text-xs text-zinc-500 mt-1">
                      Confidence: {(imageViewer.confidence * 100).toFixed(0)}%
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setImageViewer(null)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0 ml-2"
                >
                  <X className="size-4 sm:size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-3 sm:p-6 flex items-center justify-center">
                <img 
                  src={imageViewer.image} 
                  alt="Training scan"
                  className="max-w-full max-h-full rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Mobile export footer */}
        <div className="fixed bottom-0 left-0 right-0 p-3 sm:p-4 bg-black/80 backdrop-blur-xl border-t border-white/5 md:hidden">
          <div className="flex gap-2">
            <a
              href="/api/admin/export-training"
              download
              className="flex-1 flex items-center justify-center gap-1 sm:gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white py-2 sm:py-3 rounded-lg font-medium text-xs sm:text-sm"
            >
              <Download className="size-4" />
              <span className="hidden sm:inline">Export Pending</span>
              <span className="sm:hidden">Pending</span>
            </a>
            <a
              href="/api/admin/export-training?includeUsed=true"
              download
              className="flex-1 flex items-center justify-center gap-1 sm:gap-2 bg-white/10 text-white py-2 sm:py-3 rounded-lg font-medium text-xs sm:text-sm border border-white/10"
            >
              <Download className="size-4" />
              <span className="hidden sm:inline">Export All</span>
              <span className="sm:hidden">All</span>
            </a>
          </div>
        </div>
      </main>
    </div>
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
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg sm:rounded-xl text-sm transition-all ${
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

// ============ DATA MANAGEMENT TAB ============

function DataManagementTab({
  stats,
  priceScans,
  trainingScans,
  imageStats,
  formatPrice,
  formatTimeAgo,
  onDelete,
  onViewImage,
}: {
  stats: FullStats | null;
  priceScans: PriceScan[];
  trainingScans: TrainingScan[];
  imageStats: ImageStats | null;
  formatPrice: (cents?: number) => string;
  formatTimeAgo: (ts: number) => string;
  onDelete: (type: string, itemId?: string) => void;
  onViewImage: (image: string, product?: string, confidence?: number) => void;
}) {
  return (
    <>
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Price Scans Management */}
        <GlassCard 
          title="Price Scans" 
          icon={<Scan className="size-5" />}
          action={
            <button
              onClick={() => onDelete("priceScans")}
              className="text-xs px-3 py-1 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
            >
              Delete All
            </button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Total Scans</div>
                <div className="text-2xl font-bold">{priceScans.length}</div>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Recent</div>
                <div className="text-2xl font-bold">{Math.min(priceScans.length, 10)}</div>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-zinc-500 border-b border-white/5 sticky top-0 bg-black/20">
                  <tr>
                    <th className="text-left py-2 px-3">Product</th>
                    <th className="text-right py-2 px-3">Price</th>
                    <th className="text-right py-2 px-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {priceScans.map((scan) => (
                    <tr key={scan._id} className="hover:bg-white/5">
                      <td className="py-2 px-3">
                        <div className="font-medium truncate max-w-[150px]">
                          {scan.product?.name || "Unknown"}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-green-400">
                        {formatPrice(scan.priceCents)}
                      </td>
                      <td className="py-2 px-3 text-right text-zinc-500">
                        {formatTimeAgo(scan.observedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {priceScans.length === 0 && (
                <div className="text-center py-8 text-zinc-500">No price scans</div>
              )}
            </div>
          </div>
        </GlassCard>

        {/* Training Data Management */}
        <GlassCard 
          title="Training Scans" 
          icon={<Brain className="size-5" />}
          action={
            <button
              onClick={() => onDelete("trainingScans")}
              className="text-xs px-3 py-1 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
            >
              Delete All
            </button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Total Scans</div>
                <div className="text-2xl font-bold">{trainingScans.length}</div>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Corrections</div>
                <div className="text-2xl font-bold">{trainingScans.filter(s => s.userCorrected).length}</div>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              <div className="space-y-3">
                {trainingScans.map((scan) => (
                  <div 
                    key={scan._id}
                    className="flex gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                    onClick={() => {
                      if (scan.imageBase64) {
                        onViewImage(scan.imageBase64, scan.productName, scan.detectedConfidence);
                      }
                    }}
                  >
                    {/* Thumbnail */}
                    {scan.imageBase64 && (
                      <img 
                        src={scan.imageBase64}
                        alt="Training scan"
                        className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-sm truncate">
                            {scan.productName || scan.barcode || "Unknown"}
                          </div>
                          {scan.productBrand && (
                            <div className="text-xs text-zinc-500 truncate">{scan.productBrand}</div>
                          )}
                        </div>
                        <span className={`inline-block px-2 py-1 rounded text-xs flex-shrink-0 ${
                          scan.userCorrected 
                            ? 'bg-orange-500/20 text-orange-400' 
                            : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {scan.userCorrected ? "Corrected" : "Accurate"}
                        </span>
                      </div>
                      <div className="flex gap-4 mt-2 text-xs text-zinc-500">
                        <span>Detected: ${(scan.detectedPrice || 0).toFixed(2)}</span>
                        <span>Conf: {scan.detectedConfidence ? (scan.detectedConfidence * 100).toFixed(0) : "?"}%</span>
                        <span>{formatTimeAgo(scan.timestamp)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {trainingScans.length === 0 && (
                <div className="text-center py-8 text-zinc-500">No training scans</div>
              )}
            </div>
          </div>
        </GlassCard>

        {/* Images Management */}
        <GlassCard 
          title="Product Images" 
          icon={<ImageIcon className="size-5" />}
          action={
            <button
              onClick={() => onDelete("images")}
              className="text-xs px-3 py-1 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
            >
              Delete All
            </button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Total Images</div>
                <div className="text-2xl font-bold">{imageStats?.productImages.total ?? 0}</div>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Training Images</div>
                <div className="text-2xl font-bold">{imageStats?.trainingImages.total ?? 0}</div>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">From OpenFoodFacts</span>
                <span className="font-mono">{imageStats?.productImages.fromOFF ?? 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">User Submitted</span>
                <span className="font-mono">{imageStats?.productImages.userSubmitted ?? 0}</span>
              </div>
              <div className="flex justify-between items-center border-t border-white/5 pt-3">
                <span className="text-zinc-400">Estimated Size</span>
                <span className="font-mono">{imageStats?.trainingImages.estimatedSizeMB ?? 0} MB</span>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Products Management */}
        <GlassCard 
          title="Products" 
          icon={<Package className="size-5" />}
          action={
            <button
              onClick={() => onDelete("products")}
              className="text-xs px-3 py-1 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
            >
              Delete All
            </button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">Total Products</div>
                <div className="text-2xl font-bold">{stats?.products.total ?? 0}</div>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <div className="text-sm text-zinc-500 mb-1">With Images</div>
                <div className="text-2xl font-bold">{stats?.products.withImages ?? 0}</div>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">From OpenFoodFacts</span>
                <span className="font-mono">{stats?.products.fromOFF ?? 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">Manual Entries</span>
                <span className="font-mono">{stats?.products.manual ?? 0}</span>
              </div>
              <div className="flex justify-between items-center border-t border-white/5 pt-3">
                <span className="text-zinc-400">Pending Review</span>
                <span className="font-mono text-orange-400">{stats?.products.pendingModeration ?? 0}</span>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>
    </>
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

// ============ LOCATIONS TAB ============

function LocationsTab({
  storeLocations,
  storeStats,
  onRefresh,
  setError,
}: {
  storeLocations: StoreLocation[];
  storeStats: StoreStats | null;
  onRefresh: () => Promise<void>;
  setError: (error: string | null) => void;
}) {
  const [overpassJson, setOverpassJson] = useState("");
  const [defaultStoreName, setDefaultStoreName] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [addMode, setAddMode] = useState<"import" | "manual">("import");
  const [isAddingLocation, setIsAddingLocation] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    errors: string[];
  } | null>(null);
  const [deleteConfirmAll, setDeleteConfirmAll] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Expanded store state
  const [expandedStoreId, setExpandedStoreId] = useState<string | null>(null);
  
  // Inline edit state
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEditName, setInlineEditName] = useState("");
  const [isSavingInline, setIsSavingInline] = useState(false);
  
  // Multi-select state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"rename" | "delete" | "hide" | "show" | null>(null);
  const [bulkRenameValue, setBulkRenameValue] = useState("");
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Chain dashboard dialog state
  const [chainDashboard, setChainDashboard] = useState<string | null>(null);

  // Search, filter, and sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterChain, setFilterChain] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "address" | "chain" | "count">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  // State abbreviation to full name mapping (includes common nicknames)
  const stateMap = useMemo(() => {
    return {
      // Standard abbreviations
      'al': 'alabama', 'ak': 'alaska', 'az': 'arizona', 'ar': 'arkansas',
      'ca': 'california', 'co': 'colorado', 'ct': 'connecticut', 'de': 'delaware',
      'fl': 'florida', 'ga': 'georgia', 'hi': 'hawaii', 'id': 'idaho',
      'il': 'illinois', 'in': 'indiana', 'ia': 'iowa', 'ks': 'kansas',
      'ky': 'kentucky', 'la': 'louisiana', 'me': 'maine', 'md': 'maryland',
      'ma': 'massachusetts', 'mi': 'michigan', 'mn': 'minnesota', 'ms': 'mississippi',
      'mo': 'missouri', 'mt': 'montana', 'ne': 'nebraska', 'nv': 'nevada',
      'nh': 'new hampshire', 'nj': 'new jersey', 'nm': 'new mexico', 'ny': 'new york',
      'nc': 'north carolina', 'nd': 'north dakota', 'oh': 'ohio', 'ok': 'oklahoma',
      'or': 'oregon', 'pa': 'pennsylvania', 'ri': 'rhode island', 'sc': 'south carolina',
      'sd': 'south dakota', 'tn': 'tennessee', 'tx': 'texas', 'ut': 'utah',
      'vt': 'vermont', 'va': 'virginia', 'wa': 'washington', 'wv': 'west virginia',
      'wi': 'wisconsin', 'wy': 'wyoming',
      // Common alternate abbreviations
      'fla': 'florida', 'calif': 'california', 'cali': 'california',
      'penn': 'pennsylvania', 'mass': 'massachusetts', 'tex': 'texas',
    };
  }, []);

  // Reverse lookup: state name to standard abbreviation
  const stateToAbbrev = useMemo(() => {
    return {
      'alabama': 'al', 'alaska': 'ak', 'arizona': 'az', 'arkansas': 'ar',
      'california': 'ca', 'colorado': 'co', 'connecticut': 'ct', 'delaware': 'de',
      'florida': 'fl', 'georgia': 'ga', 'hawaii': 'hi', 'idaho': 'id',
      'illinois': 'il', 'indiana': 'in', 'iowa': 'ia', 'kansas': 'ks',
      'kentucky': 'ky', 'louisiana': 'la', 'maine': 'me', 'maryland': 'md',
      'massachusetts': 'ma', 'michigan': 'mi', 'minnesota': 'mn', 'mississippi': 'ms',
      'missouri': 'mo', 'montana': 'mt', 'nebraska': 'ne', 'nevada': 'nv',
      'new hampshire': 'nh', 'new jersey': 'nj', 'new mexico': 'nm', 'new york': 'ny',
      'north carolina': 'nc', 'north dakota': 'nd', 'ohio': 'oh', 'oklahoma': 'ok',
      'oregon': 'or', 'pennsylvania': 'pa', 'rhode island': 'ri', 'south carolina': 'sc',
      'south dakota': 'sd', 'tennessee': 'tn', 'texas': 'tx', 'utah': 'ut',
      'vermont': 'vt', 'virginia': 'va', 'washington': 'wa', 'west virginia': 'wv',
      'wisconsin': 'wi', 'wyoming': 'wy',
    };
  }, []);

  // City nickname mappings (common abbreviations and nicknames)
  const cityNicknames = useMemo(() => {
    return {
      // Florida cities
      'tally': 'tallahassee', 'jax': 'jacksonville', 'miami': 'miami',
      'tampa': 'tampa', 'orlando': 'orlando', 'stpete': 'st. petersburg',
      'ftl': 'fort lauderdale', 'ftmyers': 'fort myers',
      // Major US cities
      'nola': 'new orleans', 'atl': 'atlanta', 'nyc': 'new york',
      'la': 'los angeles', 'sf': 'san francisco', 'philly': 'philadelphia',
      'chi': 'chicago', 'vegas': 'las vegas', 'dc': 'washington',
      'stl': 'st. louis', 'slc': 'salt lake city', 'dfw': 'dallas',
      'hou': 'houston', 'bos': 'boston', 'det': 'detroit', 'msp': 'minneapolis',
      'pdx': 'portland', 'sea': 'seattle', 'den': 'denver', 'phx': 'phoenix',
    };
  }, []);

  // Chain name aliases (common abbreviations and alternate names)
  const chainAliases = useMemo(() => {
    return {
      // Common chain abbreviations
      'wm': 'walmart', 'wmt': 'walmart', 'wal-mart': 'walmart',
      'tgt': 'target', 'tj': 'trader joe', 'tjs': 'trader joe',
      'wf': 'whole foods', 'wholefoods': 'whole foods',
      'aldi': 'aldi', 'lidl': 'lidl', 'costco': 'costco',
      'kroger': 'kroger', 'safeway': 'safeway', 'albertsons': 'albertsons',
      'publix': 'publix', 'heb': 'h-e-b', 'wegmans': 'wegmans',
      'winn-dixie': 'winn-dixie', 'winndixie': 'winn-dixie', 'wd': 'winn-dixie',
      'piggly': 'piggly wiggly', 'pigglywiggly': 'piggly wiggly',
      'foodlion': 'food lion', 'food-lion': 'food lion',
      'harrisTeeter': 'harris teeter', 'ht': 'harris teeter',
      'gianteagle': 'giant eagle', 'giant': 'giant',
    };
  }, []);

  // Check if a word is a prefix of any word in the text
  const prefixMatch = (text: string, prefix: string): boolean => {
    if (prefix.length < 2) return text.includes(prefix);
    const words = text.split(/[\s,.\-\/]+/);
    return words.some(word => word.startsWith(prefix));
  };

  // Simple Levenshtein distance for typo tolerance
  const levenshteinDistance = (a: string, b: string): number => {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    
    const matrix: number[][] = [];
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    return matrix[b.length][a.length];
  };

  // Check for fuzzy word match with typo tolerance
  const fuzzyWordMatch = (text: string, searchWord: string): boolean => {
    const words = text.split(/[\s,.\-\/]+/);
    const maxDistance = searchWord.length <= 4 ? 1 : 2; // Allow more typos for longer words
    
    return words.some(textWord => {
      if (textWord.length < 2) return false;
      // Exact prefix match is always good
      if (textWord.startsWith(searchWord)) return true;
      // For short search terms, only do prefix matching
      if (searchWord.length < 4) return false;
      // For longer terms, allow some typo tolerance
      const distance = levenshteinDistance(searchWord, textWord.substring(0, searchWord.length + 1));
      return distance <= maxDistance;
    });
  };

  // Smart search function with prefix matching, fuzzy matching, and abbreviation handling
  const smartMatch = (text: string, query: string): boolean => {
    if (!query.trim()) return true;
    const normalizedText = text.toLowerCase();
    const queryWords = query.toLowerCase().trim().split(/\s+/);
    
    // Check if each query word matches something in the text
    return queryWords.every(word => {
      // 1. Direct substring match (most common case)
      if (normalizedText.includes(word)) return true;
      
      // 2. Prefix match - "Florid" matches "Florida", "Tall" matches "Tallahassee"
      if (prefixMatch(normalizedText, word)) return true;
      
      // 3. State handling - check abbreviation, full name, AND the standard abbreviation
      const expandedState = stateMap[word as keyof typeof stateMap];
      if (expandedState) {
        // Check if full state name is in text
        if (normalizedText.includes(expandedState) || prefixMatch(normalizedText, expandedState)) return true;
        // Also check if the STANDARD abbreviation is in text (e.g., "tex" -> "texas" -> "tx")
        const standardAbbrev = stateToAbbrev[expandedState as keyof typeof stateToAbbrev];
        if (standardAbbrev && normalizedText.includes(standardAbbrev)) return true;
      }
      
      // 4. Check if search word is a prefix of a state name (e.g., "tex" is prefix of "texas")
      const matchingState = Object.values(stateMap).find(state => state.startsWith(word) && word.length >= 3);
      if (matchingState) {
        if (normalizedText.includes(matchingState) || prefixMatch(normalizedText, matchingState)) return true;
        const standardAbbrev = stateToAbbrev[matchingState as keyof typeof stateToAbbrev];
        if (standardAbbrev && normalizedText.includes(standardAbbrev)) return true;
      }
      
      // 5. City nickname expansion - "Tally" matches "Tallahassee"
      const expandedCity = cityNicknames[word as keyof typeof cityNicknames];
      if (expandedCity && (normalizedText.includes(expandedCity) || prefixMatch(normalizedText, expandedCity))) return true;
      
      // 6. Chain alias expansion - "WM" matches "Walmart", "TJ" matches "Trader Joe"
      const expandedChain = chainAliases[word as keyof typeof chainAliases];
      if (expandedChain && (normalizedText.includes(expandedChain) || prefixMatch(normalizedText, expandedChain))) return true;
      
      // 7. Reverse check - full state name matches abbreviation in text
      const stateAbbrev = stateToAbbrev[word as keyof typeof stateToAbbrev];
      if (stateAbbrev && normalizedText.includes(stateAbbrev)) return true;
      
      // 8. Fuzzy match for typo tolerance (only for longer search terms)
      if (word.length >= 4 && fuzzyWordMatch(normalizedText, word)) return true;
      
      return false;
    });
  };

  // Combined search matching - checks name, address, and chain
  const matchesSearch = (loc: StoreLocation): boolean => {
    if (!searchQuery.trim()) return true;
    const searchableText = [
      loc.name,
      loc.address || "",
      loc.chainName,
    ].join(" ");
    return smartMatch(searchableText, searchQuery);
  };

  // Filter and sort locations
  const filteredLocations = useMemo(() => {
    const result = storeLocations.filter(loc => {
      // Apply search
      if (!matchesSearch(loc)) return false;
      // Apply chain filter
      if (filterChain !== "all" && loc.chainName !== filterChain) return false;
      return true;
    });

    // Apply sorting
    if (sortBy === "count") {
      // Sort by location count (number of locations in the filtered results for each chain)
      const chainCounts = new Map<string, number>();
      result.forEach(loc => {
        chainCounts.set(loc.chainName, (chainCounts.get(loc.chainName) || 0) + 1);
      });
      result.sort((a, b) => {
        const countA = chainCounts.get(a.chainName) || 0;
        const countB = chainCounts.get(b.chainName) || 0;
        if (sortOrder === "asc") {
          return countA - countB;
        } else {
          return countB - countA;
        }
      });
    } else {
      result.sort((a, b) => {
        let compareA: string;
        let compareB: string;
        
        switch (sortBy) {
          case "name":
            compareA = a.name.toLowerCase();
            compareB = b.name.toLowerCase();
            break;
          case "address":
            compareA = (a.address || "").toLowerCase();
            compareB = (b.address || "").toLowerCase();
            break;
          case "chain":
            compareA = a.chainName.toLowerCase();
            compareB = b.chainName.toLowerCase();
            break;
          default:
            compareA = a.name.toLowerCase();
            compareB = b.name.toLowerCase();
        }

        if (sortOrder === "asc") {
          return compareA.localeCompare(compareB);
        } else {
          return compareB.localeCompare(compareA);
        }
      });
    }

    return result;
  }, [storeLocations, searchQuery, filterChain, sortBy, sortOrder]);

  // Get chain counts for sorting display
  const chainCounts = useMemo(() => {
    const counts = new Map<string, number>();
    storeLocations.forEach(loc => {
      counts.set(loc.chainName, (counts.get(loc.chainName) || 0) + 1);
    });
    return counts;
  }, [storeLocations]);

  // Get unique chain names for filter dropdown
  const uniqueChains = useMemo(() => {
    const chains = [...new Set(storeLocations.map(loc => loc.chainName))];
    return chains.sort();
  }, [storeLocations]);

  // Toggle selection
  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  // Select all in a chain
  const selectAllInChain = (locations: StoreLocation[]) => {
    const newSet = new Set(selectedIds);
    const allSelected = locations.every(loc => newSet.has(loc._id));
    if (allSelected) {
      locations.forEach(loc => newSet.delete(loc._id));
    } else {
      locations.forEach(loc => newSet.add(loc._id));
    }
    setSelectedIds(newSet);
  };

  // Select all
  const selectAll = () => {
    if (selectedIds.size === storeLocations.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(storeLocations.map(loc => loc._id)));
    }
  };

  // Inline edit handlers
  const startInlineEdit = (loc: StoreLocation, e: React.MouseEvent) => {
    e.stopPropagation();
    setInlineEditId(loc._id);
    setInlineEditName(loc.name);
  };

  const saveInlineEdit = async () => {
    if (!inlineEditId || !inlineEditName.trim()) return;
    
    setIsSavingInline(true);
    try {
      const response = await fetch("/api/admin/stores", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: inlineEditId,
          name: inlineEditName.trim(),
        }),
      });

      if (response.ok) {
        setInlineEditId(null);
        await onRefresh();
      } else {
        const data = await response.json();
        setError(data.error || "Failed to save");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setIsSavingInline(false);
    }
  };

  const cancelInlineEdit = () => {
    setInlineEditId(null);
    setInlineEditName("");
  };

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    
    setIsBulkProcessing(true);
    try {
      const promises = Array.from(selectedIds).map(id =>
        fetch(`/api/admin/stores?id=${id}`, { method: "DELETE" })
      );
      await Promise.all(promises);
      setSelectedIds(new Set());
      setBulkAction(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk delete failed");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Bulk rename
  const handleBulkRename = async () => {
    if (selectedIds.size === 0 || !bulkRenameValue.trim()) return;
    
    setIsBulkProcessing(true);
    try {
      const promises = Array.from(selectedIds).map(id =>
        fetch("/api/admin/stores", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeId: id,
            name: bulkRenameValue.trim(),
          }),
        })
      );
      await Promise.all(promises);
      setSelectedIds(new Set());
      setBulkAction(null);
      setBulkRenameValue("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk rename failed");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Bulk hide/show
  const handleBulkHide = async (hide: boolean) => {
    if (selectedIds.size === 0) return;
    
    setIsBulkProcessing(true);
    try {
      await fetch("/api/admin/stores", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeIds: Array.from(selectedIds),
          hidden: hide,
        }),
      });
      setSelectedIds(new Set());
      setBulkAction(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Bulk ${hide ? 'hide' : 'show'} failed`);
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Toggle single store hide
  const handleToggleHide = async (loc: StoreLocation) => {
    try {
      await fetch("/api/admin/stores", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: loc._id,
          hidden: !loc.hidden,
        }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle visibility");
    }
  };

  // Handle manual location add
  const handleAddLocation = async (locationData: any) => {
    setIsAddingLocation(true);
    try {
      const response = await fetch("/api/admin/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "manual",
          chainName: locationData.chainName,
          storeName: locationData.storeName,
          address: locationData.street,
          city: locationData.city,
          state: locationData.state,
          zipCode: locationData.zipCode,
          lat: locationData.lat,
          lng: locationData.lng,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        await onRefresh();
      } else {
        throw new Error(result.error || "Failed to add location");
      }
    } catch (err) {
      throw err;
    } finally {
      setIsAddingLocation(false);
    }
  };

  const handleImport = async () => {
    if (!overpassJson.trim()) {
      setError("Please paste Overpass API JSON data");
      return;
    }

    setIsImporting(true);
    setImportResult(null);
    setError(null);

    try {
      // Parse the JSON
      let data;
      try {
        data = JSON.parse(overpassJson);
      } catch {
        setError("Invalid JSON format. Please paste valid Overpass API response.");
        setIsImporting(false);
        return;
      }

      const response = await fetch("/api/admin/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          defaultStoreName: defaultStoreName || undefined,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        setImportResult({
          imported: result.imported,
          skipped: result.skipped,
          errors: result.errors || [],
        });
        if (result.imported > 0) {
          setOverpassJson("");
          setDefaultStoreName("");
          await onRefresh();
        }
      } else {
        setError(result.error || "Import failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setIsImporting(false);
    }
  };

  const handleDeleteAll = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch("/api/admin/stores?all=true", {
        method: "DELETE",
      });
      
      if (response.ok) {
        setDeleteConfirmAll(false);
        await onRefresh();
      } else {
        const data = await response.json();
        setError(data.error || "Delete failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteOne = async (storeId: string) => {
    try {
      const response = await fetch(`/api/admin/stores?id=${storeId}`, {
        method: "DELETE",
      });
      
      if (response.ok) {
        await onRefresh();
      } else {
        const data = await response.json();
        setError(data.error || "Delete failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  // Group locations by chain (using filtered locations)
  const locationsByChain = useMemo(() => {
    return filteredLocations.reduce((acc, loc) => {
      if (!acc[loc.chainName]) acc[loc.chainName] = [];
      acc[loc.chainName].push(loc);
      return acc;
    }, {} as Record<string, StoreLocation[]>);
  }, [filteredLocations]);

  return (
    <>
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MiniMetricCard 
          label="Total Locations" 
          value={storeStats?.totalLocations ?? 0} 
          icon={<MapPin className="size-4" />}
          color="orange"
        />
        <MiniMetricCard 
          label="Store Chains" 
          value={Object.keys(locationsByChain).length} 
          icon={<Store className="size-4" />}
          color="blue"
        />
        <MiniMetricCard 
          label="All Stores" 
          value={storeStats?.totalStores ?? 0} 
          icon={<Database className="size-4" />}
          color="green"
        />
        <MiniMetricCard 
          label="Unique Chains" 
          value={storeStats?.chains ?? 0} 
          icon={<Layers className="size-4" />}
          color="purple"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Import/Manual Add Panel */}
        <GlassCard 
          title={addMode === "import" ? "Import from Overpass API" : "Add Location Manually"}
          icon={addMode === "import" ? <Upload className="size-5" /> : <MapPin className="size-5" />}
          action={
            <button
              onClick={() => setAddMode(addMode === "import" ? "manual" : "import")}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-zinc-400 hover:text-white"
              title={`Switch to ${addMode === "import" ? "manual" : "import"} mode`}
            >
              {addMode === "import" ? <Pencil className="size-4" /> : <Upload className="size-4" />}
            </button>
          }
        >
          {addMode === "import" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-2">
                  Store Name Override (optional)
                </label>
                <input
                  type="text"
                  value={defaultStoreName}
                  onChange={(e) => setDefaultStoreName(e.target.value)}
                  placeholder="e.g., Publix, Walmart, etc."
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50"
                />
                <p className="mt-1 text-xs text-zinc-500">
                  If left blank, the name will be extracted from the Overpass data (brand/name tags)
                </p>
              </div>

              <div>
                <label className="block text-sm text-zinc-400 mb-2">
                  Overpass API JSON Data
                </label>
                <textarea
                  value={overpassJson}
                  onChange={(e) => setOverpassJson(e.target.value)}
                  placeholder={`Paste your Overpass API JSON response here...

Example format:
{
  "elements": [
    {
      "type": "node",
      "id": 12345,
      "lat": 30.462,
      "lon": -84.226,
      "tags": {
        "name": "Publix",
        "addr:street": "Main St",
        ...
      }
    }
  ]
}`}
                  className="w-full h-64 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50 font-mono text-sm resize-none"
                />
              </div>

              <button
                onClick={handleImport}
                disabled={isImporting || !overpassJson.trim()}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:from-zinc-600 disabled:to-zinc-700 text-white py-3 rounded-xl font-medium transition-all disabled:cursor-not-allowed"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="size-4" />
                    Import Locations
                  </>
                )}
              </button>

              {/* Import Result */}
              {importResult && (
                <div className={`p-4 rounded-xl ${
                  importResult.imported > 0 
                    ? 'bg-green-500/10 border border-green-500/30' 
                    : 'bg-orange-500/10 border border-orange-500/30'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    {importResult.imported > 0 ? (
                      <CheckCircle className="size-5 text-green-400" />
                    ) : (
                      <AlertCircle className="size-5 text-orange-400" />
                    )}
                    <span className="font-medium">
                      {importResult.imported > 0 ? 'Import Successful!' : 'Import Complete'}
                    </span>
                  </div>
                  <div className="text-sm text-zinc-400">
                    <p>✓ {importResult.imported} locations imported</p>
                    <p>⏭ {importResult.skipped} skipped (duplicates or invalid)</p>
                  </div>
                  {importResult.errors.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <p className="text-xs text-zinc-500 mb-1">Errors/Skips:</p>
                      <div className="max-h-24 overflow-y-auto text-xs text-zinc-500 space-y-0.5">
                        {importResult.errors.slice(0, 10).map((err, i) => (
                          <p key={i}>• {err}</p>
                        ))}
                        {importResult.errors.length > 10 && (
                          <p>...and {importResult.errors.length - 10} more</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Help Info */}
              <div className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
                <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                  <MapIcon className="size-4 text-zinc-400" />
                  How to Get Overpass Data
                </h4>
                <ol className="text-xs text-zinc-500 space-y-1.5 list-decimal list-inside">
                  <li>Go to <a href="https://overpass-turbo.eu/" target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:text-orange-300">overpass-turbo.eu</a></li>
                  <li>Search for grocery stores in your area</li>
                  <li>Click &quot;Export&quot; → &quot;raw data directly from Overpass API&quot;</li>
                  <li>Copy the entire JSON response</li>
                  <li>Paste it in the text area above</li>
                </ol>
                <div className="mt-3 p-2 bg-white/5 rounded-lg">
                  <p className="text-xs text-zinc-400 font-mono">
                    Example Overpass query:
                  </p>
                  <code className="text-xs text-orange-400/80 break-all">
                    {"[out:json];node[shop=supermarket]({{bbox}});out;"}
                  </code>
                </div>
              </div>
            </div>
          ) : (
            <AddLocationForm
              onAdd={handleAddLocation}
              isLoading={isAddingLocation}
            />
          )}
        </GlassCard>

        {/* Locations List */}
        <GlassCard 
          title="Imported Locations" 
          icon={<MapPin className="size-5" />}
          action={
            storeLocations.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={selectAll}
                  className="text-xs px-3 py-1 bg-white/10 text-zinc-300 hover:bg-white/20 rounded-lg transition-colors"
                >
                  {selectedIds.size === storeLocations.length ? "Deselect All" : "Select All"}
                </button>
                <button
                  onClick={() => setDeleteConfirmAll(true)}
                  className="text-xs px-3 py-1 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
                >
                  Delete All
                </button>
              </div>
            )
          }
        >
          <div className="space-y-4">
            {/* Search and Filter Bar */}
            <div className="space-y-3">
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search locations... (e.g., 'Publix Tallahassee' or 'Walmart Florida')"
                  className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50 text-sm"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-white/10 text-zinc-500 hover:text-white transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>

              {/* Filter and Sort Controls */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Chain Filter Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setFilterOpen(!filterOpen);
                      setSortOpen(false);
                    }}
                    className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white hover:bg-white/10 hover:border-white/20 transition-all flex items-center gap-2"
                  >
                    <span className="text-zinc-300">
                      {filterChain === "all" ? "All Chains" : filterChain}
                    </span>
                    <ChevronDown className="size-4 text-zinc-500" />
                  </button>
                  {filterOpen && (
                    <div className="absolute top-full left-0 mt-1 w-64 bg-white/35 backdrop-blur-xl border border-white/35 rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
                      <button
                        onClick={() => {
                          setFilterChain("all");
                          setFilterOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                          filterChain === "all"
                            ? "bg-orange-500/30 text-orange-300 font-medium"
                            : "text-white hover:bg-white/10"
                        }`}
                      >
                        All Chains ({storeLocations.length})
                      </button>
                      {uniqueChains.map(chain => (
                        <button
                          key={chain}
                          onClick={() => {
                            setFilterChain(chain);
                            setFilterOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center justify-between ${
                            filterChain === chain
                              ? "bg-orange-500/30 text-orange-300 font-medium"
                              : "text-white hover:bg-white/10"
                          }`}
                        >
                          <span>{chain}</span>
                          <span className="text-xs text-zinc-500">{chainCounts.get(chain) || 0}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {filterOpen && (
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setFilterOpen(false)}
                    />
                  )}
                </div>

                {/* Sort By Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setSortOpen(!sortOpen);
                      setFilterOpen(false);
                    }}
                    className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white hover:bg-white/10 hover:border-white/20 transition-all flex items-center gap-2"
                  >
                    <span className="text-zinc-300">
                      {sortBy === "name" ? "Sort by Name" : sortBy === "address" ? "Sort by Address" : sortBy === "chain" ? "Sort by Chain" : "Sort by Count"}
                    </span>
                    <ChevronDown className="size-4 text-zinc-500" />
                  </button>
                  {sortOpen && (
                    <div className="absolute top-full left-0 mt-1 w-56 bg-white/35 backdrop-blur-xl border border-white/35 rounded-xl shadow-xl z-50">
                      {[
                        { value: "name", label: "Sort by Name" },
                        { value: "address", label: "Sort by Address" },
                        { value: "chain", label: "Sort by Chain" },
                        { value: "count", label: "Sort by Location Count" },
                      ].map(option => (
                        <button
                          key={option.value}
                          onClick={() => {
                            setSortBy(option.value as "name" | "address" | "chain" | "count");
                            setSortOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors first:rounded-t-xl last:rounded-b-xl ${
                            sortBy === option.value
                              ? "bg-orange-500/30 text-orange-300 font-medium"
                              : "text-white hover:bg-white/10"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {sortOpen && (
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setSortOpen(false)}
                    />
                  )}
                </div>

                {/* Sort Order */}
                <button
                  onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-zinc-300 hover:bg-white/10 transition-colors"
                  title={sortOrder === "asc" ? "Ascending" : "Descending"}
                >
                  {sortOrder === "asc" ? (
                    <>
                      <ArrowUpRight className="size-3" />
                      A-Z
                    </>
                  ) : (
                    <>
                      <ArrowDownRight className="size-3" />
                      Z-A
                    </>
                  )}
                </button>

                {/* Results count */}
                <div className="flex-1" />
                <span className="text-xs text-zinc-500">
                  {filteredLocations.length === storeLocations.length 
                    ? `${storeLocations.length} location${storeLocations.length !== 1 ? 's' : ''}`
                    : `${filteredLocations.length} of ${storeLocations.length} locations`
                  }
                </span>
              </div>
            </div>

            {/* Bulk Actions Bar */}
            {selectedIds.size > 0 && (
              <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-3 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="size-4 text-orange-400" />
                  <span className="text-orange-300 font-medium">{selectedIds.size} selected</span>
                </div>
                <div className="flex-1" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setBulkAction("rename")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Pencil className="size-3" />
                    Rename All
                  </button>
                  <button
                    onClick={() => setBulkAction("hide")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 rounded-lg text-xs font-medium transition-colors"
                  >
                    <EyeOff className="size-3" />
                    Hide Selected
                  </button>
                  <button
                    onClick={() => setBulkAction("show")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Eye className="size-3" />
                    Show Selected
                  </button>
                  <button
                    onClick={() => setBulkAction("delete")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Trash2 className="size-3" />
                    Delete Selected
                  </button>
                  <button
                    onClick={() => setSelectedIds(new Set())}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 text-zinc-400 hover:bg-white/20 rounded-lg text-xs font-medium transition-colors"
                  >
                    <X className="size-3" />
                    Clear
                  </button>
                </div>
              </div>
            )}

            {storeLocations.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <MapPin className="size-12 mx-auto mb-4 opacity-50" />
                <p>No store locations imported yet</p>
                <p className="text-xs mt-1">Import Overpass data to add locations</p>
              </div>
            ) : filteredLocations.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <Search className="size-12 mx-auto mb-4 opacity-50" />
                <p>No locations match your search</p>
                <p className="text-xs mt-1">Try adjusting your search or filters</p>
                <button
                  onClick={() => { setSearchQuery(""); setFilterChain("all"); }}
                  className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="max-h-[600px] overflow-y-auto space-y-4">
                {Object.entries(locationsByChain).map(([chainName, locations]) => {
                  const chainSelected = locations.filter(loc => selectedIds.has(loc._id)).length;
                  const allChainSelected = chainSelected === locations.length;
                  const hiddenCount = locations.filter(loc => loc.hidden).length;
                  const isInSelectionMode = selectedIds.size > 0;
                  
                  return (
                    <div key={chainName} className="bg-white/5 rounded-xl overflow-hidden">
                      {/* Chain Header */}
                      <div 
                        className="flex items-center gap-3 p-4 border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => {
                          // If in selection mode, toggle chain selection
                          // Otherwise, open chain dashboard
                          if (isInSelectionMode) {
                            selectAllInChain(locations);
                          } else {
                            setChainDashboard(chainName);
                          }
                        }}
                      >
                        {/* Only show checkbox when in selection mode */}
                        {isInSelectionMode && (
                          <div 
                            onClick={(e) => { e.stopPropagation(); selectAllInChain(locations); }}
                            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                              allChainSelected 
                                ? 'bg-orange-500 border-orange-500' 
                                : chainSelected > 0 
                                  ? 'bg-orange-500/50 border-orange-500' 
                                  : 'border-zinc-600 hover:border-zinc-500'
                            }`}
                          >
                            {(allChainSelected || chainSelected > 0) && (
                              <CheckCircle className="size-3 text-white" />
                            )}
                          </div>
                        )}
                        <Store className="size-4 text-orange-400" />
                        <span className="font-medium flex-1">{chainName}</span>
                        {hiddenCount > 0 && (
                          <span className="text-xs text-yellow-500/70 bg-yellow-500/10 px-2 py-1 rounded-full flex items-center gap-1">
                            <EyeOff className="size-3" />
                            {hiddenCount} hidden
                          </span>
                        )}
                        <span className="text-xs text-zinc-500 bg-white/5 px-2 py-1 rounded-full">
                          {locations.length} location{locations.length !== 1 ? 's' : ''}
                        </span>
                        <ChevronRight className="size-4 text-zinc-500" />
                      </div>
                      
                      {/* Location Items */}
                      <div className="divide-y divide-white/5">
                        {locations.map((loc) => {
                          const isSelected = selectedIds.has(loc._id);
                          const isExpanded = expandedStoreId === loc._id;
                          const isEditing = inlineEditId === loc._id;
                          const isHidden = loc.hidden === true;
                          
                          return (
                            <div key={loc._id} className={isHidden ? 'opacity-50' : ''}>
                              {/* Location Row */}
                              <div 
                                className={`flex items-center gap-3 p-3 transition-colors cursor-pointer ${
                                  isExpanded ? 'bg-white/10' : 'hover:bg-white/5'
                                } ${isSelected ? 'bg-orange-500/5' : ''} ${isHidden ? 'bg-yellow-500/5' : ''}`}
                              >
                                {/* Checkbox */}
                                <div 
                                  onClick={(e) => { e.stopPropagation(); toggleSelect(loc._id); }}
                                  className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors cursor-pointer ${
                                    isSelected 
                                      ? 'bg-orange-500 border-orange-500' 
                                      : 'border-zinc-600 hover:border-zinc-500'
                                  }`}
                                >
                                  {isSelected && <CheckCircle className="size-2.5 text-white" />}
                                </div>
                                
                                {/* Hidden indicator */}
                                {isHidden && (
                                  <div className="p-1 rounded bg-yellow-500/20" title="Hidden from app">
                                    <EyeOff className="size-3 text-yellow-500" />
                                  </div>
                                )}
                                
                                {/* Main Content - Clickable to expand */}
                                <div 
                                  className="flex-1 min-w-0"
                                  onClick={() => setExpandedStoreId(isExpanded ? null : loc._id)}
                                >
                                  <div className="flex items-center gap-2 group/name">
                                    {isEditing ? (
                                      <div className="flex items-center gap-2 flex-1" onClick={e => e.stopPropagation()}>
                                        <input
                                          type="text"
                                          value={inlineEditName}
                                          onChange={(e) => setInlineEditName(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') saveInlineEdit();
                                            if (e.key === 'Escape') cancelInlineEdit();
                                          }}
                                          autoFocus
                                          className="flex-1 px-2 py-1 bg-white/10 border border-blue-500/50 rounded text-sm text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        />
                                        <button
                                          onClick={saveInlineEdit}
                                          disabled={isSavingInline}
                                          className="p-1 rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 disabled:opacity-50"
                                        >
                                          <Save className="size-3" />
                                        </button>
                                        <button
                                          onClick={cancelInlineEdit}
                                          className="p-1 rounded bg-white/10 text-zinc-400 hover:bg-white/20"
                                        >
                                          <X className="size-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        <span className="font-medium text-sm truncate">{loc.name}</span>
                                        <button
                                          onClick={(e) => startInlineEdit(loc, e)}
                                          className="p-1 rounded bg-blue-500/10 text-blue-400 opacity-0 group-hover/name:opacity-100 hover:bg-blue-500/20 transition-all"
                                          title="Edit name"
                                        >
                                          <Pencil className="size-2.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                  {loc.address && (
                                    <div className="text-xs text-zinc-500 truncate mt-0.5">
                                      {loc.address}
                                    </div>
                                  )}
                                </div>
                                
                                {/* Expand Arrow */}
                                <ChevronRight 
                                  className={`size-4 text-zinc-500 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                                  onClick={() => setExpandedStoreId(isExpanded ? null : loc._id)}
                                />
                              </div>
                              
                              {/* Expanded Dashboard */}
                              {isExpanded && (
                                <div className="bg-white/5 border-t border-white/5 p-4">
                                  <div className="grid grid-cols-2 gap-4 mb-4">
                                    {/* Coordinates */}
                                    <div className="bg-white/5 rounded-lg p-3">
                                      <div className="text-xs text-zinc-500 mb-1">Coordinates</div>
                                      <div className="font-mono text-sm">
                                        {loc.lat?.toFixed(6)}, {loc.lng?.toFixed(6)}
                                      </div>
                                    </div>
                                    {/* Chain */}
                                    <div className="bg-white/5 rounded-lg p-3">
                                      <div className="text-xs text-zinc-500 mb-1">Chain</div>
                                      <div className="text-sm font-medium">{loc.chainName}</div>
                                    </div>
                                  </div>
                                  
                                  {/* Full Address */}
                                  {loc.address && (
                                    <div className="bg-white/5 rounded-lg p-3 mb-4">
                                      <div className="text-xs text-zinc-500 mb-1">Full Address</div>
                                      <div className="text-sm">{loc.address}</div>
                                    </div>
                                  )}
                                  
                                  {/* Actions */}
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => startInlineEdit(loc, {} as React.MouseEvent)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 rounded-lg text-xs font-medium transition-colors"
                                    >
                                      <Pencil className="size-3" />
                                      Edit Details
                                    </button>
                                    <button
                                      onClick={() => handleToggleHide(loc)}
                                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                        loc.hidden 
                                          ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30' 
                                          : 'bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30'
                                      }`}
                                    >
                                      {loc.hidden ? (
                                        <>
                                          <Eye className="size-3" />
                                          Show in App
                                        </>
                                      ) : (
                                        <>
                                          <EyeOff className="size-3" />
                                          Hide from App
                                        </>
                                      )}
                                    </button>
                                    {loc.lat && loc.lng && (
                                      <a
                                        href={`https://www.google.com/maps?q=${loc.lat},${loc.lng}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-lg text-xs font-medium transition-colors"
                                      >
                                        <ExternalLink className="size-3" />
                                        View on Map
                                      </a>
                                    )}
                                    <button
                                      onClick={() => handleDeleteOne(loc._id)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-xs font-medium transition-colors ml-auto"
                                    >
                                      <Trash2 className="size-3" />
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Delete All Confirmation Modal */}
      {deleteConfirmAll && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-zinc-950 border border-white/10 rounded-2xl p-6 max-w-sm">
            <h3 className="text-lg font-semibold text-red-400 mb-2">Delete All Locations</h3>
            <p className="text-zinc-400 mb-6">
              Are you sure you want to delete all {storeLocations.length} store locations? 
              This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirmAll(false)}
                disabled={isDeleting}
                className="flex-1 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAll}
                disabled={isDeleting}
                className="flex-1 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Delete All"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Rename Modal */}
      {bulkAction === "rename" && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/10 rounded-2xl p-6 max-w-md w-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Pencil className="size-5 text-blue-400" />
                Rename {selectedIds.size} Location{selectedIds.size !== 1 ? 's' : ''}
              </h3>
              <button
                onClick={() => setBulkAction(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1.5">
                  New Name for All Selected
                </label>
                <input
                  type="text"
                  value={bulkRenameValue}
                  onChange={(e) => setBulkRenameValue(e.target.value)}
                  placeholder="e.g., Publix"
                  autoFocus
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                />
                <p className="mt-2 text-xs text-zinc-500">
                  All {selectedIds.size} selected locations will be renamed to this value.
                </p>
              </div>

              {/* Preview of selected locations */}
              <div className="bg-white/5 rounded-xl p-3 max-h-32 overflow-y-auto">
                <p className="text-xs text-zinc-500 mb-2">Selected locations:</p>
                <div className="space-y-1">
                  {storeLocations
                    .filter(loc => selectedIds.has(loc._id))
                    .slice(0, 5)
                    .map(loc => (
                      <div key={loc._id} className="text-xs text-zinc-400 truncate">
                        • {loc.name} ({loc.address?.split(',')[0] || 'No address'})
                      </div>
                    ))}
                  {selectedIds.size > 5 && (
                    <div className="text-xs text-zinc-500">...and {selectedIds.size - 5} more</div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setBulkAction(null)}
                disabled={isBulkProcessing}
                className="flex-1 px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkRename}
                disabled={isBulkProcessing || !bulkRenameValue.trim()}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isBulkProcessing ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    Renaming...
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    Rename All
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {bulkAction === "delete" && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/10 rounded-2xl p-6 max-w-md w-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-red-400 flex items-center gap-2">
                <Trash2 className="size-5" />
                Delete {selectedIds.size} Location{selectedIds.size !== 1 ? 's' : ''}
              </h3>
              <button
                onClick={() => setBulkAction(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-zinc-400">
                Are you sure you want to delete these {selectedIds.size} locations? This cannot be undone.
              </p>

              {/* Preview of selected locations */}
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 max-h-40 overflow-y-auto">
                <p className="text-xs text-red-400 mb-2">Locations to be deleted:</p>
                <div className="space-y-1">
                  {storeLocations
                    .filter(loc => selectedIds.has(loc._id))
                    .slice(0, 8)
                    .map(loc => (
                      <div key={loc._id} className="text-xs text-zinc-400 truncate">
                        • {loc.name} ({loc.address?.split(',')[0] || 'No address'})
                      </div>
                    ))}
                  {selectedIds.size > 8 && (
                    <div className="text-xs text-zinc-500">...and {selectedIds.size - 8} more</div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setBulkAction(null)}
                disabled={isBulkProcessing}
                className="flex-1 px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={isBulkProcessing}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50"
              >
                {isBulkProcessing ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4" />
                    Delete All Selected
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chain Dashboard Modal */}
      {chainDashboard && (() => {
        const chainLocations = storeLocations.filter(loc => loc.chainName === chainDashboard);
        const visibleCount = chainLocations.filter(loc => !loc.hidden).length;
        const hiddenCount = chainLocations.filter(loc => loc.hidden).length;
        const cities = [...new Set(chainLocations.map(loc => {
          const parts = (loc.address || "").split(",");
          return parts.length >= 2 ? parts[parts.length - 2]?.trim() : "Unknown";
        }))].filter(Boolean);
        const states = [...new Set(chainLocations.map(loc => {
          const parts = (loc.address || "").split(",");
          const lastPart = parts[parts.length - 1]?.trim() || "";
          const stateMatch = lastPart.match(/([A-Z]{2})/);
          return stateMatch ? stateMatch[1] : null;
        }))].filter(Boolean);
        
        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900/95 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-orange-500/20">
                    <Store className="size-6 text-orange-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">{chainDashboard}</h2>
                    <p className="text-sm text-zinc-500">Chain Overview</p>
                  </div>
                </div>
                <button
                  onClick={() => setChainDashboard(null)}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="size-5 text-zinc-400" />
                </button>
              </div>
              
              {/* Stats Grid */}
              <div className="p-6 space-y-6 overflow-y-auto max-h-[60vh]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white/5 rounded-xl p-4 text-center">
                    <div className="text-3xl font-bold text-white">{chainLocations.length}</div>
                    <div className="text-xs text-zinc-500 mt-1">Total Locations</div>
                  </div>
                  <div className="bg-green-500/10 rounded-xl p-4 text-center">
                    <div className="text-3xl font-bold text-green-400">{visibleCount}</div>
                    <div className="text-xs text-zinc-500 mt-1">Visible</div>
                  </div>
                  <div className="bg-zinc-500/10 rounded-xl p-4 text-center">
                    <div className="text-3xl font-bold text-zinc-400">{hiddenCount}</div>
                    <div className="text-xs text-zinc-500 mt-1">Hidden</div>
                  </div>
                  <div className="bg-blue-500/10 rounded-xl p-4 text-center">
                    <div className="text-3xl font-bold text-blue-400">{cities.length}</div>
                    <div className="text-xs text-zinc-500 mt-1">Cities</div>
                  </div>
                </div>

                {/* States */}
                {states.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-zinc-400 mb-2">States</h3>
                    <div className="flex flex-wrap gap-2">
                      {states.map(state => (
                        <span key={state} className="px-3 py-1 bg-white/5 rounded-full text-sm">
                          {state}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cities */}
                {cities.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-zinc-400 mb-2">Cities ({cities.length})</h3>
                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                      {cities.slice(0, 20).map(city => (
                        <span key={city} className="px-3 py-1 bg-white/5 rounded-full text-sm">
                          {city}
                        </span>
                      ))}
                      {cities.length > 20 && (
                        <span className="px-3 py-1 bg-white/10 rounded-full text-sm text-zinc-500">
                          +{cities.length - 20} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Locations List */}
                <div>
                  <h3 className="text-sm font-medium text-zinc-400 mb-2">Locations</h3>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {chainLocations.map(loc => (
                      <div 
                        key={loc._id} 
                        className={`flex items-center justify-between p-2 rounded-lg ${loc.hidden ? 'bg-zinc-800/50 opacity-60' : 'bg-white/5'}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{loc.name}</div>
                          <div className="text-xs text-zinc-500 truncate">{loc.address}</div>
                        </div>
                        <div className="flex items-center gap-2 ml-2">
                          {loc.hidden && (
                            <span className="text-xs px-2 py-0.5 bg-zinc-700 rounded text-zinc-400">Hidden</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-2 pt-4 border-t border-white/10">
                  <button
                    onClick={() => {
                      setSelectedIds(new Set(chainLocations.map(l => l._id)));
                      setChainDashboard(null);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
                  >
                    <CheckCircle className="size-4" />
                    Select All ({chainLocations.length})
                  </button>
                  <button
                    onClick={async () => {
                      const visibleIds = chainLocations.filter(l => !l.hidden).map(l => l._id);
                      if (visibleIds.length === 0) return;
                      try {
                        await Promise.all(visibleIds.map(id =>
                          fetch("/api/admin/stores", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ storeId: id, hidden: true }),
                          })
                        ));
                        await onRefresh();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Failed to hide");
                      }
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm transition-colors"
                  >
                    <EyeOff className="size-4" />
                    Hide All Visible ({visibleCount})
                  </button>
                  <button
                    onClick={async () => {
                      const hiddenIds = chainLocations.filter(l => l.hidden).map(l => l._id);
                      if (hiddenIds.length === 0) return;
                      try {
                        await Promise.all(hiddenIds.map(id =>
                          fetch("/api/admin/stores", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ storeId: id, hidden: false }),
                          })
                        ));
                        await onRefresh();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Failed to show");
                      }
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600/20 hover:bg-green-600/30 text-green-400 rounded-lg text-sm transition-colors"
                  >
                    <Eye className="size-4" />
                    Show All Hidden ({hiddenCount})
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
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
    <div className={`bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-lg sm:rounded-2xl overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-3 sm:px-5 py-3 sm:py-4 border-b border-white/5 flex-wrap gap-2">
        <div className="flex items-center gap-2 sm:gap-3">
          {icon && <span className="text-zinc-400 text-sm sm:text-base">{icon}</span>}
          <h3 className="font-medium text-xs sm:text-sm">{title}</h3>
        </div>
        {action && <div className="flex-shrink-0">{action}</div>}
      </div>
      <div className="p-3 sm:p-5">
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
    <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-lg sm:rounded-2xl p-3 sm:p-5 relative overflow-hidden group hover:bg-white/[0.05] transition-all">
      {/* Glow effect */}
      <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${colorClasses[color]} opacity-0 group-hover:opacity-20 blur-2xl transition-opacity`} />
      
      <div className="relative">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className={`p-2 rounded-lg sm:rounded-xl bg-white/5 ${iconColorClasses[color]}`}>
            {icon}
          </div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs ${trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-zinc-500'}`}>
              {trend === 'up' && <ArrowUpRight className="size-3" />}
              {trend === 'down' && <ArrowDownRight className="size-3" />}
              <span className="hidden sm:inline">{change} {changeLabel}</span>
              <span className="sm:hidden">{change}</span>
            </div>
          )}
        </div>
        <div className="text-2xl sm:text-3xl font-bold tracking-tight">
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

// Simple stat card for the new tabs
function SimpleStatCard({ 
  icon, 
  label, 
  value 
}: { 
  icon: React.ReactNode;
  label: string;
  value: number | string;
}) {
  return (
    <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-lg sm:rounded-2xl p-3 sm:p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 rounded-lg bg-white/5 text-orange-400">
          {icon}
        </div>
      </div>
      <div className="text-xs text-zinc-500 mb-1">{label}</div>
      <div className="text-xl sm:text-2xl font-bold">{typeof value === 'number' ? value.toLocaleString() : value}</div>
    </div>
  );
}

// ============ PRICE SCANS TAB ============
interface PriceScansTabProps {
  priceScans: PriceScan[];
  formatPrice: (cents?: number) => string;
  formatTimeAgo: (timestamp: number) => string;
}

function PriceScansTab({ priceScans, formatPrice, formatTimeAgo }: PriceScansTabProps) {
  const [filter, setFilter] = React.useState<"all" | "recent" | "high" | "low">("recent");

  const filteredScans = priceScans.filter(scan => {
    if (filter === "recent") return true;
    if (filter === "high") return (scan.priceCents || 0) > 10000;
    if (filter === "low") return (scan.priceCents || 0) < 100;
    return true;
  }).sort((a, b) => b.observedAt - a.observedAt);

  const avgPrice = priceScans.length > 0
    ? (priceScans.reduce((a, b) => a + (b.priceCents || 0), 0) / priceScans.length / 100).toFixed(2)
    : "0";

  const highPrice = priceScans.length > 0
    ? (Math.max(...priceScans.map(s => s.priceCents || 0)) / 100).toFixed(2)
    : "0";

  const lowPrice = priceScans.length > 0
    ? (Math.min(...priceScans.map(s => s.priceCents || 0)) / 100).toFixed(2)
    : "0";

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">Price Scans</h2>
        <p className="text-zinc-400">All price observations and scans</p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex gap-2">
        {(["all", "recent", "high", "low"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
              filter === f
                ? "bg-orange-500 text-white"
                : "bg-white/5 text-zinc-400 hover:bg-white/10"
            }`}
          >
            {f === "all" ? "All" : f === "recent" ? "Recent" : f === "high" ? "High Price" : "Low Price"}
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <SimpleStatCard icon={<Scan />} label="Total Scans" value={priceScans.length} />
        <SimpleStatCard icon={<DollarSign />} label="Avg Price" value={`$${avgPrice}`} />
        <SimpleStatCard icon={<TrendingUp />} label="High Price" value={`$${highPrice}`} />
        <SimpleStatCard icon={<TrendingUp />} label="Low Price" value={`$${lowPrice}`} />
      </div>

      {/* Table */}
      <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="text-left py-4 px-6 font-semibold text-zinc-300">Product</th>
                <th className="text-left py-4 px-6 font-semibold text-zinc-300">Store</th>
                <th className="text-right py-4 px-6 font-semibold text-zinc-300">Price</th>
                <th className="text-center py-4 px-6 font-semibold text-zinc-300">Confidence</th>
                <th className="text-right py-4 px-6 font-semibold text-zinc-300">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredScans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-zinc-500">No price scans found</td>
                </tr>
              ) : (
                filteredScans.map((scan) => (
                  <tr key={scan._id} className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-medium">{scan.product?.name || scan.product?.upc || "Unknown"}</div>
                      <div className="text-xs text-zinc-500">{scan.product?.brand}</div>
                    </td>
                    <td className="py-4 px-6 text-sm text-zinc-400">
                      {scan.store?.chainName || scan.store?.name || "—"}
                    </td>
                    <td className="py-4 px-6 text-right font-mono font-medium text-green-400">
                      {formatPrice(scan.priceCents)}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                        scan.matchConfidence === "high" ? "bg-green-500/20 text-green-400"
                          : scan.matchConfidence === "medium" ? "bg-yellow-500/20 text-yellow-400"
                          : "bg-red-500/20 text-red-400"
                      }`}>
                        {scan.matchConfidence || "unknown"}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right text-xs text-zinc-500">
                      {formatTimeAgo(scan.observedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============ TRAINING SCANS TAB ============
interface TrainingScansTabProps {
  trainingScans: TrainingScan[];
  onViewImage: (image: string, product?: string, confidence?: number) => void;
}

function TrainingScansTab({ trainingScans, onViewImage }: TrainingScansTabProps) {
  const [filter, setFilter] = React.useState<"all" | "corrections" | "accurate" | "pending">("all");

  const filteredScans = trainingScans.filter(scan => {
    if (filter === "corrections") return scan.userCorrected;
    if (filter === "accurate") return !scan.userCorrected;
    if (filter === "pending") return !scan.usedForTraining;
    return true;
  }).sort((a, b) => b.timestamp - a.timestamp);

  const withImages = trainingScans.filter(s => s.imageBase64).length;

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">Training Scans</h2>
        <p className="text-zinc-400">ML training data with images and confidence scores</p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex gap-2">
        {(["all", "corrections", "accurate", "pending"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
              filter === f
                ? "bg-orange-500 text-white"
                : "bg-white/5 text-zinc-400 hover:bg-white/10"
            }`}
          >
            {f === "all" ? "All" : f === "corrections" ? "User Corrections" : f === "accurate" ? "Accurate" : "Pending"}
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
        <SimpleStatCard icon={<Brain />} label="Total Scans" value={trainingScans.length} />
        <SimpleStatCard icon={<ImageIcon />} label="With Images" value={withImages} />
        <SimpleStatCard icon={<CheckCircle />} label="User Corrections" value={trainingScans.filter(s => s.userCorrected).length} />
        <SimpleStatCard icon={<Clock />} label="Pending" value={trainingScans.filter(s => !s.usedForTraining).length} />
      </div>

      {/* Gallery */}
      {filteredScans.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <Brain className="size-12 mx-auto mb-4 opacity-50" />
          <p>No training scans found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredScans.map((scan) => (
            <div key={scan._id} className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl overflow-hidden hover:border-orange-500/30 transition-colors group cursor-pointer">
              {scan.imageBase64 ? (
                <div 
                  onClick={() => onViewImage(scan.imageBase64!, scan.productName, scan.detectedConfidence)}
                  className="aspect-square bg-black/50 overflow-hidden flex items-center justify-center relative"
                >
                  <img 
                    src={scan.imageBase64} 
                    alt={scan.productName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors" />
                </div>
              ) : (
                <div className="aspect-square bg-white/5 flex items-center justify-center">
                  <ImageIcon className="size-8 text-zinc-600" />
                </div>
              )}
              <div className="p-4">
                <div className="font-medium text-sm truncate">{scan.productName || "Unknown"}</div>
                <div className="text-xs text-zinc-500 mt-1">
                  Confidence: {scan.detectedConfidence ? `${(scan.detectedConfidence * 100).toFixed(0)}%` : "N/A"}
                </div>
                {scan.userCorrected && (
                  <div className="text-xs text-orange-400 mt-2">✓ User Corrected</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ IMAGES TAB ============
interface ImagesTabProps {
  imageStats?: ImageStats | null;
  trainingScans: TrainingScan[];
  onViewImage: (image: string, product?: string, confidence?: number) => void;
}

function ImagesTab({ imageStats, trainingScans, onViewImage }: ImagesTabProps) {
  const [products, setProducts] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeSection, setActiveSection] = React.useState<"product" | "training">("product");

  React.useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const response = await fetch("/api/admin/products?limit=500");
        if (response.ok) {
          const data = await response.json();
          // Filter to only products with images
          setProducts((data.products || []).filter((p: any) => p.imageUrl || p.imageUrlSmall));
        }
      } catch (err) {
        console.error("Failed to fetch products", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  const trainingWithImages = trainingScans.filter(s => s.imageBase64);

  if (!imageStats) {
    return (
      <div className="text-center py-12">
        <ImageIcon className="size-12 mx-auto mb-4 opacity-50" />
        <p className="text-zinc-500">No image data available</p>
      </div>
    );
  }

  const totalImages = imageStats.productImages.total + imageStats.trainingImages.total;
  const totalSizeMB = imageStats.trainingImages.estimatedSizeMB || 0;

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">Images</h2>
        <p className="text-zinc-400">Image storage and statistics</p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <SimpleStatCard icon={<ImageIcon />} label="Total Images" value={totalImages} />
        <SimpleStatCard icon={<HardDrive />} label="Storage (Training)" value={`${totalSizeMB.toFixed(1)} MB`} />
        <SimpleStatCard icon={<Package />} label="Product Images" value={imageStats.productImages.total} />
      </div>

      {/* Stats Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Package className="size-5 text-orange-500" />
            Product Images
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-white/5">
              <span className="text-sm text-zinc-400">From OpenFoodFacts</span>
              <span className="font-mono font-medium">{imageStats.productImages.fromOFF.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-white/5">
              <span className="text-sm text-zinc-400">User Submitted</span>
              <span className="font-mono font-medium">{imageStats.productImages.userSubmitted.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-white/5">
              <span className="text-sm text-zinc-400">Ingredients</span>
              <span className="font-mono font-medium">{imageStats.productImages.ingredients.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-sm text-zinc-400">Nutrition</span>
              <span className="font-mono font-medium">{imageStats.productImages.nutrition.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Brain className="size-5 text-orange-500" />
            Training Images
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-white/5">
              <span className="text-sm text-zinc-400">Total Scans</span>
              <span className="font-mono font-medium">{imageStats.trainingImages.total.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-sm text-zinc-400">Storage Size</span>
              <span className="font-mono font-medium">{imageStats.trainingImages.estimatedSizeMB.toFixed(1)} MB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Image Gallery Section */}
      <div className="mb-4 flex gap-2">
        <button
          onClick={() => setActiveSection("product")}
          className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
            activeSection === "product"
              ? "bg-orange-500 text-white"
              : "bg-white/5 text-zinc-400 hover:bg-white/10"
          }`}
        >
          Product Images ({products.length})
        </button>
        <button
          onClick={() => setActiveSection("training")}
          className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
            activeSection === "training"
              ? "bg-orange-500 text-white"
              : "bg-white/5 text-zinc-400 hover:bg-white/10"
          }`}
        >
          Training Images ({trainingWithImages.length})
        </button>
      </div>

      {/* Image Grid */}
      {activeSection === "product" ? (
        loading ? (
          <div className="text-center py-12 text-zinc-500">
            <RefreshCw className="size-12 mx-auto mb-4 opacity-50 animate-spin" />
            <p>Loading product images...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
            <ImageIcon className="size-12 mx-auto mb-4 opacity-50" />
            <p>No product images found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {products.slice(0, 48).map((product) => (
              <div 
                key={product._id}
                onClick={() => onViewImage(product.imageUrl || product.imageUrlSmall, product.name)}
                className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-xl overflow-hidden hover:border-orange-500/30 transition-colors cursor-pointer group"
              >
                <div className="aspect-square bg-black/50 overflow-hidden">
                  <img 
                    src={product.imageUrl || product.imageUrlSmall} 
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="p-2">
                  <div className="text-xs truncate">{product.name}</div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        trainingWithImages.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
            <Brain className="size-12 mx-auto mb-4 opacity-50" />
            <p>No training images found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {trainingWithImages.map((scan) => (
              <div 
                key={scan._id}
                onClick={() => onViewImage(scan.imageBase64!, scan.productName, scan.detectedConfidence)}
                className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-xl overflow-hidden hover:border-orange-500/30 transition-colors cursor-pointer group"
              >
                <div className="aspect-square bg-black/50 overflow-hidden">
                  <img 
                    src={scan.imageBase64} 
                    alt={scan.productName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="p-2">
                  <div className="text-xs truncate">{scan.productName || "Unknown"}</div>
                  <div className="text-[10px] text-zinc-500">
                    {scan.detectedConfidence ? `${(scan.detectedConfidence * 100).toFixed(0)}%` : "N/A"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

// ============ PRODUCTS TAB ============
interface ProductsTabProps {
  stats?: FullStats | null;
  onViewImage: (image: string, product?: string, confidence?: number) => void;
}

interface Product {
  _id: string;
  upc: string;
  name?: string;
  brand?: string;
  imageUrl?: string;
  imageUrlSmall?: string;
  imageUrlOriginal?: string;
  source?: string;
  productType?: string;
  categories?: string[];
  nutriscoreGrade?: string;
  createdAt?: number;
  updatedAt?: number;
}

// Common OFF food categories for filtering
const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "en:beverages", label: "Beverages" },
  { value: "en:dairies", label: "Dairy" },
  { value: "en:meats", label: "Meats" },
  { value: "en:snacks", label: "Snacks" },
  { value: "en:cereals-and-potatoes", label: "Cereals & Potatoes" },
  { value: "en:fruits-and-vegetables", label: "Fruits & Vegetables" },
  { value: "en:meals", label: "Meals" },
  { value: "en:breads", label: "Breads" },
  { value: "en:desserts", label: "Desserts" },
  { value: "en:frozen-foods", label: "Frozen Foods" },
  { value: "en:canned-foods", label: "Canned Foods" },
  { value: "en:sauces", label: "Sauces" },
  { value: "en:condiments", label: "Condiments" },
];

const SORT_OPTIONS = [
  { value: "updated-desc", label: "Recently Updated" },
  { value: "updated-asc", label: "Oldest Updated" },
  { value: "name-asc", label: "Name A-Z" },
  { value: "name-desc", label: "Name Z-A" },
  { value: "brand-asc", label: "Brand A-Z" },
];

// Simple fuzzy search implementation
function fuzzyMatch(text: string, query: string): boolean {
  if (!text || !query) return true;
  const textLower = text.toLowerCase();
  const queryLower = query.toLowerCase();
  
  // Exact substring match
  if (textLower.includes(queryLower)) return true;
  
  // Word-based partial match
  const queryWords = queryLower.split(/\s+/);
  return queryWords.every(word => textLower.includes(word));
}

// View mode types for Windows Explorer-style view selector
type ViewMode = 
  | "extra-large" 
  | "large" 
  | "medium" 
  | "small" 
  | "list" 
  | "details" 
  | "tiles" 
  | "content";

function ProductsTab({ stats, onViewImage }: ProductsTabProps) {
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<"all" | "with-image" | "openfoodfacts" | "manual">("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState("updated-desc");
  const [viewMode, setViewMode] = React.useState<ViewMode>("large");
  
  // View menu state
  const [viewMenuOpen, setViewMenuOpen] = React.useState(false);
  const [showDetailsPane, setShowDetailsPane] = React.useState(false);
  const [showPreviewPane, setShowPreviewPane] = React.useState(false);
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(null);
  
  // Selection state
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [lastSelectedId, setLastSelectedId] = React.useState<string | null>(null);
  const [selectMode, setSelectMode] = React.useState(false);
  
  // Edit state
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editImageUrl, setEditImageUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  
  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const fetchProducts = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/products?limit=1000");
      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      }
    } catch (err) {
      console.error("Failed to fetch products", err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Filter and sort products
  const filteredProducts = React.useMemo(() => {
    let result = [...products];
    
    // Source filter
    if (sourceFilter === "with-image") {
      result = result.filter(p => p.imageUrl || p.imageUrlSmall);
    } else if (sourceFilter === "openfoodfacts") {
      result = result.filter(p => p.source === "openfoodfacts");
    } else if (sourceFilter === "manual") {
      result = result.filter(p => p.source !== "openfoodfacts");
    }
    
    // Category filter
    if (categoryFilter !== "all") {
      result = result.filter(p => p.categories?.includes(categoryFilter));
    }
    
    // Fuzzy search
    if (search) {
      result = result.filter(p => 
        fuzzyMatch(p.name || "", search) ||
        fuzzyMatch(p.brand || "", search) ||
        fuzzyMatch(p.upc, search)
      );
    }
    
    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case "updated-desc":
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        case "updated-asc":
          return (a.updatedAt || 0) - (b.updatedAt || 0);
        case "name-asc":
          return (a.name || "").localeCompare(b.name || "");
        case "name-desc":
          return (b.name || "").localeCompare(a.name || "");
        case "brand-asc":
          return (a.brand || "").localeCompare(b.brand || "");
        default:
          return 0;
      }
    });
    
    return result;
  }, [products, sourceFilter, categoryFilter, search, sortBy]);

  // Selection handlers
  const toggleSelect = (id: string, event?: React.MouseEvent) => {
    const isShiftClick = event?.shiftKey;
    
    if (isShiftClick && lastSelectedId) {
      // Range selection
      const lastIndex = filteredProducts.findIndex(p => p._id === lastSelectedId);
      const currentIndex = filteredProducts.findIndex(p => p._id === id);
      
      if (lastIndex !== -1 && currentIndex !== -1) {
        const start = Math.min(lastIndex, currentIndex);
        const end = Math.max(lastIndex, currentIndex);
        const newSelected = new Set(selectedIds);
        
        for (let i = start; i <= end; i++) {
          newSelected.add(filteredProducts[i]._id);
        }
        setSelectedIds(newSelected);
        setLastSelectedId(id);
        return;
      }
    }
    
    // Normal toggle
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
    setLastSelectedId(id);
  };

  const selectAll = () => {
    setSelectedIds(new Set(filteredProducts.map(p => p._id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  // Edit handlers
  const startEdit = (product: Product) => {
    setEditingProduct(product);
    setEditName(product.name || "");
    setEditImageUrl(product.imageUrl || product.imageUrlSmall || "");
  };

  const saveEdit = async () => {
    if (!editingProduct) return;
    setSaving(true);
    try {
      // Update name if changed
      if (editName !== editingProduct.name) {
        await fetch("/api/admin/products/mutate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "updateName",
            productId: editingProduct._id,
            name: editName,
          }),
        });
      }
      // Update image if changed
      const originalImage = editingProduct.imageUrl || editingProduct.imageUrlSmall || "";
      if (editImageUrl !== originalImage) {
        await fetch("/api/admin/products/mutate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "updateImage",
            productId: editingProduct._id,
            imageUrl: editImageUrl,
          }),
        });
      }
      setEditingProduct(null);
      fetchProducts();
    } catch (err) {
      console.error("Failed to save product", err);
    } finally {
      setSaving(false);
    }
  };

  // Delete handler
  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    setDeleting(true);
    try {
      console.log('Attempting to delete products:', Array.from(selectedIds));
      const response = await fetch("/api/admin/products/mutate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          productIds: Array.from(selectedIds),
        }),
      });
      
      const result = await response.json();
      console.log('Delete response:', result);
      
      if (!response.ok) {
        throw new Error(result.error || "Failed to delete products");
      }
      
      console.log(`Successfully deleted ${result.deleted || selectedIds.size} products`);
      clearSelection();
      setDeleteConfirm(false);
      
      // Refetch products to update the list
      await fetchProducts();
    } catch (err) {
      console.error("Failed to delete products", err);
      alert(`Error deleting products: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">Products</h2>
        <p className="text-zinc-400">Product database browser</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats && (
          <>
            <SimpleStatCard icon={<Package />} label="Total Products" value={stats.products.total} />
            <SimpleStatCard icon={<ImageIcon />} label="With Images" value={stats.products.withImages} />
            <SimpleStatCard icon={<Database />} label="OpenFoodFacts" value={stats.products.fromOFF} />
            <SimpleStatCard icon={<Upload />} label="Manual" value={stats.products.manual} />
          </>
        )}
      </div>

      {/* Search and Filters */}
      <div className="mb-6 space-y-4">
        <input
          type="text"
          placeholder="Search by name, brand, or UPC... (fuzzy search)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/50"
        />
        
        <div className="flex flex-wrap gap-4 items-center">
          {/* Source Filter */}
          <div className="flex gap-2">
            {(["all", "with-image", "openfoodfacts", "manual"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setSourceFilter(f)}
                className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-all ${
                  sourceFilter === f
                    ? "bg-orange-500 text-white"
                    : "bg-white/5 text-zinc-400 hover:bg-white/10"
                }`}
              >
                {f === "all" ? "All" : f === "with-image" ? "With Image" : f === "openfoodfacts" ? "OFF" : "Manual"}
              </button>
            ))}
          </div>
          
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-orange-500/50"
          >
            {CATEGORY_OPTIONS.map(cat => (
              <option key={cat.value} value={cat.value} className="bg-zinc-900">
                {cat.label}
              </option>
            ))}
          </select>
          
          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-orange-500/50"
          >
            {SORT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value} className="bg-zinc-900">
                {opt.label}
              </option>
            ))}
          </select>
          
          <span className="text-xs text-zinc-500">
            {filteredProducts.length} of {products.length} products
          </span>
          
          <div className="ml-auto flex items-center gap-2">
            {/* View Mode Dropdown - Windows Explorer Style */}
            <div className="relative">
              <button
                onClick={() => setViewMenuOpen(!viewMenuOpen)}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white hover:bg-white/10 transition-colors"
              >
                <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                View
                <ChevronDown className="size-3" />
              </button>
              
              {viewMenuOpen && (
                <>
                  {/* Backdrop to close menu */}
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setViewMenuOpen(false)}
                  />
                  
                  {/* Dropdown Menu */}
                  <div className="absolute right-0 top-full mt-1 w-48 bg-zinc-900 border border-white/10 rounded-lg shadow-xl z-50 py-1">
                    {/* Icon Size Options */}
                    <button
                      onClick={() => { setViewMode("extra-large"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "extra-large" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "extra-large" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Extra large icons</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("large"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "large" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "large" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Large icons</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("medium"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "medium" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "medium" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Medium icons</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("small"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "small" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "small" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Small icons</span>
                    </button>
                    
                    {/* Separator */}
                    <div className="border-t border-white/10 my-1" />
                    
                    {/* View Type Options */}
                    <button
                      onClick={() => { setViewMode("list"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "list" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "list" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">List</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("details"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "details" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "details" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Details</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("tiles"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "tiles" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "tiles" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Tiles</span>
                    </button>
                    <button
                      onClick={() => { setViewMode("content"); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${viewMode === "content" ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {viewMode === "content" && <div className="w-1.5 h-1.5 bg-orange-500 rounded-full" />}
                      </div>
                      <span className="flex-1 text-left">Content</span>
                    </button>
                    
                    {/* Separator */}
                    <div className="border-t border-white/10 my-1" />
                    
                    {/* Pane Options */}
                    <button
                      onClick={() => { setShowDetailsPane(!showDetailsPane); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${showDetailsPane ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {showDetailsPane && <Check className="size-4 text-orange-500" />}
                      </div>
                      <span className="flex-1 text-left">Details pane</span>
                    </button>
                    <button
                      onClick={() => { setShowPreviewPane(!showPreviewPane); setViewMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-white/10 transition-colors ${showPreviewPane ? "text-orange-400" : "text-white"}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        {showPreviewPane && <Check className="size-4 text-orange-500" />}
                      </div>
                      <span className="flex-1 text-left">Preview pane</span>
                    </button>
                  </div>
                </>
              )}
            </div>
            
            {/* Select Mode Toggle */}
            <button
              onClick={() => {
                setSelectMode(!selectMode);
                if (selectMode) clearSelection();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                selectMode ? "bg-orange-500 text-white" : "bg-white/5 text-zinc-400 hover:bg-white/10"
              }`}
            >
              {selectMode ? `${selectedIds.size} Selected` : "Select"}
            </button>
          </div>
        </div>
        
        {/* Selection Actions */}
        {selectMode && selectedIds.size > 0 && (
          <div className="flex gap-2 p-3 bg-white/5 rounded-lg border border-white/10">
            <button
              onClick={selectAll}
              className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              Select All ({filteredProducts.length})
            </button>
            <button
              onClick={clearSelection}
              className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              Clear
            </button>
            <div className="flex-1" />
            <button
              onClick={() => setDeleteConfirm(true)}
              className="px-3 py-1.5 text-xs bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors flex items-center gap-1"
            >
              <Trash2 className="size-3" />
              Delete ({selectedIds.size})
            </button>
          </div>
        )}
      </div>

      {/* Products Display with Panes */}
      <div className="flex gap-4">
        {/* Main Content Area */}
        <div className={`flex-1 min-w-0 ${showPreviewPane || showDetailsPane ? 'max-w-[calc(100%-320px)]' : ''}`}>
      {loading ? (
        <div className="text-center py-12 text-zinc-500">
          <RefreshCw className="size-12 mx-auto mb-4 opacity-50 animate-spin" />
          <p>Loading products...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <Package className="size-12 mx-auto mb-4 opacity-50" />
          <p>No products found</p>
        </div>
      ) : viewMode === "extra-large" ? (
        /* Extra Large Icons - 3 columns, large images */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <div 
              key={product._id} 
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`bg-white/[0.03] backdrop-blur-xl border rounded-2xl overflow-hidden transition-all group relative cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500 ring-2 ring-orange-500/30" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <div className="absolute top-3 left-3 z-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product._id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const evt = e as any;
                      evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                      toggleSelect(product._id, evt);
                    }}
                    className="w-6 h-6 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                  />
                </div>
              )}
              
              {product.imageUrl || product.imageUrlSmall ? (
                <div className="aspect-square bg-black/50 overflow-hidden flex items-center justify-center relative">
                  <img 
                    src={product.imageUrl || product.imageUrlSmall} 
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              ) : (
                <div className="aspect-square bg-white/5 flex items-center justify-center">
                  <Package className="size-16 text-zinc-600" />
                </div>
              )}
              
              <div className="p-4">
                <div className="font-medium text-base truncate">{product.name || "Unnamed"}</div>
                <div className="text-sm text-zinc-500 truncate">{product.brand}</div>
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === "large" ? (
        /* Large Icons - 4 columns */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredProducts.map((product) => (
            <div 
              key={product._id} 
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`bg-white/[0.03] backdrop-blur-xl border rounded-2xl overflow-hidden transition-all group relative cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500 ring-2 ring-orange-500/30" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <div className="absolute top-2 left-2 z-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product._id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const evt = e as any;
                      evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                      toggleSelect(product._id, evt);
                    }}
                    className="w-5 h-5 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                  />
                </div>
              )}
              
              {product.imageUrl || product.imageUrlSmall ? (
                <div className="aspect-square bg-black/50 overflow-hidden flex items-center justify-center relative">
                  <img 
                    src={product.imageUrl || product.imageUrlSmall} 
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              ) : (
                <div className="aspect-square bg-white/5 flex items-center justify-center">
                  <Package className="size-12 text-zinc-600" />
                </div>
              )}
              
              <div className="p-3">
                <div className="font-medium text-sm truncate">{product.name || "Unnamed"}</div>
                <div className="text-xs text-zinc-500 truncate">{product.brand}</div>
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === "medium" ? (
        /* Medium Icons - 6 columns */
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {filteredProducts.map((product) => (
            <div 
              key={product._id} 
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`bg-white/[0.03] border rounded-xl overflow-hidden transition-all group relative cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <div className="absolute top-1 left-1 z-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product._id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const evt = e as any;
                      evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                      toggleSelect(product._id, evt);
                    }}
                    className="w-4 h-4 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                  />
                </div>
              )}
              
              <div className="aspect-square bg-black/30 overflow-hidden">
                {product.imageUrl || product.imageUrlSmall ? (
                  <img 
                    src={product.imageUrlSmall || product.imageUrl} 
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="size-8 text-zinc-600" />
                  </div>
                )}
              </div>
              
              <div className="p-2">
                <div className="text-xs font-medium truncate">{product.name || "Unnamed"}</div>
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === "small" ? (
        /* Small Icons - 8 columns, minimal info */
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
          {filteredProducts.map((product) => (
            <div 
              key={product._id} 
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`bg-white/[0.02] border rounded-lg overflow-hidden transition-all cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500 bg-orange-500/10" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <div className="absolute top-0.5 left-0.5 z-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product._id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const evt = e as any;
                      evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                      toggleSelect(product._id, evt);
                    }}
                    className="w-3 h-3 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                  />
                </div>
              )}
              
              <div className="aspect-square bg-black/30 overflow-hidden relative">
                {product.imageUrl || product.imageUrlSmall ? (
                  <img 
                    src={product.imageUrlSmall || product.imageUrl} 
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="size-4 text-zinc-600" />
                  </div>
                )}
              </div>
              
              <div className="p-1">
                <div className="text-[10px] truncate text-center">{product.name || "—"}</div>
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === "list" ? (
        /* List View - Simple list with small icons */
        <div className="space-y-0.5">
          {filteredProducts.map((product) => (
            <div 
              key={product._id}
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`flex items-center gap-2 px-2 py-1 rounded transition-colors cursor-pointer ${
                selectedProduct?._id === product._id ? "bg-orange-500/20" : ""
              } ${
                selectedIds.has(product._id) ? "bg-orange-500/10" : "hover:bg-white/5"
              }`}
            >
              {selectMode && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(product._id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const evt = e as any;
                    evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                    toggleSelect(product._id, evt);
                  }}
                  className="w-4 h-4 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                />
              )}
              {product.imageUrl || product.imageUrlSmall ? (
                <img src={product.imageUrlSmall || product.imageUrl} alt="" className="w-5 h-5 object-cover rounded" />
              ) : (
                <Package className="size-5 text-zinc-600" />
              )}
              <span className="text-sm truncate flex-1">{product.name || "Unnamed"}</span>
            </div>
          ))}
        </div>
      ) : viewMode === "details" ? (
        /* Details View - Full table with all columns */
        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                {selectMode && <th className="py-2 px-3 w-8"></th>}
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">Name</th>
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">Brand</th>
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">UPC</th>
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">Source</th>
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">Categories</th>
                <th className="text-left py-2 px-3 font-medium text-zinc-400 text-xs">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredProducts.map((product) => (
                <tr 
                  key={product._id} 
                  onClick={() => setSelectedProduct(product)}
                  onDoubleClick={() => startEdit(product)}
                  className={`transition-colors cursor-pointer ${
                    selectedProduct?._id === product._id ? "bg-orange-500/20" : "hover:bg-white/5"
                  } ${selectedIds.has(product._id) ? "bg-orange-500/10" : ""}`}
                >
                  {selectMode && (
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(product._id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const evt = e as any;
                          evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                          toggleSelect(product._id, evt);
                        }}
                        className="w-4 h-4 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer"
                      />
                    </td>
                  )}
                  <td className="py-2 px-3 font-medium">{product.name || "Unnamed"}</td>
                  <td className="py-2 px-3 text-zinc-400">{product.brand || "—"}</td>
                  <td className="py-2 px-3 font-mono text-xs text-zinc-500">{product.upc}</td>
                  <td className="py-2 px-3">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                      product.source === "openfoodfacts" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                    }`}>
                      {product.source === "openfoodfacts" ? "OFF" : "Manual"}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-xs text-zinc-500 max-w-[150px] truncate">
                    {product.categories?.slice(0, 2).join(", ") || "—"}
                  </td>
                  <td className="py-2 px-3 text-xs text-zinc-500">
                    {product.updatedAt ? new Date(product.updatedAt).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : viewMode === "tiles" ? (
        /* Tiles View - Horizontal cards with image and info side by side */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filteredProducts.map((product) => (
            <div 
              key={product._id}
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`flex gap-3 p-3 bg-white/[0.03] border rounded-xl transition-all cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500 bg-orange-500/10" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(product._id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const evt = e as any;
                    evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                    toggleSelect(product._id, evt);
                  }}
                  className="w-4 h-4 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer flex-shrink-0"
                />
              )}
              {product.imageUrl || product.imageUrlSmall ? (
                <img src={product.imageUrlSmall || product.imageUrl} alt="" className="w-16 h-16 object-cover rounded-lg flex-shrink-0" />
              ) : (
                <div className="w-16 h-16 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Package className="size-6 text-zinc-600" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{product.name || "Unnamed"}</div>
                <div className="text-sm text-zinc-500">{product.brand || "No brand"}</div>
                <div className="flex gap-2 mt-1">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                    product.source === "openfoodfacts" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                  }`}>
                    {product.source === "openfoodfacts" ? "OFF" : "Manual"}
                  </span>
                  {product.nutriscoreGrade && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400">
                      Nutri: {product.nutriscoreGrade.toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Content View - Full width cards with all details */
        <div className="space-y-2">
          {filteredProducts.map((product) => (
            <div 
              key={product._id}
              onClick={() => setSelectedProduct(product)}
              onDoubleClick={() => startEdit(product)}
              className={`flex gap-4 p-4 bg-white/[0.03] border rounded-xl transition-all cursor-pointer ${
                selectedProduct?._id === product._id ? "ring-2 ring-orange-500" : ""
              } ${
                selectedIds.has(product._id) ? "border-orange-500 bg-orange-500/10" : "border-white/[0.06] hover:border-orange-500/30"
              }`}
            >
              {selectMode && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(product._id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const evt = e as any;
                    evt.shiftKey = (e.nativeEvent as MouseEvent).shiftKey;
                    toggleSelect(product._id, evt);
                  }}
                  className="w-4 h-4 rounded bg-white/10 border-white/30 text-orange-500 focus:ring-orange-500 cursor-pointer flex-shrink-0 mt-1"
                />
              )}
              {product.imageUrl || product.imageUrlSmall ? (
                <img src={product.imageUrl || product.imageUrlSmall} alt="" className="w-24 h-24 object-cover rounded-lg flex-shrink-0" />
              ) : (
                <div className="w-24 h-24 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Package className="size-8 text-zinc-600" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-lg">{product.name || "Unnamed"}</div>
                    <div className="text-sm text-zinc-400">{product.brand || "No brand"}</div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); startEdit(product); }}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <Pencil className="size-4 text-zinc-400" />
                  </button>
                </div>
                <div className="mt-2 text-xs text-zinc-500 font-mono">UPC: {product.upc}</div>
                <div className="flex flex-wrap gap-2 mt-2">
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    product.source === "openfoodfacts" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                  }`}>
                    {product.source === "openfoodfacts" ? "OpenFoodFacts" : "Manual Entry"}
                  </span>
                  {product.productType && (
                    <span className="px-2 py-0.5 rounded text-xs bg-purple-500/20 text-purple-400">
                      {product.productType}
                    </span>
                  )}
                  {product.nutriscoreGrade && (
                    <span className="px-2 py-0.5 rounded text-xs bg-emerald-500/20 text-emerald-400">
                      Nutriscore: {product.nutriscoreGrade.toUpperCase()}
                    </span>
                  )}
                </div>
                {product.categories && product.categories.length > 0 && (
                  <div className="mt-2 text-xs text-zinc-500">
                    Categories: {product.categories.slice(0, 3).map(c => c.replace("en:", "")).join(", ")}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
        </div>

        {/* Details Pane */}
        {showDetailsPane && selectedProduct && (
          <div className="w-80 flex-shrink-0 bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 h-fit sticky top-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Details</h3>
              <button onClick={() => setShowDetailsPane(false)} className="p-1 hover:bg-white/10 rounded">
                <X className="size-4" />
              </button>
            </div>
            
            <div className="space-y-3 text-sm">
              <div>
                <div className="text-zinc-500 text-xs mb-1">Name</div>
                <div className="font-medium">{selectedProduct.name || "Unnamed"}</div>
              </div>
              <div>
                <div className="text-zinc-500 text-xs mb-1">Brand</div>
                <div>{selectedProduct.brand || "—"}</div>
              </div>
              <div>
                <div className="text-zinc-500 text-xs mb-1">UPC</div>
                <div className="font-mono text-xs">{selectedProduct.upc}</div>
              </div>
              <div>
                <div className="text-zinc-500 text-xs mb-1">Source</div>
                <span className={`px-2 py-0.5 rounded text-xs ${
                  selectedProduct.source === "openfoodfacts" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                }`}>
                  {selectedProduct.source === "openfoodfacts" ? "OpenFoodFacts" : "Manual"}
                </span>
              </div>
              {selectedProduct.productType && (
                <div>
                  <div className="text-zinc-500 text-xs mb-1">Product Type</div>
                  <div>{selectedProduct.productType}</div>
                </div>
              )}
              {selectedProduct.categories && selectedProduct.categories.length > 0 && (
                <div>
                  <div className="text-zinc-500 text-xs mb-1">Categories</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedProduct.categories.slice(0, 5).map((cat, i) => (
                      <span key={i} className="px-1.5 py-0.5 bg-white/5 rounded text-[10px]">
                        {cat.replace("en:", "")}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {selectedProduct.nutriscoreGrade && (
                <div>
                  <div className="text-zinc-500 text-xs mb-1">Nutriscore</div>
                  <span className={`inline-block w-6 h-6 rounded text-center font-bold leading-6 ${
                    selectedProduct.nutriscoreGrade === "a" ? "bg-green-500 text-white" :
                    selectedProduct.nutriscoreGrade === "b" ? "bg-lime-500 text-white" :
                    selectedProduct.nutriscoreGrade === "c" ? "bg-yellow-500 text-black" :
                    selectedProduct.nutriscoreGrade === "d" ? "bg-orange-500 text-white" :
                    "bg-red-500 text-white"
                  }`}>
                    {selectedProduct.nutriscoreGrade.toUpperCase()}
                  </span>
                </div>
              )}
              {selectedProduct.updatedAt && (
                <div>
                  <div className="text-zinc-500 text-xs mb-1">Last Updated</div>
                  <div className="text-xs">{new Date(selectedProduct.updatedAt).toLocaleString()}</div>
                </div>
              )}
              
              <div className="pt-3 border-t border-white/10">
                <button
                  onClick={() => startEdit(selectedProduct)}
                  className="w-full py-2 px-3 bg-orange-500 hover:bg-orange-400 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Pencil className="size-4" />
                  Edit Product
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Preview Pane */}
        {showPreviewPane && selectedProduct && (
          <div className="w-80 flex-shrink-0 bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden h-fit sticky top-4">
            <div className="flex items-center justify-between p-3 border-b border-white/10">
              <h3 className="font-semibold text-sm">Preview</h3>
              <button onClick={() => setShowPreviewPane(false)} className="p-1 hover:bg-white/10 rounded">
                <X className="size-4" />
              </button>
            </div>
            
            {selectedProduct.imageUrl || selectedProduct.imageUrlSmall ? (
              <div className="aspect-square bg-black/50">
                <img 
                  src={selectedProduct.imageUrl || selectedProduct.imageUrlSmall} 
                  alt={selectedProduct.name}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="aspect-square bg-white/5 flex items-center justify-center">
                <Package className="size-16 text-zinc-600" />
              </div>
            )}
            
            <div className="p-3">
              <div className="font-medium">{selectedProduct.name || "Unnamed"}</div>
              <div className="text-sm text-zinc-500">{selectedProduct.brand || "No brand"}</div>
              <div className="text-xs text-zinc-600 mt-1 font-mono">{selectedProduct.upc}</div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/10 rounded-2xl max-w-lg w-full">
            <div className="flex items-center justify-between p-6 border-b border-white/5">
              <h3 className="text-lg font-semibold">Edit Product</h3>
              <button onClick={() => setEditingProduct(null)} className="p-2 hover:bg-white/10 rounded-lg">
                <X className="size-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Current Image Preview */}
              <div className="flex items-center gap-4">
                {editImageUrl ? (
                  <img src={editImageUrl} alt="Preview" className="w-20 h-20 object-cover rounded-lg" />
                ) : (
                  <div className="w-20 h-20 bg-white/5 rounded-lg flex items-center justify-center">
                    <Package className="size-8 text-zinc-600" />
                  </div>
                )}
                <div className="flex-1">
                  <div className="text-xs text-zinc-500 mb-1">UPC: {editingProduct.upc}</div>
                  <div className="text-xs text-zinc-500">Source: {editingProduct.source}</div>
                </div>
              </div>
              
              {/* Name Input */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Display Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/50"
                  placeholder="Product name..."
                />
              </div>
              
              {/* Image URL Input */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Display Image URL</label>
                <input
                  type="text"
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/50"
                  placeholder="https://..."
                />
                {editingProduct.imageUrlOriginal && editImageUrl !== editingProduct.imageUrlOriginal && (
                  <button
                    onClick={() => setEditImageUrl(editingProduct.imageUrlOriginal!)}
                    className="mt-2 text-xs text-orange-400 hover:underline"
                  >
                    Reset to original OFF image
                  </button>
                )}
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-white/5">
              <button
                onClick={() => setEditingProduct(null)}
                className="flex-1 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={saving}
                className="flex-1 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <RefreshCw className="size-4 animate-spin" /> : <Save className="size-4" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-zinc-950 border border-white/10 rounded-2xl p-6 max-w-sm">
            <h3 className="text-lg font-semibold text-red-400 mb-2">Delete Products</h3>
            <p className="text-zinc-400 mb-6">
              Are you sure you want to delete {selectedIds.size} product{selectedIds.size !== 1 ? "s" : ""}? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(false)}
                disabled={deleting}
                className="flex-1 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={deleteSelected}
                disabled={deleting}
                className="flex-1 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleting ? <RefreshCw className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
