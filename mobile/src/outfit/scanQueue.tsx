import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { analyzeGarmentPhoto, GarmentScanHints, uploadImage } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { useTrialNotice } from "../auth/TrialNotice";
import { cropNormalizedRegion, NormBox } from "../utils/cropImage";
import { normalizeCapturedImage } from "../utils/normalizeImage";
import { placeGarment } from "./placeGarment";
import { WardrobeStep } from "./wardrobe";
import { addGarment, GarmentAttributes } from "./userWardrobe";

export type ScanDraft = {
  uri: string;
  name: string;
  step: WardrobeStep;
  subtype: string;
  size: string;
  attributes: GarmentAttributes;
  notes?: string;
};

export type ScanCandidate = {
  id: string;
  label: string;
  name: string;
  step?: WardrobeStep;
  subtype?: string;
  box: NormBox;
};

export type ScanJobStatus =
  | "queued"
  | "scanning"
  | "needsChoice"
  | "needsManual"
  | "saved"
  | "skipped"
  | "error";

export type ScanJob = {
  id: string;
  localUri: string;
  mimeType: string;
  width?: number;
  height?: number;
  exif?: Record<string, unknown>;
  status: ScanJobStatus;
  message?: string;
  garmentId?: string;
  draft?: ScanDraft;
  dirty?: boolean;
  candidates?: ScanCandidate[];
  /** Evita pedir elección otra vez tras recortar. */
  focused?: boolean;
  /** Pistas del usuario al reintentar el análisis. */
  hints?: GarmentScanHints;
  /** URL pública tras subir (para reintentos sin CORS en web). */
  remoteUri?: string;
};

