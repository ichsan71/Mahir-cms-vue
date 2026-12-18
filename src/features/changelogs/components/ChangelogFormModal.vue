<script setup>
// Form tambah/ubah changelog — kontrak ChangeLogInput.
// Mode ditentukan dari prop `changelog` (null = tambah, objek = ubah).
// appName selalu dikunci ke aplikasi MAHIR (tidak bisa diganti di form).
import { ref, computed, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import { useChangeLogChoices } from "../composables/useChangeLogChoices";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { useMahirAppName } from "../composables/useMahirAppName";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  // Changelog yang sedang diedit (baris dari list; null = mode tambah).
  changelog: { type: Object, default: null },
});

const emit = defineEmits(["update:open", "save"]);

const auth = useAuthStore();
const isEdit = computed(() => !!props.changelog?.id);

const { appName, appLabel } = useMahirAppName();
const { options: changeTypeOptions, loading: changeTypeLoading } = useChangeLogChoices("CHANGE_TYPE");
const { options: platformOptions, loading: platformLoading } = useChangeLogChoices("PLATFORM");

const blank = () => ({
  title: "",
  description: "",
  changeType: "",
  platform: "",
  version: "",
  minVersion: "",
  reference: "",
  authorName: "",
});
const form = ref(blank());
const errors = ref({});

function fillForm() {
  errors.value = {};
  const c = props.changelog;
  if (c) {
    form.value = {
      title: c.title || "",
      description: c.description || "",
      changeType: c.changeType || "",
      platform: c.platform || "",
      version: c.version || "",
      minVersion: c.minVersion || "",
      reference: c.reference || "",
      authorName: c.authorName || "",
    };
  } else {
    // Default penulis = nama pengguna yang login.
    form.value = { ...blank(), authorName: auth.displayName === "Pengguna" ? "" : auth.displayName };
  }
}

watch(
  () => props.open,
  (open) => open && fillForm(),
);

function validate() {
  const next = {};
  if (!form.value.title.trim()) next.title = "Judul wajib diisi.";
  if (!form.value.description.trim()) next.description = "Deskripsi wajib diisi.";
  errors.value = next;
  return Object.keys(next).length === 0;
}

const orNull = (v) => (v && String(v).trim()) || null;

function onSubmit() {
  if (!validate()) return;
  const f = form.value;
  const input = {
    title: f.title.trim(),
    description: f.description.trim(),
    changeType: orNull(f.changeType),
    platform: orNull(f.platform),
    appName: appName.value,
    version: orNull(f.version),
    minVersion: orNull(f.minVersion),
    reference: orNull(f.reference),
    authorName: orNull(f.authorName),
  };
  emit("save", { input, id: props.changelog?.id ?? null });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    :title="isEdit ? 'Ubah Changelog' : 'Tambah Changelog'"
    size="lg"
    :loading="saving"
    :submit-text="isEdit ? 'Simpan Perubahan' : 'Tambah'"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="sm:col-span-2">
        <label :class="labelCls">Judul *</label>
        <input v-model="form.title" type="text" :class="fieldCls" placeholder="mis. Perbaikan pengajuan cuti" />
        <p v-if="errors.title" class="mt-1 text-xs text-rose-500">{{ errors.title }}</p>
      </div>

      <div class="sm:col-span-2">
        <label :class="labelCls">Deskripsi *</label>
        <textarea
          v-model="form.description"
          rows="5"
          :class="fieldCls"
          placeholder="Rincian perubahan, satu poin per baris"
        />
        <p v-if="errors.description" class="mt-1 text-xs text-rose-500">{{ errors.description }}</p>
      </div>

      <div>
        <label :class="labelCls">Aplikasi</label>
        <input :value="appLabel" type="text" disabled :class="[fieldCls, 'bg-slate-50 text-slate-500']" />
      </div>

      <div>
        <label :class="labelCls">Tipe Perubahan</label>
        <select v-model="form.changeType" :disabled="changeTypeLoading" :class="fieldCls">
          <option value="">— Pilih tipe —</option>
          <option v-for="o in changeTypeOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">Platform</label>
        <select v-model="form.platform" :disabled="platformLoading" :class="fieldCls">
          <option value="">— Pilih platform —</option>
          <option v-for="o in platformOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">Penulis</label>
        <input v-model="form.authorName" type="text" :class="fieldCls" />
      </div>

      <div>
        <label :class="labelCls">Versi</label>
        <input v-model="form.version" type="text" :class="fieldCls" placeholder="mis. 1.4.0" />
      </div>

      <div>
        <label :class="labelCls">Versi Minimum</label>
        <input v-model="form.minVersion" type="text" :class="fieldCls" placeholder="mis. 1.2.0" />
      </div>

      <div class="sm:col-span-2">
        <label :class="labelCls">Referensi</label>
        <input v-model="form.reference" type="text" :class="fieldCls" placeholder="mis. nomor tiket / tautan PR" />
      </div>
    </div>
  </BaseModal>
</template>
