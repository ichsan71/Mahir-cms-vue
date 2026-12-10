<script setup>
// Form ajukan lembur — kontrak OvertimeInput. Hanya mode tambah (createOvertime).
// Karyawan = akun login (read-only). Status awal DRAFT; kirim via submit terpisah.
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import { VueDatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { validateFile, ATTACHMENT_MIME, ATTACHMENT_ACCEPT, ATTACHMENT_HINT, MB } from "@/shared/utils/validateUpload";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const auth = useAuthStore();

const blank = () => ({
  date: "",
  startTime: null,
  endTime: null,
  reason: "",
});

const form = ref(blank());
const attachment = ref(null); // File object (opsional)
const attachmentError = ref("");
const fileInput = ref(null);
const errors = ref({});

function fillForm() {
  form.value = blank();
  attachment.value = null;
  attachmentError.value = "";
  if (fileInput.value) fileInput.value.value = "";
  errors.value = {};
}

watch(() => props.open, (open) => open && fillForm());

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

// Validasi field wajib sebelum submit (reason wajib di kontrak backend).
function validate() {
  const f = form.value;
  const next = {};
  if (!auth.employee?.id) next.employee = "Data karyawan akun tidak ditemukan.";
  if (!f.date) next.date = "Tanggal lembur wajib diisi.";
  if (!f.startTime) next.startTime = "Jam mulai wajib diisi.";
  if (!f.endTime) next.endTime = "Jam selesai wajib diisi.";
  if (!f.reason?.trim()) next.reason = "Alasan wajib diisi.";
  errors.value = next;
  return Object.keys(next).length === 0;
}

// VueDatePicker time-picker menghasilkan "HH:mm"; backend mengharapkan "HH:mm:ss".
// Tambahkan ":00" bila detik belum ada; kosong → null.
function toHHMMSS(t) {
  if (!t) return null;
  return String(t).length === 5 ? `${t}:00` : t;
}

// `send` = true → setelah disimpan, langsung dikirim ke persetujuan (via submit
// terpisah di handler induk). false → simpan sebagai draf saja.
function onSubmit(send) {
  if (!validate()) return;
  const f = form.value;
  const input = {
    // Karyawan = akun login (read-only).
    employeeId: auth.employee?.id ?? null,
    date: f.date || null,
    startTime: toHHMMSS(f.startTime),
    endTime: toHHMMSS(f.endTime),
    reason: f.reason?.trim() || null,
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
    title="Ajukan Lembur"
    size="lg"
    :loading="saving"
    submit-text="Simpan & Kirim"
    secondary-text="Simpan Draf"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit(true)"
    @secondary="onSubmit(false)"
  >
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div class="md:col-span-2">
        <label :class="labelCls">Karyawan</label>
        <input :value="auth.employee?.fullName || '—'" type="text" readonly :class="readonlyCls" />
        <p v-if="errors.employee" class="mt-1 text-xs text-rose-500">{{ errors.employee }}</p>
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Tanggal Lembur *</label>
        <input v-model="form.date" type="date" :class="fieldCls" />
        <p v-if="errors.date" class="mt-1 text-xs text-rose-500">{{ errors.date }}</p>
      </div>

      <div>
        <label :class="labelCls">Jam Mulai *</label>
        <VueDatePicker
          v-model="form.startTime"
          time-picker
          :is-24="true"
          model-type="HH:mm"
          format="HH:mm"
          placeholder="--:-- (24 jam)"
          auto-apply
        />
        <p v-if="errors.startTime" class="mt-1 text-xs text-rose-500">{{ errors.startTime }}</p>
      </div>
      <div>
        <label :class="labelCls">Jam Selesai *</label>
        <VueDatePicker
          v-model="form.endTime"
          time-picker
          :is-24="true"
          model-type="HH:mm"
          format="HH:mm"
          placeholder="--:-- (24 jam)"
          auto-apply
        />
        <p v-if="errors.endTime" class="mt-1 text-xs text-rose-500">{{ errors.endTime }}</p>
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Alasan *</label>
        <textarea v-model="form.reason" rows="3" :class="fieldCls" placeholder="Alasan / uraian pekerjaan lembur"></textarea>
        <p v-if="errors.reason" class="mt-1 text-xs text-rose-500">{{ errors.reason }}</p>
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
