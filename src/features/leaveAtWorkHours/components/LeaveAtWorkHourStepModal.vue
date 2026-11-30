<script setup>
// Modal pelaksanaan tahapan izin keluar jam kerja (CHECK_OUT / FIELD_CHECK_IN /
// FIELD_CHECK_OUT / CHECK_IN). Selalu merekam GPS (lat/long) sebagai bukti lokasi
// — TANPA validasi geofence/radius (karyawan memang bekerja di luar). Lampiran
// (foto kamera / berkas galeri) WAJIB bila tipe cuti `needAttachment` true.
import { ref, computed, watch, nextTick, onBeforeUnmount } from "vue";
import {
  XMarkIcon,
  ArrowPathIcon,
  MapPinIcon,
  ExclamationTriangleIcon,
  CameraIcon,
  PaperClipIcon,
  CheckCircleIcon,
} from "@heroicons/vue/24/outline";
import { getCurrentPosition, geoErrorMessage } from "@/features/attendance/composables/useCheckIn";
import { STEP_META } from "../composables/useLeaveAtWorkHourSteps";

const props = defineProps({
  open: { type: Boolean, default: false },
  stage: { type: String, default: null }, // CHECK_OUT | FIELD_CHECK_IN | FIELD_CHECK_OUT | CHECK_IN
  leave: { type: Object, default: null },
  saving: { type: Boolean, default: false },
});
const emit = defineEmits(["update:open", "submit"]);

const meta = computed(() => STEP_META[props.stage] ?? { label: "Tahapan", desc: "" });
const needAttachment = computed(() => !!props.leave?.leaveType?.needAttachment);

// ── GPS ──────────────────────────────────────────────────────────────────
const locating = ref(false);
const locationError = ref("");
const position = ref(null); // { latitude, longitude, accuracy }

async function locate() {
  locating.value = true;
  locationError.value = "";
  try {
    const pos = await getCurrentPosition();
    position.value = {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
    };
  } catch (e) {
    locationError.value = geoErrorMessage(e);
    position.value = null;
  } finally {
    locating.value = false;
  }
}

// ── Lampiran (kamera langsung ATAU pilih dari galeri) ──────────────────────
const files = ref([]); // { file, url }
const note = ref("");

function addFiles(list) {
  for (const file of list) {
    files.value.push({ file, url: URL.createObjectURL(file) });
  }
}
function removeFile(i) {
  const [removed] = files.value.splice(i, 1);
  if (removed?.url) URL.revokeObjectURL(removed.url);
}
function clearFiles() {
  files.value.forEach((f) => f.url && URL.revokeObjectURL(f.url));
  files.value = [];
}

// Pilih dari galeri / berkas.
const fileInput = ref(null);
function pickGallery() {
  fileInput.value?.click();
}
function onFilePicked(e) {
  addFiles(Array.from(e.target.files || []));
  e.target.value = ""; // izinkan memilih berkas sama lagi
}

// Kamera langsung untuk foto bukti.
const videoEl = ref(null);
const cameraOn = ref(false);
const cameraError = ref("");
let stream = null;

async function startCamera() {
  cameraError.value = "";
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = "Kamera tidak didukung browser ini. Gunakan pilih dari galeri.";
    return;
  }
  try {
    // environment (kamera belakang) lebih cocok utk bukti lokasi lapangan.
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    cameraOn.value = true;
    await nextTick();
    if (videoEl.value) {
      videoEl.value.srcObject = stream;
      await videoEl.value.play().catch(() => {});
    }
  } catch (e) {
    cameraError.value =
      e?.name === "NotAllowedError" || e?.name === "SecurityError"
        ? "Izin kamera ditolak. Aktifkan izin kamera atau pilih dari galeri."
        : e?.name === "NotFoundError"
          ? "Kamera tidak ditemukan pada perangkat ini."
          : e?.message || "Gagal mengakses kamera.";
    cameraOn.value = false;
  }
}
function stopCamera() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  if (videoEl.value) videoEl.value.srcObject = null;
  cameraOn.value = false;
}
function capturePhoto() {
  const video = videoEl.value;
  if (!video) return;
  const w = video.videoWidth || 640;
  const h = video.videoHeight || 480;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(video, 0, 0, w, h);
  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      addFiles([new File([blob], `bukti-${Date.now()}.jpg`, { type: "image/jpeg" })]);
      stopCamera();
    },
    "image/jpeg",
    0.9,
  );
}

function isImage(f) {
  return (f?.file?.type || "").startsWith("image/");
}

// ── Submit ─────────────────────────────────────────────────────────────────
const canSubmit = computed(() => {
  if (locating.value || props.saving || !position.value) return false;
  if (needAttachment.value && !files.value.length) return false;
  return true;
});

function onSubmit() {
  if (!canSubmit.value) return;
  const raw = files.value.map((f) => f.file);
  emit("submit", {
    stage: props.stage,
    latitude: position.value.latitude,
    longitude: position.value.longitude,
    // Lampiran pertama → `image`, sisanya → `attachments`.
    image: raw[0] ?? null,
    attachments: raw.slice(1),
    note: note.value,
  });
}

function resetState() {
  locating.value = false;
  locationError.value = "";
  position.value = null;
  note.value = "";
  cameraError.value = "";
  stopCamera();
  clearFiles();
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      resetState();
      await nextTick();
      locate();
    } else {
      resetState();
    }
  },
);

