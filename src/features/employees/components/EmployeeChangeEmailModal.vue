<script setup>
// Form ubah email akun karyawan OLEH ADMIN. Menampilkan email saat ini
// (read-only) lalu meminta email baru. Validasi di sisi klien (terisi, format
// email valid, dan berbeda dari email lama) sebelum meneruskan { newEmail } ke
// parent lewat event "submit". Tak meminta password — berbeda dari ubah email
// self-service (changeEmail).
import { ref, watch } from "vue";
import { EnvelopeIcon } from "@heroicons/vue/24/outline";
import BaseModal from "@/shared/components/BaseModal.vue";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  // Email akun saat ini (ditampilkan read-only sebagai pembanding).
  currentEmail: { type: String, default: "" },
});

const emit = defineEmits(["update:open", "submit"]);

const newEmail = ref("");
const formError = ref("");

// Reset isian & error setiap kali modal dibuka.
watch(
  () => props.open,
  (open) => {
    if (open) {
      newEmail.value = "";
      formError.value = "";
    }
  },
);

// Validasi format email sederhana (cukup untuk sisi klien; backend tetap final).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function onSubmit() {
  const email = newEmail.value.trim();
  formError.value = "";

  if (!email) {
    formError.value = "Email baru wajib diisi.";
    return;
  }
  if (!EMAIL_RE.test(email)) {
    formError.value = "Format email tidak valid.";
    return;
  }
  if (email.toLowerCase() === (props.currentEmail || "").trim().toLowerCase()) {
    formError.value = "Email baru harus berbeda dari email saat ini.";
    return;
  }

  emit("submit", { newEmail: email });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Ubah Email Karyawan"
    size="md"
    :loading="saving"
    submit-text="Ubah Email"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="space-y-4">
      <p class="flex items-start gap-2 rounded-xl border border-mahir-info-soft bg-mahir-info-soft/40 px-3.5 py-2.5 text-[12.5px] text-slate-600">
        <EnvelopeIcon class="mt-0.5 h-4 w-4 flex-shrink-0 text-mahir-info" />
        <span>
          Email ini dipakai karyawan untuk masuk ke sistem dan menerima
          pemberitahuan. Pastikan alamat baru benar dan aktif.
        </span>
      </p>

      <div>
        <label :class="labelCls">Email Saat Ini</label>
        <input
          :value="currentEmail || '—'"
          type="text"
          disabled
          :class="[fieldCls, 'cursor-not-allowed bg-slate-50 text-slate-500']"
        />
      </div>

      <div>
        <label :class="labelCls">Email Baru *</label>
        <input
          v-model="newEmail"
          type="email"
          autocomplete="off"
          placeholder="nama@perusahaan.com"
          :class="fieldCls"
        />
      </div>

      <p v-if="formError" class="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
        {{ formError }}
      </p>
    </div>
  </BaseModal>
</template>
