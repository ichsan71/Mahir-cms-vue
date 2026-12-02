<script setup>
// Halaman "Ubah Massal Karyawan" (route tersendiri, bukan modal). Satu pemilih
// karyawan bersama di atas, lalu sidebar berisi SECTION (Data Karyawan, Hak
// Akses, …) — tiap section punya bulk update sendiri & menerapkan aksi ke
// karyawan terpilih. Dibuka dari tombol "Ubah Massal" di /karyawan.
import { ref, computed, watch, markRaw } from "vue";
import { useRouter } from "vue-router";
import {
  ArrowLeftIcon,
  UserIcon,
  ShieldCheckIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  IdentificationIcon,
  DocumentTextIcon,
  LifebuoyIcon,
  UsersIcon,
} from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import { useEmployeeBulkSearch } from "../composables/useEmployeeBulkSearch";
import BulkEmployeeFieldsSection from "../components/bulk/BulkEmployeeFieldsSection.vue";
import BulkAccessSection from "../components/bulk/BulkAccessSection.vue";
import BulkSalarySection from "../components/bulk/BulkSalarySection.vue";
import BulkBankAccountSection from "../components/bulk/BulkBankAccountSection.vue";
import BulkBpjsSection from "../components/bulk/BulkBpjsSection.vue";
import BulkTaxInfoSection from "../components/bulk/BulkTaxInfoSection.vue";
import BulkEmergencyContactSection from "../components/bulk/BulkEmergencyContactSection.vue";
import BulkFamilyMemberSection from "../components/bulk/BulkFamilyMemberSection.vue";

const router = useRouter();
const auth = useAuthStore();

// ── Pemilih karyawan bersama ────────────────────────────────────────────────
const { options, accounts, loading, setSearch } = useEmployeeBulkSearch();
const knownAccounts = ref({});
watch(accounts, (list) => {
  for (const a of list) knownAccounts.value[a.id] = a;
});
const pickedIds = ref([]);
const pickedAccounts = computed(() =>
  pickedIds.value.map(
    (id) => knownAccounts.value[id] ?? { id, name: `#${id}`, userId: null, groups: [], isActive: false },
  ),
);
const pickedEmployees = computed(() => pickedAccounts.value.map((a) => ({ id: a.id, name: a.name })));

// ── Daftar section (gated per permission) ───────────────────────────────────
const SECTIONS = computed(() =>
  [
    {
      key: "fields",
      label: "Data Karyawan",
      desc: "Profil & kepegawaian",
      icon: markRaw(UserIcon),
      comp: markRaw(BulkEmployeeFieldsSection),
      allowed: auth.can(PERM.BULK_UPDATE),
    },
    {
      key: "access",
      label: "Hak Akses",
      desc: "Role pengguna",
      icon: markRaw(ShieldCheckIcon),
      comp: markRaw(BulkAccessSection),
      allowed: auth.can(PERM.GROUP_SET_BULK),
    },
    {
      key: "salary",
      label: "Struktur Gaji",
      desc: "Buat gaji baru",
      icon: markRaw(BanknotesIcon),
      comp: markRaw(BulkSalarySection),
      allowed: auth.can(PERM.SALARY_CREATE_BULK),
    },
    {
      key: "bank",
      label: "Rekening Bank",
      desc: "Rekening per karyawan",
      icon: markRaw(BuildingLibraryIcon),
      comp: markRaw(BulkBankAccountSection),
      allowed: auth.can(PERM.BANK_CREATE_BULK) || auth.can(PERM.BANK_UPDATE_BULK),
    },
    {
      key: "bpjs",
      label: "BPJS",
      desc: "Kesehatan & Ketenagakerjaan",
      icon: markRaw(IdentificationIcon),
      comp: markRaw(BulkBpjsSection),
      allowed: auth.can(PERM.BPJS_CREATE_BULK) || auth.can(PERM.BPJS_UPDATE_BULK),
    },
    {
      key: "tax",
      label: "Pajak",
      desc: "NPWP & status PTKP",
      icon: markRaw(DocumentTextIcon),
      comp: markRaw(BulkTaxInfoSection),
      allowed: auth.can(PERM.TAX_CREATE_BULK) || auth.can(PERM.TAX_UPDATE_BULK),
    },
    {
      key: "emergency",
      label: "Kontak Darurat",
      desc: "Kontak per karyawan",
      icon: markRaw(LifebuoyIcon),
      comp: markRaw(BulkEmergencyContactSection),
      allowed: auth.can(PERM.EMERGENCY_CREATE_BULK) || auth.can(PERM.EMERGENCY_UPDATE_BULK),
    },
    {
      key: "family",
      label: "Keluarga",
      desc: "Anggota per karyawan",
      icon: markRaw(UsersIcon),
      comp: markRaw(BulkFamilyMemberSection),
      allowed: auth.can(PERM.FAMILY_CREATE_BULK) || auth.can(PERM.FAMILY_UPDATE_BULK),
    },
  ].filter((s) => s.allowed),
);

