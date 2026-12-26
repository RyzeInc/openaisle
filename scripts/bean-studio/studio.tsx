import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Check, ChevronLeft, ChevronRight, Download, Pencil, Search, Sprout } from "lucide-react";

import { BEAN_SLOT_LABELS } from "@/lib/beanAvatar";
import { BEAN_ASSETS } from "@/lib/beanReferences";
import { Comparison } from "./Comparison";
import {
  CHECKLIST,
  EMPTY_REVIEW,
  STATUSES,
  exportReviews,
  readReviews,
  saveReviews,
  type Review,
  type Criterion,
  type Status,
} from "./reviews";

const thumbs: Record<string, string> = JSON.parse(document.getElementById("thumbnails")!.textContent!);
const categories = { ...BEAN_SLOT_LABELS, background: "Backgrounds", outfit: "Outfits" };
const collections = [
  ["pilot", "Pilots", BEAN_ASSETS.filter((item) => item.pilot)],
  ["reference", "References", BEAN_ASSETS.filter((item) => item.reference)],
  ["all", "All", BEAN_ASSETS],
] as const;
const statuses = Object.keys(STATUSES) as Status[];
const criteria = Object.keys(CHECKLIST) as Criterion[];

function Studio() {
  const [group, setGroup] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [{ reviews, local }, setState] = useState(readReviews);
  const activeTile = useRef<HTMLButtonElement>(null);
  const matches = collections[group][2].filter(
    (item) =>
      (!category || item.slot === category) &&
      (!filter || (reviews[item.id] ?? EMPTY_REVIEW).status === filter) &&
      `${item.name} ${categories[item.slot]} ${item.id}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const index = Math.max(
    0,
    matches.findIndex((item) => item.id === selected),
  );
  const asset = matches[index];
  const review = asset && (reviews[asset.id] ?? EMPTY_REVIEW);
  const edited = Object.values(reviews);

  useEffect(() => {
    activeTile.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [asset?.id]);

  function update(change: Partial<Review>) {
    const revised = { ...review, ...change };
    const next = { ...reviews, [asset.id]: revised };
    if (revised.status === "pending" && !revised.note && !revised.checked.length) delete next[asset.id];
    setState(saveReviews(next));
  }

  function clearFilters() {
    setQuery("");
    setCategory("");
    setFilter("");
  }

  return (
    <>
      <header>
        <div className="brand">
          <Sprout /> <h1>Bean Asset Factory</h1>
        </div>
        <div className="totals" aria-live="polite">
          {edited.filter((row) => row?.status === "approved").length} approved
          <span>·</span>
          {edited.filter((row) => row?.status === "rework").length} for rework
        </div>
        <button
          type="button"
          className="download"
          onClick={() => exportReviews(reviews)}
          disabled={!edited.length}
        >
          <Download /> Export JSON
        </button>
      </header>
      <div className="layout">
        <aside aria-label="Asset catalog">
          <div className="filters">
            <div className="collections" role="group" aria-label="Collection">
              {collections.map(([id, label, items], i) => (
                <button key={id} type="button" aria-pressed={i === group} onClick={() => setGroup(i)}>
                  {label} <span>{items.length}</span>
                </button>
              ))}
            </div>
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search assets"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, category or ID"
              />
            </label>
            <div className="selects">
              <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {Object.entries(categories).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <select aria-label="Review status" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {STATUSES[status]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="gallery">
            {matches.map((item) => {
              const status = reviews[item.id]?.status ?? "pending";
              const active = item.id === asset.id;
              return (
                <button
                  type="button"
                  ref={active ? activeTile : undefined}
                  className="tile"
                  key={item.id}
                  aria-label={`${item.name}, ${categories[item.slot]}, ${STATUSES[status]}`}
                  aria-pressed={active}
                  onClick={() => setSelected(item.id)}
                >
                  {/* Static offline thumbnails have no image service. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbs[item.id]} width="76" height="76" loading="lazy" alt="" />
                  {item.name}
                  {status !== "pending" && (
                    <span className={status}>{status === "approved" ? <Check /> : <Pencil />}</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
        <main>
          {asset ? (
            <article>
              <div className="title">
                <div aria-live="polite">
                  <div className="metadata">
                    {categories[asset.slot]} · {asset.id}
                    {asset.pilot && <span>Pilot</span>}
                    {asset.reference && <span>Reference</span>}
                  </div>
                  <h2>{asset.name}</h2>
                </div>
                <div className="steps">
                  <button
                    type="button"
                    aria-label="Previous asset"
                    disabled={!index}
                    onClick={() => setSelected(matches[index - 1].id)}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {index + 1} / {matches.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next asset"
                    disabled={index === matches.length - 1}
                    onClick={() => setSelected(matches[index + 1].id)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <p className="description">{asset.description}</p>
              <Comparison key={asset.id} asset={asset} />
              <details className="checklist" key={`checklist-${asset.id}`}>
                <summary>
                  Asset checklist{" "}
                  <span>
                    {review.checked.length} / {criteria.length}
                  </span>
                </summary>
                <div className="checklist-items">
                  {criteria.map((criterion) => {
                    const checked = review.checked.includes(criterion);
                    return (
                      <label key={criterion}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            update({
                              checked: checked
                                ? review.checked.filter((key) => key !== criterion)
                                : [...review.checked, criterion],
                            })
                          }
                        />
                        {CHECKLIST[criterion]}
                      </label>
                    );
                  })}
                </div>
                <button type="button" disabled={!review.checked.length} onClick={() => update({ checked: [] })}>
                  Reset checklist
                </button>
              </details>
              <div className="review">
                <label htmlFor="notes">Review notes</label>
                <div role="group" className="decisions" aria-label="Decision">
                  {statuses.map((status) => (
                    <button
                      type="button"
                      key={status}
                      className={status}
                      aria-pressed={review.status === status}
                      onClick={() => update({ status })}
                    >
                      {review.status === status && <Check />} {STATUSES[status]}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="notes"
                rows={2}
                placeholder="Add fit, color or layering notes…"
                value={review.note}
                onChange={(e) => update({ note: e.target.value })}
              />
              <p className="storage" role="status">
                {local
                  ? "Reviews stay in this browser. Export JSON to keep a copy."
                  : "Browser storage unavailable. Export JSON before closing."}
              </p>
            </article>
          ) : (
            <div className="empty" role="status">
              <h2>No matching assets</h2>
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

createRoot(document.getElementById("studio")!).render(<Studio />);