function isRemoteUri(uri?: string | null) {
  return Boolean(uri && /^https?:\/\//i.test(uri));
}

function jobRemoteUri(job: Pick<ScanJob, "remoteUri" | "localUri" | "draft">) {
  if (isRemoteUri(job.remoteUri)) return job.remoteUri as string;
  if (isRemoteUri(job.draft?.uri)) return job.draft!.uri;
  if (isRemoteUri(job.localUri)) return job.localUri;
  return "";
}

function jobLocalSource(job: Pick<ScanJob, "localUri">) {
  return isRemoteUri(job.localUri) ? "" : job.localUri;
}

type ScanAsset = {
  uri: string;
  mimeType?: string | null;
  width?: number;
  height?: number;
  exif?: Record<string, unknown> | null;
};

export type ScanBadgeAttention = "review" | "error" | null;

type ScanQueueValue = {
  jobs: ScanJob[];
  pending: number;
  attention: ScanBadgeAttention;
  pulse: number;
  ready: boolean;
  enqueue: (assets: ScanAsset[], options?: { dirty?: boolean }) => void;
  patchJob: (id: string, partial: Partial<ScanJob>) => void;
  resolveChoice: (jobId: string, candidate: ScanCandidate, box: NormBox) => Promise<void>;
  skipChoice: (jobId: string) => void;
  retryWithHints: (jobId: string, hints: GarmentScanHints, draft?: ScanDraft) => void;
  withWardrobe: <T>(task: () => Promise<T>) => Promise<T>;
};

const ScanQueueContext = createContext<ScanQueueValue | null>(null);

export const SCAN_HISTORY_KEY = "dovane.scanHistory";
const HISTORY_LIMIT = 7;

function isOpen(status: ScanJobStatus) {
  return status === "queued" || status === "scanning" || status === "needsChoice";
}

function isDone(status: ScanJobStatus) {
  return status === "saved" || status === "skipped" || status === "error" || status === "needsManual";
}

function draftFromScan(
  uri: string,
  scan: {
    name?: string;
    step?: WardrobeStep;
    subtype?: string;
    colorPrimary?: string;
    colorSecondary?: string;
    colorTemperature?: "warm" | "cool" | "neutral";
    material?: string;
    texture?: string;
    silhouette?: string;
    fit?: string;
    formality?: string;
    climate?: string;
    layerRole?: string;
    notes?: string;
  },
  placed?: { step: WardrobeStep; subtype: string } | null,
): ScanDraft {
  return {
    uri,
    name: scan.name?.trim() || "Prenda",
    step: placed?.step || scan.step || "arriba",
    subtype: placed?.subtype || scan.subtype?.trim() || "Otro",
    size: "",
    attributes: {
      colorPrimary: scan.colorPrimary || "desconocido",
      colorSecondary: scan.colorSecondary,
      colorTemperature: scan.colorTemperature,
      material: scan.material,
      texture: scan.texture,
      silhouette: scan.silhouette,
      fit: scan.fit,
      formality: scan.formality,
      climate: scan.climate,
      layerRole: scan.layerRole,
      notes: scan.notes,
    },
    notes: scan.notes,
  };
}

function mergeHintDraft(
  prior: ScanDraft | undefined,
  hints: GarmentScanHints | undefined,
  scan: {
    name?: string;
    step?: WardrobeStep;
    subtype?: string;
    colorPrimary?: string;
    colorSecondary?: string;
    colorTemperature?: "warm" | "cool" | "neutral";
    material?: string;
    texture?: string;
    silhouette?: string;
    fit?: string;
    formality?: string;
    climate?: string;
    layerRole?: string;
    notes?: string;
  },
  uri: string,
  placed?: { step: WardrobeStep; subtype: string } | null,
): ScanDraft {
  const base = draftFromScan(uri, scan, placed);
  const name = hints?.name?.trim() || prior?.name?.trim() || base.name;
  const step = placed?.step || hints?.step || prior?.step || base.step;
  const subtype =
    hints?.subtype?.trim() || prior?.subtype?.trim() || placed?.subtype || base.subtype;
  const size = hints?.size?.trim() || prior?.size || "";
  const colorHint = hints?.colorPrimary?.trim();
  return {
    ...base,
    name,
    step,
    subtype,
    size,
    attributes: {
      ...base.attributes,
      colorPrimary:
        colorHint && colorHint !== "desconocido"
          ? colorHint
          : base.attributes.colorPrimary !== "desconocido"
            ? base.attributes.colorPrimary
            : prior?.attributes.colorPrimary || base.attributes.colorPrimary,
      colorSecondary: base.attributes.colorSecondary || prior?.attributes.colorSecondary,
      material: base.attributes.material || prior?.attributes.material,
      texture: base.attributes.texture || prior?.attributes.texture,
      silhouette: base.attributes.silhouette || prior?.attributes.silhouette,
      fit: base.attributes.fit || prior?.attributes.fit,
      formality: base.attributes.formality || prior?.attributes.formality,
      climate: base.attributes.climate || prior?.attributes.climate,
      layerRole: base.attributes.layerRole || prior?.attributes.layerRole,
      notes: base.attributes.notes || prior?.attributes.notes,
    },
    notes: base.notes || prior?.notes,
  };
}

function trimJobs(jobs: ScanJob[]) {
  const open = jobs.filter((job) => isOpen(job.status));
  const done = jobs.filter((job) => !isOpen(job.status)).slice(-HISTORY_LIMIT);
  return [...done, ...open];
}

function historyPayload(jobs: ScanJob[]): ScanJob[] {
  return trimJobs(jobs)
    .filter((job) => !isOpen(job.status))
    .map((job) => {
      const remote = jobRemoteUri(job);
      const stableUri = remote || job.draft?.uri || job.localUri;
      return {
        id: job.id,
        localUri: stableUri,
        remoteUri: remote || undefined,
        mimeType: job.mimeType || "image/jpeg",
        status: job.status,
        message: job.message,
        garmentId: job.garmentId,
        draft: job.draft
          ? { ...job.draft, uri: isRemoteUri(job.draft.uri) ? job.draft.uri : stableUri }
          : undefined,
        dirty: job.dirty,
      };
    });
}

async function loadHistory(): Promise<ScanJob[]> {
  try {
    const raw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScanJob[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((job) => job && typeof job.id === "string" && isDone(job.status))
      .slice(-HISTORY_LIMIT)
      .map((job) => {
        const remote = jobRemoteUri(job);
        const stableUri = remote || job.draft?.uri || job.localUri;
        return {
          ...job,
          localUri: stableUri,
          remoteUri: remote || undefined,
          mimeType: job.mimeType || "image/jpeg",
          draft: job.draft
            ? { ...job.draft, uri: isRemoteUri(job.draft.uri) ? job.draft.uri : stableUri }
            : undefined,
        };
      });
  } catch {
    return [];
  }
}

async function saveHistory(jobs: ScanJob[]) {
  try {
    await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(historyPayload(jobs)));
  } catch {
    // Si el almacenamiento falla, la cola en memoria sigue.
  }
}

export function ScanQueueProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { noteSpend, explainTrial, guardTokens } = useTrialNotice();
  const [jobs, setJobs] = useState<ScanJob[]>([]);
  const [pulse, setPulse] = useState(0);
  const [ready, setReady] = useState(false);
  const jobsRef = useRef<ScanJob[]>([]);
  const running = useRef(false);
  const hydrated = useRef(false);
  const writeLock = useRef(Promise.resolve());
  const guards = useRef({
    guardTokens,
    noteSpend,
    explainTrial,
    email: session?.email,
  });
  guards.current = {
    guardTokens,
    noteSpend,
    explainTrial,
    email: session?.email,
  };

  useEffect(() => {
    let alive = true;
    loadHistory()
      .then((stored) => {
        if (!alive || hydrated.current) return;
        hydrated.current = true;
        if (stored.length) {
          jobsRef.current = stored;
          setJobs(stored);
        }
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  function publish(next: ScanJob[]) {
    const before = jobsRef.current;
    const finished = next.filter((job) => {
      const prev = before.find((entry) => entry.id === job.id);
      return Boolean(prev && isOpen(prev.status) && isDone(job.status));
    }).length;
    const trimmed = trimJobs(next);
    jobsRef.current = trimmed;
    setJobs(trimmed);
    if (finished > 0) setPulse((value) => value + finished);
    void saveHistory(trimmed);
  }

  function patchJob(id: string, partial: Partial<ScanJob>) {
    publish(jobsRef.current.map((job) => (job.id === id ? { ...job, ...partial } : job)));
  }

  function withWardrobe<T>(task: () => Promise<T>): Promise<T> {
    const run = writeLock.current.then(task, task);
    writeLock.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function pump() {
    if (running.current) return;
    running.current = true;
    try {
      while (true) {
        const job = jobsRef.current.find((entry) => entry.status === "queued");
        if (!job) break;
        if (guards.current.guardTokens(1)) {
          publish(
            jobsRef.current.map((entry) =>
              entry.status === "queued"
                ? { ...entry, status: "error", message: "Sin tokens de prueba." }
                : entry,
            ),
          );
          break;
        }
        patchJob(job.id, { status: "scanning", message: "Procesando", candidates: undefined });
        try {
          const remote = jobRemoteUri(job);
          const localSource = jobLocalSource(job);
          let imageBase64: string | undefined;
          let mimeType = job.mimeType || "image/jpeg";
          let workingUri = remote || localSource || job.localUri;
          let workingWidth = job.width;
          let workingHeight = job.height;

          if (localSource) {
            try {
              const normalized = await normalizeCapturedImage({
                uri: localSource,
                width: job.width,
                height: job.height,
                exif: job.exif,
              });
              imageBase64 = normalized.base64 ?? (await readUriAsBase64(normalized.uri));
              mimeType = normalized.mimeType;
              workingUri = normalized.uri;
              workingWidth = normalized.width;
              workingHeight = normalized.height;
            } catch (cause) {
              if (!remote) throw cause;
            }
          }

          const scan = imageBase64
            ? await analyzeGarmentPhoto({
                imageBase64,
                mimeType,
                email: guards.current.email,
                hints: job.hints,
              })
            : await analyzeGarmentPhoto({
                imageUrl: remote,
                mimeType,
                email: guards.current.email,
                hints: job.hints,
              });
          await guards.current.noteSpend(scan.tokens);

          if (scan.needsChoice && scan.candidates && scan.candidates.length >= 2 && !job.focused) {
            patchJob(job.id, {
              status: "needsChoice",
              message: scan.message || "Hay más de una prenda. Elige cuál.",
              localUri: workingUri,
              width: workingWidth,
              height: workingHeight,
              mimeType,
              remoteUri: remote || undefined,
              candidates: scan.candidates,
            });
            continue;
          }

          if (!scan.accepted) {
            const preview = remote || workingUri;
            const draft = mergeHintDraft(job.draft, job.hints, scan, preview);
            patchJob(job.id, {
              status: "needsManual",
              message: scan.message || "Sigue sin cuadrar. Ajusta los datos y reintenta.",
              localUri: localSource || preview,
              remoteUri: remote || undefined,
              draft,
              candidates: undefined,
              hints: undefined,
            });
            continue;
          }
          if (!scan.lightOk) {
            patchJob(job.id, {
              status: "skipped",
              message: scan.message || "La luz no alcanza. Toma otra foto.",
              localUri: localSource || remote || workingUri,
              remoteUri: remote || undefined,
              candidates: undefined,
              hints: undefined,
            });
            continue;
          }
          const placed =
            placeGarment(
              scan.step || job.hints?.step,
              scan.subtype || job.hints?.subtype,
              scan.name || job.hints?.name,
            ) ||
            (job.hints?.step
              ? {
                  step: job.hints.step,
                  subtype: (job.hints.subtype || scan.subtype || scan.name || "Otro").trim() || "Otro",
                }
              : null);
          const uploaded = remote
            ? { url: remote }
            : imageBase64
              ? await uploadImage({
                  imageBase64,
                  mimeType,
                  folder: "dovane/wardrobe",
                })
              : null;
          if (!uploaded?.url) {
            throw new Error("No se pudo subir la foto.");
          }
          if (!placed) {
            const draft = mergeHintDraft(job.draft, job.hints, scan, uploaded.url);
            patchJob(job.id, {
              status: "needsManual",
              message: "Aún no la clasifico. Revisa los datos o guárdala a mano.",
              localUri: localSource || uploaded.url,
              remoteUri: uploaded.url,
              draft,
              candidates: undefined,
              focused: false,
              hints: undefined,
            });
            continue;
          }
          const draft = mergeHintDraft(job.draft, job.hints, scan, uploaded.url, placed);
          const garment = await withWardrobe(() =>
            addGarment({
              id: `g-${Date.now()}-${job.id.slice(-4)}`,
              name: draft.name,
              step: draft.step,
              subtype: draft.subtype,
              imageUri: uploaded.url,
              size: draft.size || undefined,
              attributes: draft.attributes,
              dirty: Boolean(job.dirty),
            }),
          );
          patchJob(job.id, {
            status: "saved",
            message: "Guardada",
            localUri: uploaded.url,
            remoteUri: uploaded.url,
            garmentId: garment.id,
            draft,
            candidates: undefined,
            focused: false,
            hints: undefined,
          });
        } catch (cause) {
          if (guards.current.explainTrial(cause)) {
            publish(
              jobsRef.current.map((entry) =>
                entry.id === job.id || entry.status === "queued"
                  ? { ...entry, status: "error", message: "Sin tokens de prueba." }
                  : entry,
              ),
            );
            break;
          }
          patchJob(job.id, {
            status: "error",
            message: cause instanceof Error ? cause.message : "No se pudo analizar la prenda.",
            candidates: undefined,
          });
        }
      }
    } finally {
      running.current = false;
      if (jobsRef.current.some((entry) => entry.status === "queued")) void pump();
    }
  }

  function enqueue(assets: ScanAsset[], options?: { dirty?: boolean }) {
    const added: ScanJob[] = assets.slice(0, 15).map((asset, index) => ({
      id: `scan-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      localUri: asset.uri,
      mimeType: asset.mimeType || "image/jpeg",
      width: asset.width,
      height: asset.height,
      exif: asset.exif ?? undefined,
      status: "queued",
      dirty: Boolean(options?.dirty),
    }));
    if (!added.length) return;
    publish([...jobsRef.current, ...added]);
    void pump();
  }

  async function resolveChoice(jobId: string, candidate: ScanCandidate, box: NormBox) {
    const job = jobsRef.current.find((entry) => entry.id === jobId);
    if (!job || job.status !== "needsChoice") return;
    const width = job.width || 1000;
    const height = job.height || 1000;
    const cropped = await cropNormalizedRegion({
      uri: job.localUri,
      width,
      height,
      box,
      pad: 0,
    });
    patchJob(jobId, {
      status: "queued",
      localUri: cropped.uri,
      width: cropped.width,
      height: cropped.height,
      mimeType: cropped.mimeType,
      message: `Encuadre: ${candidate.label}`,
      candidates: undefined,
      focused: true,
      exif: undefined,
    });
    void pump();
  }

  function skipChoice(jobId: string) {
    patchJob(jobId, {
      status: "skipped",
      message: "Foto saltada.",
      candidates: undefined,
    });
    void pump();
  }

  function retryWithHints(jobId: string, hints: GarmentScanHints, draft?: ScanDraft) {
    const job = jobsRef.current.find((entry) => entry.id === jobId);
    if (!job) return;
    if (job.status === "queued" || job.status === "scanning") return;
    const clean: GarmentScanHints = {
      name: hints.name?.trim() || undefined,
      step: hints.step,
      subtype: hints.subtype?.trim() || undefined,
      size: hints.size?.trim() || undefined,
      colorPrimary:
        hints.colorPrimary?.trim() && hints.colorPrimary.trim() !== "desconocido"
          ? hints.colorPrimary.trim()
          : undefined,
    };
    const remote = jobRemoteUri({ ...job, draft: draft || job.draft });
    const nextDraft = draft
      ? {
          ...draft,
          uri: remote || draft.uri,
          name: clean.name || draft.name,
          step: clean.step || draft.step,
          subtype: clean.subtype || draft.subtype,
          size: clean.size || draft.size,
        }
      : job.draft;
    patchJob(jobId, {
      status: "queued",
      message: "Reintentando con tus datos…",
      hints: clean,
      draft: nextDraft,
      remoteUri: remote || job.remoteUri,
      localUri: jobLocalSource(job) || remote || job.localUri,
      candidates: undefined,
      focused: true,
      garmentId: undefined,
    });
    void pump();
  }

  const pending = jobs.filter((job) => job.status === "queued" || job.status === "scanning").length;
  const attention: ScanBadgeAttention = pending
    ? null
    : jobs.some((job) => job.status === "needsChoice" || job.status === "needsManual")
      ? "review"
      : jobs.some((job) => job.status === "error")
        ? "error"
        : null;

  return (
    <ScanQueueContext.Provider
      value={{
        jobs,
        pending,
        attention,
        pulse,
        ready,
        enqueue,
        patchJob,
        resolveChoice,
        skipChoice,
        retryWithHints,
        withWardrobe,
      }}
    >
      {children}
    </ScanQueueContext.Provider>
  );
}

export function useScanQueue() {
  const value = useContext(ScanQueueContext);
  if (!value) throw new Error("useScanQueue necesita ScanQueueProvider");
  return value;
}

async function readUriAsBase64(uri: string) {
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.readAsDataURL(blob);
  });
}
