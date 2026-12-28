/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as achievements from "../achievements.js";
import type * as adminQueries from "../adminQueries.js";
import type * as avatarCustomization from "../avatarCustomization.js";
import type * as baskets from "../baskets.js";
import type * as crons from "../crons.js";
import type * as datasetExport from "../datasetExport.js";
import type * as debug from "../debug.js";
import type * as disputes from "../disputes.js";
import type * as index from "../index.js";
import type * as items from "../items.js";
import type * as keep from "../keep.js";
import type * as keepData from "../keepData.js";
import type * as knownNames from "../knownNames.js";
import type * as leaderboard from "../leaderboard.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_avatars from "../lib/avatars.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_contributions from "../lib/contributions.js";
import type * as lib_giveBarcode from "../lib/giveBarcode.js";
import type * as lib_listing from "../lib/listing.js";
import type * as lib_priceFields from "../lib/priceFields.js";
import type * as limits from "../limits.js";
import type * as market from "../market.js";
import type * as massUpdate from "../massUpdate.js";
import type * as messages from "../messages.js";
import type * as offApi from "../offApi.js";
import type * as placeStores from "../placeStores.js";
import type * as posts from "../posts.js";
import type * as priceConsensus from "../priceConsensus.js";
import type * as priceEvidence from "../priceEvidence.js";
import type * as problems from "../problems.js";
import type * as products from "../products.js";
import type * as receiptTraining from "../receiptTraining.js";
import type * as scans from "../scans.js";
import type * as selfSufficiency from "../selfSufficiency.js";
import type * as shorthandMemory from "../shorthandMemory.js";
import type * as stores from "../stores.js";
import type * as taxonomy from "../taxonomy.js";
import type * as training from "../training.js";
import type * as trainingQueries from "../trainingQueries.js";
import type * as usernames from "../usernames.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  achievements: typeof achievements;
  adminQueries: typeof adminQueries;
  avatarCustomization: typeof avatarCustomization;
  baskets: typeof baskets;
  crons: typeof crons;
  datasetExport: typeof datasetExport;
  debug: typeof debug;
  disputes: typeof disputes;
  index: typeof index;
  items: typeof items;
  keep: typeof keep;
  keepData: typeof keepData;
  knownNames: typeof knownNames;
  leaderboard: typeof leaderboard;
  "lib/auth": typeof lib_auth;
  "lib/avatars": typeof lib_avatars;
  "lib/catalog": typeof lib_catalog;
  "lib/contributions": typeof lib_contributions;
  "lib/giveBarcode": typeof lib_giveBarcode;
  "lib/listing": typeof lib_listing;
  "lib/priceFields": typeof lib_priceFields;
  limits: typeof limits;
  market: typeof market;
  massUpdate: typeof massUpdate;
  messages: typeof messages;
  offApi: typeof offApi;
  placeStores: typeof placeStores;
  posts: typeof posts;
  priceConsensus: typeof priceConsensus;
  priceEvidence: typeof priceEvidence;
  problems: typeof problems;
  products: typeof products;
  receiptTraining: typeof receiptTraining;
  scans: typeof scans;
  selfSufficiency: typeof selfSufficiency;
  shorthandMemory: typeof shorthandMemory;
  stores: typeof stores;
  taxonomy: typeof taxonomy;
  training: typeof training;
  trainingQueries: typeof trainingQueries;
  usernames: typeof usernames;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
