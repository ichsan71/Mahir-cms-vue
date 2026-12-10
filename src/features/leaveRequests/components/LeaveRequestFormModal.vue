<script setup>
// Form ajukan cuti — kontrak LeaveInput. Hanya mode tambah (createLeave).
// Status selalu "DRAFT" (tidak dipilih user); karyawan = akun login (read-only).
import { ref, computed, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import LeaveDateRangeCalendar from "./LeaveDateRangeCalendar.vue";
import { useWorkCalendar } from "../composables/useWorkCalendar";
import { useLeaveTypeSearch } from "@/features/leaveTypes/composables/useLeaveTypeSearch";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { formatDate } from "@/shared/utils/format";
import { validateFile, ATTACHMENT_MIME, ATTACHMENT_ACCEPT, ATTACHMENT_HINT, MB } from "@/shared/utils/validateUpload";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const auth = useAuthStore();

// Selector tipe cuti.
// Modal cuti biasa: sembunyikan tipe "izin di jam kerja" — penandanya
// `needFieldVisit` true (needClockIn tidak dipakai sbg pembeda karena bernilai
// true di hampir semua tipe). Tipe ber-needFieldVisit dipakai di menu Izin di
// Jam Kerja, bukan di sini.
const { options: leaveTypeOptions, loading: leaveTypeLoading, setSearch: setLeaveTypeSearch } = useLeaveTypeSearch({
  pageSize: 50,
  filter: (t) => !t.needFieldVisit,
});
const leaveTypeSelected = ref(null);

// Pilihan separuh hari (LeaveHalfDayChoices: BEFORE_BREAK / AFTER_BREAK) dari enum backend.
const { options: halfDayOptions } = useEnumChoices("LEAVE_HALF_DAY");

const blank = () => ({
  leaveTypeId: "",
  startDate: "",
  endDate: "",
  reason: "",
  halfDay: "", // "" = sehari penuh / tidak dispesifikasikan
});

const form = ref(blank());
const attachment = ref(null); // File object (opsional)
const attachmentError = ref("");
const fileInput = ref(null);
// Pesan galat per field (validasi klien — SearchableSelect/datepicker bukan input native).
const errors = ref({});

// Tipe cuti terpilih (objek, utk baca `rules`). SearchableSelect hanya mengirim
// id, jadi dicari dari daftar opsi; disimpan agar bertahan walau daftar berubah.
const selectedType = ref(null);
watch(
  [() => form.value.leaveTypeId, leaveTypeOptions],
  ([id, opts]) => {
    if (!id) {
      selectedType.value = null;
      return;
    }
    const found = (opts || []).find((t) => String(t.id) === String(id));
    if (found) selectedType.value = found;
  },
  { immediate: true },
);

// Aturan cuti mengizinkan setengah hari bila ADA rule dgn allowHalfDay true →
// tiap hari dihitung 0,5 (otomatis, tanpa pilihan manual).
const allowHalfDay = computed(() => (selectedType.value?.rules ?? []).some((r) => r.allowHalfDay));

// Separuh hari hanya relevan utk tipe cuti setengah hari, dan pilihannya pasti
// salah satu dari dua (sebelum/sesudah istirahat) — jadi default ke opsi pertama.
// Dikosongkan kembali bila tipe cuti tak mengizinkan separuh hari.
watch(
  [allowHalfDay, halfDayOptions],
  ([ok, opts]) => {
    if (!ok) form.value.halfDay = "";
    else if (!form.value.halfDay && opts?.length) form.value.halfDay = opts[0].value;
  },
  { immediate: true },
);

function fillForm() {
  form.value = blank();
  attachment.value = null;
  attachmentError.value = "";
  if (fileInput.value) fileInput.value.value = "";
  leaveTypeSelected.value = null;
  selectedType.value = null;
  errors.value = {};
}

watch(() => props.open, (open) => open && fillForm());

// --- Kalender berbasis pola kerja ---
// Rentang bulan yang tampil di kalender (dari event view-change) — dipakai untuk
// menentukan rentang data hari libur yang perlu dimuat.
const viewRange = ref({ start: "", end: "" });
function onViewChange(r) {
  viewRange.value = r || { start: "", end: "" };
}

// Rentang data libur = gabungan bulan yang tampil + rentang tanggal terpilih
// (kunci "YYYY-MM-DD" bisa dibandingkan secara leksikografis).
const holidayRange = computed(() => {
  const starts = [viewRange.value.start, form.value.startDate].filter(Boolean).sort();
  const ends = [viewRange.value.end, form.value.endDate, form.value.startDate].filter(Boolean).sort();
  if (!starts.length || !ends.length) return { start: "", end: "" };
  return { start: starts[0], end: ends[ends.length - 1] };
});

const { isWorkingDay, isHoliday, holidayOn, countWorkingDays, hasWorkPattern, loading: calLoading } =
  useWorkCalendar(holidayRange, computed(() => props.open));

// Total hari = jumlah HARI KERJA dalam rentang (akhir pekan menurut pola kerja &
// hari libur/tanggal merah tidak dihitung). Bila tipe cuti mengizinkan setengah
// hari, tiap hari kerja dihitung 0,5. Reaktif thd data pola kerja & libur yang
// dibaca di dalam countWorkingDays.
const totalDays = computed(() => {
  if (!form.value.startDate) return 0;
  const n = countWorkingDays(form.value.startDate, form.value.endDate || form.value.startDate);
  return allowHalfDay.value ? n * 0.5 : n;
});

// Tampilan tanggal terpilih (kosong → placeholder).
const fmt = (d) => (d ? formatDate(d) : "");

function onFileChange(e) {
  attachmentError.value = "";
  const file = e.target.files?.[0] ?? null;
  if (file) {
    const { ok, error } = validateFile(file, { allow: ATTACHMENT_MIME, maxBytes: 10 * MB });
    if (!ok) {
      attachmentError.value = error;
      attachment.value = null;
      if (fileInput.value) fileInput.value.value = "";
      return;
    }
  }
  attachment.value = file;
}

// Validasi field wajib sebelum submit.
function validate() {
  const f = form.value;
  const next = {};
  if (!auth.employee?.id) next.employee = "Data karyawan akun tidak ditemukan.";
  if (!f.leaveTypeId) next.leaveTypeId = "Tipe cuti wajib dipilih.";
  if (!f.startDate) next.startDate = "Tanggal mulai wajib diisi.";
  if (!f.endDate) next.endDate = "Tanggal selesai wajib diisi.";
  if (f.startDate && f.endDate && new Date(f.endDate) < new Date(f.startDate)) {
    next.endDate = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  }
  if (f.startDate && !next.endDate && totalDays.value <= 0) {
    next.totalDays = "Rentang yang dipilih tidak memuat hari kerja (hanya akhir pekan/libur).";
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

// `send` = true → setelah disimpan, langsung dikirim ke persetujuan (status jadi
// PENDING via submit terpisah di handler induk). false → simpan sebagai draf saja.
function onSubmit(send) {
  if (!validate()) return;
  const f = form.value;
  const input = {
    // Karyawan = akun login (read-only).
    employeeId: auth.employee?.id ?? null,
    leaveTypeId: f.leaveTypeId || null,
    startDate: f.startDate || null,
    endDate: f.endDate || null,
    totalDays: totalDays.value > 0 ? totalDays.value : null,
    // Separuh hari hanya relevan bila tipe cuti mengizinkannya.
    halfDay: allowHalfDay.value ? f.halfDay || null : null,
    reason: f.reason?.trim() || null,
    // Status selalu draft saat pengajuan dibuat; pengiriman lewat submit terpisah.
    status: "DRAFT",
    attachment: attachment.value || null,
  };
  emit("save", { input, send: !!send });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const readonlyCls =
  "w-full cursor-not-allowed rounded-lg border border-mahir-border bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Ajukan Cuti"
    size="lg"
    :loading="saving"
    submit-text="Simpan & Kirim"
    secondary-text="Simpan Draf"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit(true)"
    @secondary="onSubmit(false)"
  >
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div>
        <label :class="labelCls">Karyawan</label>
        <input :value="auth.employee?.fullName || '—'" type="text" readonly :class="readonlyCls" />
        <p v-if="errors.employee" class="mt-1 text-xs text-rose-500">{{ errors.employee }}</p>
      </div>
      <div>
        <label :class="labelCls">Tipe Cuti *</label>
        <SearchableSelect
          v-model="form.leaveTypeId"
          :selected="leaveTypeSelected"
          :options="leaveTypeOptions"
          :loading="leaveTypeLoading"
          placeholder="Pilih tipe cuti"
          search-placeholder="Cari tipe cuti…"
          @search="setLeaveTypeSearch"
        />
        <p v-if="errors.leaveTypeId" class="mt-1 text-xs text-rose-500">{{ errors.leaveTypeId }}</p>
      </div>

      <!-- Pemilih rentang tanggal berbasis pola kerja -->
      <div class="md:col-span-2">
        <label :class="labelCls">Rentang Tanggal Cuti *</label>
        <LeaveDateRangeCalendar
          :start="form.startDate"
          :end="form.endDate"
          :is-working-day="isWorkingDay"
          :is-holiday="isHoliday"
          :holiday-on="holidayOn"
          :loading="calLoading"
          @update:start="form.startDate = $event"
          @update:end="form.endDate = $event"
          @view-change="onViewChange"
        />
        <p class="mt-1.5 text-xs text-slate-400">
          Klik tanggal mulai lalu tanggal selesai. Akhir pekan & hari libur tidak dihitung sebagai hari cuti.
          <span v-if="!hasWorkPattern && !calLoading">(Pola kerja belum diatur — memakai Senin–Jumat.)</span>
        </p>
        <p v-if="errors.startDate" class="mt-1 text-xs text-rose-500">{{ errors.startDate }}</p>
        <p v-else-if="errors.endDate" class="mt-1 text-xs text-rose-500">{{ errors.endDate }}</p>
      </div>

      <div>
        <label :class="labelCls">Tanggal Mulai</label>
        <input :value="fmt(form.startDate)" type="text" readonly :class="readonlyCls" placeholder="Pilih di kalender" />
      </div>
      <div>
        <label :class="labelCls">Tanggal Selesai</label>
        <input :value="fmt(form.endDate)" type="text" readonly :class="readonlyCls" placeholder="Pilih di kalender" />
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Total Hari (hari kerja)</label>
        <input :value="totalDays" type="text" readonly :class="readonlyCls" placeholder="Otomatis dari kalender" />
        <p v-if="allowHalfDay" class="mt-1 text-xs text-slate-400">
          Tipe cuti ini dihitung setengah hari (0,5 per hari kerja).
        </p>
        <p v-if="errors.totalDays" class="mt-1 text-xs text-rose-500">{{ errors.totalDays }}</p>
      </div>

      <!-- Separuh hari: sebelum/sesudah jam istirahat (hanya utk tipe cuti setengah hari) -->
      <div v-if="allowHalfDay" class="md:col-span-2">
        <label :class="labelCls">Separuh Hari *</label>
        <select v-model="form.halfDay" :class="fieldCls">
          <option v-for="o in halfDayOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <p class="mt-1 text-xs text-slate-400">
          Pilih bagian hari: sebelum atau sesudah jam istirahat.
        </p>
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Alasan</label>
        <textarea v-model="form.reason" rows="3" :class="fieldCls" placeholder="Alasan pengajuan cuti"></textarea>
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Lampiran</label>
        <input
          ref="fileInput"
          type="file"
          :accept="ATTACHMENT_ACCEPT"
          class="block w-full text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-mahir-primary-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-mahir-primary hover:file:bg-mahir-primary-soft/80"
          @change="onFileChange"
        />
        <p v-if="attachmentError" class="mt-1 text-xs text-rose-500">{{ attachmentError }}</p>
        <p v-else class="mt-1 text-xs text-slate-400">Opsional — {{ ATTACHMENT_HINT }}. Maks. 10 MB.</p>
      </div>
    </div>
  </BaseModal>
</template>

