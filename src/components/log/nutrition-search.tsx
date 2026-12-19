"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { messageOf } from "@/lib/api-client";
import {
  createFrameBarcodeDecoder,
  isCameraScanningSupported,
} from "@/lib/barcode-scanner";
import { isLikelyBarcode, normalizeBarcode } from "@/lib/health/nutrition";
import { formatNumber } from "@/lib/health/units";
import type {
  NutritionItemDto,
  NutritionSearchResponseDto,
  NutritionSearchSource,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Chip, Group } from "@/components/ui/form";
import { Barcode, MagnifyingGlass, X } from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";
import { ChipRow } from "./sheet-form";

const SOURCE_OPTIONS: { value: NutritionSearchSource; label: string }[] = [
  { value: "all", label: "All" },
  { value: "openfoodfacts", label: "Open Food Facts" },
  { value: "usda", label: "USDA" },
];

const emptySubscribe = () => () => {};

export function NutritionSearch({
  onSelect,
  sheetOpen = true,
}: {
  onSelect: (item: NutritionItemDto) => void;
  sheetOpen?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [barcodeMode, setBarcodeMode] = useState(false);
  const [source, setSource] = useState<NutritionSearchSource>("all");
  const sourceRef = useRef<NutritionSearchSource>(source);
  useEffect(() => {
    sourceRef.current = source;
  }, [source]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [items, setItems] = useState<NutritionItemDto[]>([]);
  const [scanning, setScanning] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanError, setLastScanError] = useState<string | null>(null);
  if (scanError && scanError !== lastScanError) setLastScanError(scanError);

  const canScanBarcode = useSyncExternalStore(
    emptySubscribe,
    isCameraScanningSupported,
    () => false
  );

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanInFlightRef = useRef(false);
  const scanSessionRef = useRef(0);

  const stopCamera = useCallback(() => {
    scanSessionRef.current += 1;
    scanInFlightRef.current = false;
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStartingCamera(false);
    setScanning(false);
  }, []);

  useEffect(() => {
    if (!sheetOpen) {
      // Stop camera hardware on the same tick the sheet closes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      stopCamera();
    }
  }, [sheetOpen, stopCamera]);

  useEffect(() => {
    const video = videoRef.current;
    if (!scanning || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => {});
  }, [scanning]);

  useEffect(() => {
    return () => {
      scanSessionRef.current += 1;
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
      if (scanTimerRef.current !== null) window.clearInterval(scanTimerRef.current);
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const executeSearch = useCallback(
    async (
      rawInput: string,
      nextBarcodeMode: boolean,
      nextSource: NutritionSearchSource
    ) => {
      const trimmed = rawInput.trim();
      const digits = normalizeBarcode(trimmed);
      const useBarcode =
        nextBarcodeMode || (isLikelyBarcode(trimmed) && digits.length >= 6);

      if (useBarcode) {
        if (digits.length < 6 || digits.length > 14) {
          setError("Enter a 6 to 14 digit barcode");
          return;
        }
      } else if (trimmed.length < 2) {
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      setPartialError(null);

      try {
        const params = new URLSearchParams({ source: nextSource });
        if (useBarcode) {
          params.set("barcode", digits);
        } else {
          params.set("q", trimmed);
        }

        const res = await fetch(`/api/food/search?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = (await res.json().catch(() => ({}))) as Partial<
          NutritionSearchResponseDto & { error?: string }
        >;
        if (!res.ok) {
          throw new Error(body.error || "Could not search foods");
        }
        setItems(body.items ?? []);
        setPartialError(body.partialError ?? null);
        setSearched(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        // `fetch` rejects with a TypeError when there is no connection.
        setError(
          err instanceof TypeError
            ? "Could not search foods. Check your connection."
            : messageOf(err, "Could not search foods")
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  function scheduleSearch(
    nextQuery: string,
    nextBarcodeMode: boolean,
    nextSource: NutritionSearchSource
  ) {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    const trimmed = nextQuery.trim();
    const digits = normalizeBarcode(trimmed);
    const ready = nextBarcodeMode
      ? digits.length >= 6 && digits.length <= 14
      : trimmed.length >= 2;

    if (!ready) {
      abortRef.current?.abort();
      setLoading(false);
      if (trimmed.length === 0) {
        setItems([]);
        setSearched(false);
        setError(null);
        setPartialError(null);
      }
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      void executeSearch(nextQuery, nextBarcodeMode, nextSource);
    }, 350);
  }

  async function startCamera() {
    if (startingCamera) return;
    setScanError(null);
    setStartingCamera(true);
    const session = ++scanSessionRef.current;
    try {
      if (!isCameraScanningSupported()) {
        setScanError("Barcode camera scanning is not supported on this browser");
        setStartingCamera(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (session !== scanSessionRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      streamRef.current = stream;
      setStartingCamera(false);
      setScanning(true);

      const decode = await createFrameBarcodeDecoder();
      if (session !== scanSessionRef.current) return;

      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || scanInFlightRef.current) return;
        scanInFlightRef.current = true;
        void decode(video)
          .then((rawValue) => {
            if (session !== scanSessionRef.current || !rawValue) return;
            const digits = normalizeBarcode(rawValue);
            if (digits.length < 6) return;
            stopCamera();
            setBarcodeMode(true);
            setQuery(digits);
            void executeSearch(digits, true, sourceRef.current);
          })
          .catch(() => {})
          .finally(() => {
            if (session === scanSessionRef.current) {
              scanInFlightRef.current = false;
            }
          });
      }, 280);
    } catch {
      if (session === scanSessionRef.current) {
        stopCamera();
        setScanError("Camera access was denied or unavailable");
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <label className="flex h-12 min-w-0 flex-1 cursor-text items-center gap-2.5 rounded-2xl bg-group px-3.5 focus-within:ring-2 focus-within:ring-water">
          {barcodeMode ? (
            <Barcode weight="bold" className="size-5 shrink-0 text-secondary" aria-hidden="true" />
          ) : (
            <MagnifyingGlass
              weight="bold"
              className="size-5 shrink-0 text-secondary"
              aria-hidden="true"
            />
          )}
          <input
            type={barcodeMode ? "text" : "search"}
            inputMode={barcodeMode ? "numeric" : "search"}
            aria-label={barcodeMode ? "Barcode" : "Search foods"}
            placeholder={
              barcodeMode ? "Enter barcode digits" : "Search foods or brands"
            }
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              scheduleSearch(next, barcodeMode, source);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (debounceRef.current !== null) {
                  window.clearTimeout(debounceRef.current);
                }
                void executeSearch(query, barcodeMode, source);
              }
            }}
            className="h-full w-full min-w-0 bg-transparent text-headline text-label outline-none placeholder:text-secondary"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                if (debounceRef.current !== null) {
                  window.clearTimeout(debounceRef.current);
                  debounceRef.current = null;
                }
                abortRef.current?.abort();
                setLoading(false);
                setQuery("");
                setItems([]);
                setSearched(false);
                setError(null);
                setPartialError(null);
              }}
              className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios after:absolute after:-inset-2 hover:text-label active:scale-[var(--motion-scale-press)]"
            >
              <X weight="bold" className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>
        <button
          type="button"
          aria-pressed={barcodeMode}
          aria-label="Toggle barcode lookup"
          onClick={() => {
            const next = !barcodeMode;
            setBarcodeMode(next);
            setError(null);
            if (!next && scanning) stopCamera();
            if (query.trim().length > 0) {
              scheduleSearch(query, next, source);
            }
          }}
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-2xl transition duration-150 ease-ios hover:opacity-90 active:scale-95",
            barcodeMode
              ? "bg-label text-inverse"
              : "bg-group text-label hover:bg-fill"
          )}
        >
          <Barcode weight="bold" className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ChipRow label="Source">
          {SOURCE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={source === option.value}
              onClick={() => {
                if (debounceRef.current !== null) {
                  window.clearTimeout(debounceRef.current);
                  debounceRef.current = null;
                }
                setSource(option.value);
                const trimmed = query.trim();
                const digits = normalizeBarcode(trimmed);
                const ready = barcodeMode
                  ? digits.length >= 6 && digits.length <= 14
                  : trimmed.length >= 2;
                if (ready) {
                  void executeSearch(query, barcodeMode, option.value);
                }
              }}
            >
              {option.label}
            </Chip>
          ))}
        </ChipRow>
        {canScanBarcode ? (
          <Button
            variant="quiet"
            disabled={startingCamera}
            onClick={() => (scanning ? stopCamera() : void startCamera())}
          >
            <Barcode weight="bold" className="size-4" aria-hidden="true" />
            {startingCamera ? "Starting" : scanning ? "Stop camera" : "Scan"}
          </Button>
        ) : null}
      </div>

      <Collapsible open={Boolean(scanError)}>
        {lastScanError ? <ErrorNote>{lastScanError}</ErrorNote> : null}
      </Collapsible>

      <Collapsible open={scanning}>
        <div className="space-y-2 rounded-2xl bg-group p-3">
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-video w-full rounded-xl bg-black object-cover"
          />
          <p className="text-center text-foot text-secondary">
            Point the camera at a product barcode
          </p>
        </div>
      </Collapsible>

      <Collapsible open={Boolean(error)}>
        {lastError ? (
          <ErrorNote
            onRetry={() => void executeSearch(query, barcodeMode, source)}
          >
            {lastError}
          </ErrorNote>
        ) : null}
      </Collapsible>

      {loading ? (
        <div aria-busy="true" aria-label="Searching foods" className="space-y-2">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-16 animate-pulse rounded-2xl bg-group"
            />
          ))}
        </div>
      ) : null}

      {!loading && partialError ? (
        <p className="px-1 text-foot text-secondary">{partialError}</p>
      ) : null}

      {!loading && !error && !searched ? (
        <p className="animate-view-in rounded-2xl bg-group px-4 py-6 text-center text-sub text-secondary">
          {barcodeMode
            ? "Enter a product barcode from 6 to 14 digits."
            : "Search by food name, brand, or barcode."}
        </p>
      ) : null}

      {!loading && !error && searched && items.length === 0 ? (
        <p className="animate-view-in rounded-2xl bg-group px-4 py-6 text-center text-sub text-secondary">
          {barcodeMode
            ? "No product found for this barcode. Try searching by name."
            : "No matching foods found."}
        </p>
      ) : null}

      {!loading && items.length > 0 ? (
        <div className="animate-view-in">
          <Group title="Results">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-fill active:bg-fill"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-headline font-semibold">
                  {item.name}
                </span>
                <span className="mt-0.5 block truncate text-foot text-secondary">
                  {[
                    item.brand,
                    item.servingLabel ?? `${item.servingSize} ${item.servingUnit}`,
                    item.source === "openfoodfacts" ? "OFF" : "USDA",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block text-headline font-semibold">
                  {formatNumber(item.calories)} kcal
                </span>
                <span className="block text-foot text-secondary">
                  P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                </span>
              </span>
            </button>
          ))}
          </Group>
        </div>
      ) : null}
    </div>
  );
}