const activeKey = ref(SECTIONS.value[0]?.key ?? "fields");
const activeSection = computed(
  () => SECTIONS.value.find((s) => s.key === activeKey.value) ?? SECTIONS.value[0],
);

function goBack() {
  router.push({ name: "karyawan" });
}
</script>

<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div class="flex items-start gap-3">
        <button
          type="button"
          class="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-mahir-border text-slate-500 hover:bg-slate-50"
          title="Kembali ke daftar karyawan"
          @click="goBack"
        >
          <ArrowLeftIcon class="h-5 w-5" />
        </button>
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Ubah Massal Karyawan</h1>
          <p class="text-sm text-mahir-muted">Ubah data banyak karyawan sekaligus — pilih karyawan, lalu pilih jenis perubahan.</p>
        </div>
      </div>
    </div>

    <!-- Pemilih karyawan bersama -->
    <div class="mb-5 rounded-2xl border border-mahir-border bg-white p-5">
      <label class="mb-1 block text-sm font-medium text-slate-700">
        Pilih karyawan <span class="text-rose-500">*</span>
      </label>
      <SearchableSelect
        v-model="pickedIds"
        :selected="pickedEmployees"
        :options="options"
        :loading="loading"
        multiple
        placeholder="Pilih karyawan…"
        search-placeholder="Cari nama karyawan…"
        @search="setSearch"
      />
      <p class="mt-1 text-xs text-slate-400">{{ pickedIds.length }} karyawan dipilih — berlaku untuk semua jenis perubahan di bawah.</p>
    </div>

    <!-- Sidebar section + konten -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-[220px_1fr]">
      <!-- Sidebar -->
      <nav class="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        <button
          v-for="s in SECTIONS"
          :key="s.key"
          type="button"
          class="flex flex-none items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition"
          :class="activeKey === s.key
            ? 'border-mahir-primary bg-mahir-primary-soft/40'
            : 'border-mahir-border bg-white hover:bg-slate-50'"
          @click="activeKey = s.key"
        >
          <span
            class="flex h-9 w-9 flex-none items-center justify-center rounded-lg"
            :class="activeKey === s.key ? 'bg-mahir-primary text-white' : 'bg-slate-100 text-slate-500'"
          >
            <component :is="s.icon" class="h-5 w-5" />
          </span>
          <span class="min-w-0">
            <span class="block text-[13.5px] font-semibold text-slate-800">{{ s.label }}</span>
            <span class="block text-[11.5px] text-slate-400">{{ s.desc }}</span>
          </span>
        </button>
      </nav>

      <!-- Konten section aktif -->
      <div class="min-w-0 rounded-2xl border border-mahir-border bg-white p-6">
        <keep-alive>
          <component
            :is="activeSection.comp"
            v-if="activeSection"
            :key="activeSection.key"
            :picked="pickedAccounts"
          />
        </keep-alive>
      </div>
    </div>
  </div>
</template>