onBeforeUnmount(() => {
  stopCamera();
  clearFiles();
});

function close() {
  if (props.saving) return;
  emit("update:open", false);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/50 p-4"
        @click.self="close"
      >
        <div class="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-mahir-border px-6 py-4">
            <div class="flex items-center gap-2">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-mahir-primary-soft text-mahir-primary">
                <MapPinIcon class="h-5 w-5" />
              </span>
              <div>
                <h5 class="text-[15px] font-bold leading-tight text-slate-900">{{ meta.label }}</h5>
                <p class="text-[12px] text-slate-500">{{ meta.desc }}</p>
              </div>
            </div>
            <button
              class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              :disabled="saving"
              @click="close"
            >
              <XMarkIcon class="h-5 w-5" />
            </button>
          </div>

          <!-- Body -->
          <div class="flex-1 overflow-y-auto px-6 py-5">
            <!-- Lokasi GPS -->
            <div class="rounded-xl border border-mahir-border p-4">
              <div v-if="locating" class="flex items-center gap-2 text-sm text-slate-500">
                <ArrowPathIcon class="h-5 w-5 animate-spin text-mahir-primary" />
                Mengambil lokasi GPS…
              </div>
              <div v-else-if="locationError" class="space-y-2">
                <div class="flex items-start gap-2 text-[13px] text-rose-700">
                  <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-500" />
                  <span>{{ locationError }}</span>
                </div>
                <button
                  type="button"
                  class="rounded-lg bg-mahir-primary-soft px-3 py-1.5 text-xs font-semibold text-mahir-primary hover:bg-mahir-primary-soft/80"
                  @click="locate"
                >
                  Coba lagi
                </button>
              </div>
              <div v-else-if="position" class="space-y-1">
                <div class="flex items-center gap-1.5 text-[13.5px] font-semibold text-emerald-700">
                  <CheckCircleIcon class="h-4 w-4" /> Lokasi terekam
                </div>
                <p class="text-[12px] text-slate-500">
                  {{ position.latitude.toFixed(6) }}, {{ position.longitude.toFixed(6) }}
                  <span v-if="position.accuracy"> · akurasi ±{{ Math.round(position.accuracy) }} m</span>
                </p>
              </div>
            </div>

            <!-- Lampiran -->
            <div class="mt-4">
              <label class="mb-1 block text-sm font-medium text-slate-700">
                Lampiran
                <span v-if="needAttachment" class="text-rose-500">*</span>
                <span v-else class="text-slate-400">(opsional)</span>
              </label>

              <!-- Kamera menyala -->
              <div v-if="cameraOn" class="space-y-2">
                <video ref="videoEl" autoplay playsinline muted class="h-48 w-full rounded-xl bg-black object-cover"></video>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-mahir-primary px-3 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90"
                    @click="capturePhoto"
                  >
                    <CameraIcon class="h-4 w-4" /> Ambil Foto
                  </button>
                  <button
                    type="button"
                    class="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200"
                    @click="stopCamera"
                  >
                    Tutup
                  </button>
                </div>
              </div>

              <!-- Tombol tambah lampiran -->
              <div v-else class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-mahir-border px-3 py-2 text-sm font-medium text-slate-600 hover:border-mahir-primary hover:text-mahir-primary"
                  @click="startCamera"
                >
                  <CameraIcon class="h-5 w-5" /> Kamera
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-mahir-border px-3 py-2 text-sm font-medium text-slate-600 hover:border-mahir-primary hover:text-mahir-primary"
                  @click="pickGallery"
                >
                  <PaperClipIcon class="h-5 w-5" /> Galeri / Berkas
                </button>
                <input
                  ref="fileInput"
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  class="hidden"
                  @change="onFilePicked"
                />
              </div>
              <p v-if="cameraError" class="mt-1 text-xs text-rose-500">{{ cameraError }}</p>

              <!-- Daftar lampiran terpilih -->
              <div v-if="files.length" class="mt-3 flex flex-wrap gap-2">
                <div
                  v-for="(f, i) in files"
                  :key="i"
                  class="relative h-20 w-20 overflow-hidden rounded-xl border border-mahir-border bg-slate-50"
                >
                  <img v-if="isImage(f)" :src="f.url" alt="Lampiran" class="h-full w-full object-cover" />
                  <div v-else class="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center text-slate-500">
                    <PaperClipIcon class="h-5 w-5" />
                    <span class="line-clamp-2 text-[10px]">{{ f.file.name }}</span>
                  </div>
                  <button
                    type="button"
                    class="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/60 text-white hover:bg-slate-900"
                    @click="removeFile(i)"
                  >
                    <XMarkIcon class="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>

            <!-- Catatan -->
            <div class="mt-4">
              <label class="mb-1 block text-sm font-medium text-slate-700">Catatan <span class="text-slate-400">(opsional)</span></label>
              <textarea
                v-model="note"
                rows="2"
                placeholder="Mis. kondisi di lokasi, keterangan tambahan…"
                class="w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
              ></textarea>
            </div>
          </div>

          <!-- Footer -->
          <div class="flex justify-end gap-2 border-t border-mahir-border px-6 py-4">
            <button
              type="button"
              class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
              :disabled="saving"
              @click="close"
            >
              Batal
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="!canSubmit"
              @click="onSubmit"
            >
              <ArrowPathIcon v-if="saving" class="h-4 w-4 animate-spin" />
              {{ saving ? "Mengirim…" : `Kirim ${meta.label}` }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
