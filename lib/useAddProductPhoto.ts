"use client";

import { useCallback, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useToast } from "@/components/ui/toast";
import { normalizeBarcode } from "@/lib/barcodeUtils";
import { preparePhoto, storePhoto } from "@/lib/productPhoto";
import { useOwnerKey } from "@/lib/useOwnerKey";

/** Adds a shopper's photo to a product that has none, right away. */
export function useAddProductPhoto() {
  const { ownerKey } = useOwnerKey();
  const { addToast } = useToast();
  const generateUploadUrl = useMutation(api.products.generateUploadUrl);
  const save = useMutation(api.products.addPhoto);
  const [adding, setAdding] = useState(false);

  const addPhoto = useCallback(
    async (
      product: { upc: string; name?: string; brand?: string; sizeText?: string },
      file: File,
    ): Promise<string | undefined> => {
      setAdding(true);
      try {
        const [photo, uploadUrl] = await Promise.all([preparePhoto(file), generateUploadUrl()]);
        const storageId = (await storePhoto(photo, uploadUrl)) as Id<"_storage">;
        const { upc, name, brand, sizeText } = product;
        const { imageUrl } = await save({ upc: normalizeBarcode(upc), name, brand, sizeText, storageId, ownerKey: ownerKey || undefined });
        addToast({ type: "success", title: "Photo added", message: "Other shoppers will see it too." });
        return imageUrl;
      } catch (err) {
        console.error("[Product photo] couldn't add it:", err);
        addToast({ type: "error", title: "Photo didn't upload", message: "Try again in a moment." });
        return undefined;
      } finally {
        setAdding(false);
      }
    },
    [addToast, generateUploadUrl, ownerKey, save],
  );

  return { addPhoto, adding };
}
