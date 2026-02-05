/**
 * Mass Update Tab Component
 * 
 * Excel-like interface for bulk editing display names for products and stores.
 * Features:
 * - Tab/Enter navigation (Tab = next column, Enter = next row)
 * - Auto-save on field blur
 * - Search/filter functionality
 * - Pagination for large datasets
 */

"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { 
  Package, 
  Store, 
  Search, 
  Save, 
  CheckCircle, 
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";

type EntityType = "products" | "stores";

interface ProductRow {
  _id: Id<"products">;
  name: string;
  displayName: string;
  brand: string;
  upc: string;
  sizeText: string;
  imageUrl?: string;
}

interface StoreRow {
  _id: Id<"stores">;
  name: string;
  displayName: string;
  chainName: string;
  address: string;
  kind: string;
}

interface PendingChange {
  id: string;
  displayName: string;
}

export function MassUpdateTab() {
  const [entityType, setEntityType] = useState<EntityType>("products");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [pendingChanges, setPendingChanges] = useState<Map<string, string>>(new Map());
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: number } | null>(null);
  
  const pageSize = 50;
  const offset = page * pageSize;

  // Queries
  const productsData = useQuery(
    api.massUpdate.getProductsForMassUpdate,
    entityType === "products" && !searchTerm ? { limit: pageSize, offset } : "skip"
  );

  const storesData = useQuery(
    api.massUpdate.getStoresForMassUpdate,
    entityType === "stores" && !searchTerm ? { limit: pageSize, offset } : "skip"
  );

  const productsSearchData = useQuery(
    api.massUpdate.searchProductsForMassUpdate,
    entityType === "products" && searchTerm ? { searchTerm, limit: pageSize } : "skip"
  );

  const storesSearchData = useQuery(
    api.massUpdate.searchStoresForMassUpdate,
    entityType === "stores" && searchTerm ? { searchTerm, limit: pageSize } : "skip"
  );

  // Mutations
  const updateProductDisplayName = useMutation(api.massUpdate.updateProductDisplayName);
  const updateStoreDisplayName = useMutation(api.massUpdate.updateStoreDisplayName);

  // Get current data based on entity type and search
  const currentData = searchTerm
    ? entityType === "products"
      ? productsSearchData
      : storesSearchData
    : entityType === "products"
    ? productsData
    : storesData;

  const rows = currentData
    ? entityType === "products"
      ? (currentData as typeof productsData)?.products ?? []
      : (currentData as typeof storesData)?.stores ?? []
    : [];

  const total = currentData?.total ?? 0;

  // Refs for input elements
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  // Handle display name change
  const handleDisplayNameChange = (id: string, value: string) => {
    setPendingChanges((prev) => {
      const updated = new Map(prev);
      updated.set(id, value);
      return updated;
    });
  };

  // Save a single change
  const saveChange = async (id: string) => {
    const newDisplayName = pendingChanges.get(id);
    if (newDisplayName === undefined) return;

    setSaveStatus("saving");
    try {
      if (entityType === "products") {
        await updateProductDisplayName({
          productId: id as Id<"products">,
          displayName: newDisplayName,
        });
      } else {
        await updateStoreDisplayName({
          storeId: id as Id<"stores">,
          displayName: newDisplayName,
        });
      }
      
      setPendingChanges((prev) => {
        const updated = new Map(prev);
        updated.delete(id);
        return updated;
      });
      
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (error) {
      console.error("Failed to save:", error);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // Move to next row, same column
      const nextRow = rowIndex + 1;
      if (nextRow < rows.length) {
        const nextCellKey = `${nextRow}-${colIndex}`;
        const nextInput = inputRefs.current.get(nextCellKey);
        nextInput?.focus();
        nextInput?.select();
        setFocusedCell({ row: nextRow, col: colIndex });
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      // Move to next column, same row (or next row if at end)
      const nextCol = colIndex + 1;
      const maxCols = entityType === "products" ? 3 : 2; // name, displayName, brand/chain
      
      if (nextCol < maxCols) {
        const nextCellKey = `${rowIndex}-${nextCol}`;
        const nextInput = inputRefs.current.get(nextCellKey);
        nextInput?.focus();
        nextInput?.select();
        setFocusedCell({ row: rowIndex, col: nextCol });
      } else {
        // Wrap to next row, first editable column (displayName = col 1)
        const nextRow = rowIndex + 1;
        if (nextRow < rows.length) {
          const nextCellKey = `${nextRow}-1`;
          const nextInput = inputRefs.current.get(nextCellKey);
          nextInput?.focus();
          nextInput?.select();
          setFocusedCell({ row: nextRow, col: 1 });
        }
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevRow = rowIndex - 1;
      if (prevRow >= 0) {
        const prevCellKey = `${prevRow}-${colIndex}`;
        const prevInput = inputRefs.current.get(prevCellKey);
        prevInput?.focus();
        prevInput?.select();
        setFocusedCell({ row: prevRow, col: colIndex });
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const nextRow = rowIndex + 1;
      if (nextRow < rows.length) {
        const nextCellKey = `${nextRow}-${colIndex}`;
        const nextInput = inputRefs.current.get(nextCellKey);
        nextInput?.focus();
        nextInput?.select();
        setFocusedCell({ row: nextRow, col: colIndex });
      }
    }
  };

  // Handle entity type change
  const handleEntityTypeChange = (type: EntityType) => {
    setEntityType(type);
    setPage(0);
    setSearchTerm("");
    setPendingChanges(new Map());
    inputRefs.current.clear();
  };

  // Handle page change
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    inputRefs.current.clear();
  };

  const hasUnsavedChanges = pendingChanges.size > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
          Mass Update Display Names
        </h2>
        <p className="text-zinc-400">
          Excel-like editing: <span className="text-orange-400">Tab</span> = next column, 
          <span className="text-orange-400"> Enter</span> = next row, 
          auto-saves on blur
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Entity Type Toggle */}
        <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
          <button
            onClick={() => handleEntityTypeChange("products")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              entityType === "products"
                ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Package className="size-4" />
            Products
          </button>
          <button
            onClick={() => handleEntityTypeChange("stores")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              entityType === "stores"
                ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Store className="size-4" />
            Stores
          </button>
        </div>

        {/* Search */}
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-500" />
          <input
            type="text"
            placeholder={`Search ${entityType}...`}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(0);
            }}
            className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>

        {/* Save Status */}
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-xl border border-white/10">
          {saveStatus === "saving" && (
            <>
              <Loader2 className="size-4 text-orange-400 animate-spin" />
              <span className="text-sm text-zinc-400">Saving...</span>
            </>
          )}
          {saveStatus === "saved" && (
            <>
              <CheckCircle className="size-4 text-green-400" />
              <span className="text-sm text-green-400">Saved</span>
            </>
          )}
          {saveStatus === "error" && (
            <>
              <AlertCircle className="size-4 text-red-400" />
              <span className="text-sm text-red-400">Error</span>
            </>
          )}
          {saveStatus === "idle" && hasUnsavedChanges && (
            <span className="text-sm text-orange-400">{pendingChanges.size} unsaved</span>
          )}
          {saveStatus === "idle" && !hasUnsavedChanges && (
            <span className="text-sm text-zinc-500">All saved</span>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/10 rounded-xl backdrop-blur-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-white/5 border-b border-white/10">
              <tr>
                {entityType === "products" ? (
                  <>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      Name
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-orange-400">
                      Display Name
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      Brand
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      UPC
                    </th>
                  </>
                ) : (
                  <>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      Name
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-orange-400">
                      Display Name
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      Chain
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-zinc-400">
                      Address
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {!currentData && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                    <Loader2 className="size-6 animate-spin mx-auto mb-2" />
                    Loading...
                  </td>
                </tr>
              )}
              {currentData && rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                    No {entityType} found
                  </td>
                </tr>
              )}
              {entityType === "products" &&
                (rows as ProductRow[]).map((product, rowIndex) => (
                  <tr
                    key={product._id}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rowIndex}-0`, el);
                        }}
                        type="text"
                        value={product.name}
                        readOnly
                        className="w-full bg-transparent text-white text-sm border-0 focus:outline-none cursor-default"
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 0)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rowIndex}-1`, el);
                        }}
                        type="text"
                        value={
                          pendingChanges.get(product._id) ?? product.displayName
                        }
                        onChange={(e) =>
                          handleDisplayNameChange(product._id, e.target.value)
                        }
                        onBlur={() => saveChange(product._id)}
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 1)}
                        className="w-full bg-white/5 text-white text-sm px-2 py-1 rounded border border-orange-500/30 focus:outline-none focus:border-orange-500"
                        placeholder="Enter display name..."
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rowIndex}-2`, el);
                        }}
                        type="text"
                        value={product.brand}
                        readOnly
                        className="w-full bg-transparent text-zinc-400 text-sm border-0 focus:outline-none cursor-default"
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 2)}
                      />
                    </td>
                    <td className="px-4 py-3 text-zinc-400 text-sm font-mono">
                      {product.upc}
                    </td>
                  </tr>
                ))}
              {entityType === "stores" &&
                (rows as StoreRow[]).map((store, rowIndex) => (
                  <tr
                    key={store._id}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rowIndex}-0`, el);
                        }}
                        type="text"
                        value={store.name}
                        readOnly
                        className="w-full bg-transparent text-white text-sm border-0 focus:outline-none cursor-default"
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 0)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rowIndex}-1`, el);
                        }}
                        type="text"
                        value={
                          pendingChanges.get(store._id) ?? store.displayName
                        }
                        onChange={(e) =>
                          handleDisplayNameChange(store._id, e.target.value)
                        }
                        onBlur={() => saveChange(store._id)}
                        onKeyDown={(e) => handleKeyDown(e, rowIndex, 1)}
                        className="w-full bg-white/5 text-white text-sm px-2 py-1 rounded border border-orange-500/30 focus:outline-none focus:border-orange-500"
                        placeholder="Enter display name..."
                      />
                    </td>
                    <td className="px-4 py-3 text-zinc-400 text-sm">
                      {store.chainName}
                    </td>
                    <td className="px-4 py-3 text-zinc-400 text-sm">
                      {store.address || "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!searchTerm && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-white/10">
            <div className="text-sm text-zinc-400">
              Showing {offset + 1}-{Math.min(offset + pageSize, total)} of {total}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 0}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={!currentData || offset + pageSize >= total}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4">
        <div className="flex gap-3">
          <AlertCircle className="size-5 text-orange-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-orange-200 space-y-1">
            <p className="font-semibold">Quick Navigation Tips:</p>
            <ul className="list-disc list-inside space-y-1 text-orange-300/80">
              <li><kbd className="bg-orange-500/20 px-1.5 py-0.5 rounded">Tab</kbd> moves to the next column</li>
              <li><kbd className="bg-orange-500/20 px-1.5 py-0.5 rounded">Enter</kbd> moves to the next row</li>
              <li><kbd className="bg-orange-500/20 px-1.5 py-0.5 rounded">↑</kbd> / <kbd className="bg-orange-500/20 px-1.5 py-0.5 rounded">↓</kbd> navigate rows in the same column</li>
              <li>Changes auto-save when you leave a field</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
