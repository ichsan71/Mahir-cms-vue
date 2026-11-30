import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CHECK_OUT_LEAVE_AT_WORK_HOUR,
  CHECK_IN_LEAVE_AT_WORK_HOUR,
  FIELD_CHECK_IN_LEAVE_AT_WORK_HOUR,
  FIELD_CHECK_OUT_LEAVE_AT_WORK_HOUR,
} from "../graphql/leaveAtWorkHour.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Urutan tahapan izin keluar jam kerja (setelah APPROVED):
// CHECK_OUT → FIELD_CHECK_IN → FIELD_CHECK_OUT → CHECK_IN.
// `requires`: "clock" (butuh needClockIn) | "field" (butuh needFieldVisit).
// `doneKey`: field pada record izin yang menandai tahap ini sudah dilakukan.
export const STEP_ORDER = ["CHECK_OUT", "FIELD_CHECK_IN", "FIELD_CHECK_OUT", "CHECK_IN"];

export const STEP_META = {
  CHECK_OUT: { label: "Check Out", desc: "Keluar kantor", requires: "clock", doneKey: "outLog" },
  FIELD_CHECK_IN: { label: "Check In Lapangan", desc: "Tiba di lokasi tugas", requires: "field", doneKey: "fieldCheckInAt" },
  FIELD_CHECK_OUT: { label: "Check Out Lapangan", desc: "Selesai di lokasi tugas", requires: "field", doneKey: "fieldCheckOutAt" },
  CHECK_IN: { label: "Check In", desc: "Kembali ke kantor", requires: "clock", doneKey: "inLog" },
};

// Tahapan yang BERLAKU untuk suatu izin, sesuai konfigurasi tipe cutinya.
export function applicableSteps(leave) {
  const t = leave?.leaveType;
  if (!t) return [];
  return STEP_ORDER.filter((stage) => {
    const req = STEP_META[stage].requires;
    if (req === "clock") return !!t.needClockIn;
    if (req === "field") return !!t.needFieldVisit;
    return false;
  });
}

// Apakah tahap tertentu sudah dilakukan (outLog/inLog = objek ber-id;
// fieldCheckInAt/fieldCheckOutAt = timestamp string).
export function isStepDone(leave, stage) {
  const key = STEP_META[stage]?.doneKey;
  if (!key) return false;
  const v = leave?.[key];
  if (v == null) return false;
  if (typeof v === "object") return v.id != null;
  return !!v;
}

// Waktu (ISO/timestamp) tahap diselesaikan — untuk ditampilkan di stepper:
// clock (outLog/inLog) → `.timestamp`; lapangan → fieldCheckInAt/fieldCheckOutAt.
export function stepTimestamp(leave, stage) {
  const key = STEP_META[stage]?.doneKey;
  if (!key) return null;
  const v = leave?.[key];
  if (v == null) return null;
  if (typeof v === "object") return v.timestamp ?? v.createdAt ?? null;
  return v;
}

// Tahap AKTIF berikutnya untuk izin: tahap pertama yang belum selesai pada
// urutan yang berlaku. null bila belum APPROVED atau semua tahap sudah selesai.
export function nextStep(leave) {
  if (String(leave?.status ?? "").toUpperCase() !== "APPROVED") return null;
  const steps = applicableSteps(leave);
  for (const stage of steps) {
    if (!isStepDone(leave, stage)) return stage;
  }
  return null;
}

// Apakah URL mengarah ke berkas gambar (abaikan query string).
function isImageUrl(url) {
  const path = String(url || "").split("?")[0];
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(path);
}

// GAMBAR bukti (URL) untuk suatu tahap: lampiran `attachments` yang stage-nya
// cocok (field `file`), ditambah `image` dari log clock (outLog/inLog). Hanya
// berkas gambar (non-gambar seperti PDF diabaikan), didedupe.
export function stepProofs(leave, stage) {
  const urls = [];
  for (const a of leave?.attachments ?? []) {
    if (a?.stage === stage && a?.file && isImageUrl(a.file)) urls.push(a.file);
  }
  if (stage === "CHECK_OUT" && leave?.outLog?.image) urls.push(leave.outLog.image);
  if (stage === "CHECK_IN" && leave?.inLog?.image) urls.push(leave.inLog.image);
  return [...new Set(urls)];
}

// Daftar tahap + status selesai + waktu + bukti, untuk ditampilkan sebagai stepper.
export function stepsProgress(leave) {
  const active = nextStep(leave);
  return applicableSteps(leave).map((stage) => ({
    stage,
    ...STEP_META[stage],
    done: isStepDone(leave, stage),
    at: stepTimestamp(leave, stage),
    active: active === stage,
    proofs: stepProofs(leave, stage),
  }));
}

// Layer mutasi tahapan. `runStep(stage, id, payload)` memilih mutation sesuai
// tahap. `payload`: { latitude, longitude, image, attachments, note }.
export function useLeaveAtWorkHourSteps() {
  const toast = useToastStore();
  const loading = ref(false);

  const { mutate: checkOutMut } = useMutation(CHECK_OUT_LEAVE_AT_WORK_HOUR);
  const { mutate: fieldCheckInMut } = useMutation(FIELD_CHECK_IN_LEAVE_AT_WORK_HOUR);
  const { mutate: fieldCheckOutMut } = useMutation(FIELD_CHECK_OUT_LEAVE_AT_WORK_HOUR);
  const { mutate: checkInMut } = useMutation(CHECK_IN_LEAVE_AT_WORK_HOUR);

  const MUT = {
    CHECK_OUT: checkOutMut,
    FIELD_CHECK_IN: fieldCheckInMut,
    FIELD_CHECK_OUT: fieldCheckOutMut,
    CHECK_IN: checkInMut,
  };
  const DATA_KEY = {
    CHECK_OUT: "checkOutLeaveAtWorkHour",
    FIELD_CHECK_IN: "fieldCheckInLeaveAtWorkHour",
    FIELD_CHECK_OUT: "fieldCheckOutLeaveAtWorkHour",
    CHECK_IN: "checkInLeaveAtWorkHour",
  };

  async function runStep(stage, id, { latitude, longitude, image = null, attachments = [], note = "" } = {}) {
    const mutate = MUT[stage];
    if (!mutate) return null;
    loading.value = true;
    try {
      const input = {
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        image: image || null,
        attachments: attachments?.length ? attachments : null,
        note: note?.trim() || null,
      };
      const res = await mutate({ id: Number(id), input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const updated = res?.data?.[DATA_KEY[stage]]?.data;
      if (!updated) throw new Error("Gagal menyimpan tahapan");
      toast.success(`${STEP_META[stage].label} berhasil`);
      return updated;
    } catch (e) {
      toast.error(cleanMessage(e) || `Gagal melakukan ${STEP_META[stage].label}. Coba lagi.`);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { runStep, loading };
}
