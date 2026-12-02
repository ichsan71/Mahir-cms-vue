<script setup>
// Modal "Ubah Email Massal": mengubah email BANYAK akun karyawan sekaligus via
// adminChangeEmailBulk. Alur: pilih beberapa karyawan → "Tambah ke daftar"
// menambahkan satu baris per karyawan (menampilkan email saat ini) → isi email
// baru tiap baris → "Simpan Semua" mengirim seluruh baris dalam satu permintaan.
// Opsional: email tujuan ringkasan hasil (backend memproses async).
import { ref, computed, watch } from "vue";
import {
  XMarkIcon,
  PlusIcon,
  TrashIcon,
  ArrowPathIcon,
  EnvelopeIcon,
} from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useEmployeeAccountSearch } from "../composables/useEmployeeAccountSearch";
import { useBulkChangeEmail } from "../composables/useBulkChangeEmail";
import { useToastStore } from "@/stores/toast.store";

const props = defineProps({
  open: { type: Boolean, default: false },
});
const emit = defineEmits(["update:open", "changed"]);

const toast = useToastStore();
const { changeBulk, submitting } = useBulkChangeEmail();

// ── Pemilih karyawan ────────────────────────────────────────────────────────
const { options, accounts, loading, setSearch } = useEmployeeAccountSearch();

// Akumulasi info akun per id karyawan agar yang sudah dipilih tetap dikenali
// meski daftar opsi berubah saat mengetik pencarian.
const knownAccounts = ref({});
watch(accounts, (list) => {
  for (const a of list) knownAccounts.value[a.id] = a;
});

const pickedIds = ref([]);
const pickedEmployees = computed(() =>
  pickedIds.value.map((id) => ({ id, name: knownAccounts.value[id]?.name ?? `#${id}` })),
);

// ── Daftar baris yang akan diubah ───────────────────────────────────────────
// Tiap baris: { key, employeeId, userId, name, currentEmail, newEmail }.
const rows = ref([]);
let rowSeq = 0;

const notifyEmail = ref("");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function addRows() {
  if (!pickedIds.value.length) {
    toast.error("Pilih minimal satu karyawan dulu.");
    return;
  }
  let added = 0;
  let noAccount = 0;
  let dup = 0;
  for (const id of pickedIds.value) {
    const acc = knownAccounts.value[id];
    // Lewati karyawan tanpa akun user (tak bisa diubah emailnya).
    if (!acc?.userId) {
      noAccount += 1;
      continue;
    }
    if (rows.value.some((r) => String(r.userId) === String(acc.userId))) {
      dup += 1;
      continue;
    }
    rows.value.push({
      key: ++rowSeq,
      employeeId: acc.id,
      userId: acc.userId,
      name: acc.name,
      currentEmail: acc.email,
      newEmail: "",
    });
    added += 1;
  }
  if (added) toast.success(`${added} karyawan ditambahkan.`);
  if (dup) toast.error(`${dup} karyawan dilewati (sudah ada di daftar).`);
  if (noAccount) toast.error(`${noAccount} karyawan dilewati (belum punya akun user).`);

  pickedIds.value = [];
}

function removeRow(key) {
  rows.value = rows.value.filter((r) => r.key !== key);
}

function clearAll() {
  rows.value = [];
}

// Status validitas per baris: email baru terisi, format valid, & beda dari lama.
function rowError(r) {
  const email = r.newEmail.trim();
  if (!email) return "Email baru wajib diisi";
  if (!EMAIL_RE.test(email)) return "Format email tidak valid";
  if (email.toLowerCase() === (r.currentEmail || "").trim().toLowerCase())
    return "Sama dengan email lama";
  return "";
}

const invalidCount = computed(() => rows.value.filter((r) => rowError(r)).length);
const canSubmit = computed(
  () => !submitting.value && rows.value.length > 0 && invalidCount.value === 0,
);

watch(
  () => props.open,
  (open) => {
    if (open) {
      rows.value = [];
      pickedIds.value = [];
      notifyEmail.value = "";
    }
  },
);

function close() {
  if (submitting.value) return;
  emit("update:open", false);
}

async function submit() {
  if (!canSubmit.value) return;
  const items = rows.value.map((r) => ({
    userId: r.userId,
    newEmail: r.newEmail.trim(),
  }));
  const result = await changeBulk({ items, notifyEmail: notifyEmail.value });
  if (result) {
    emit("changed", result);
    emit("update:open", false);
  }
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
        <div class="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-mahir-border px-6 py-4">
            <div class="flex items-center gap-2">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-mahir-primary-soft text-mahir-primary">
                <EnvelopeIcon class="h-5 w-5" />
              </span>
              <div>
                <h5 class="text-lg font-bold text-slate-900">Ubah Email Massal</h5>
                <p class="text-[12px] text-mahir-muted">Ubah email banyak akun karyawan sekaligus</p>
              </div>
            </div>
            <button
              class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              :disabled="submitting"
              @click="close"
            >
              <XMarkIcon class="h-5 w-5" />
            </button>
          </div>

          <!-- Body -->
          <div class="flex min-h-0 flex-1 flex-col gap-5 px-6 py-5">
            <!-- Panel tambah karyawan -->
            <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div class="min-w-0 flex-1">
                <label class="mb-1 block text-sm font-medium text-slate-700">
                  Pilih karyawan <span class="text-mahir-danger">*</span>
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
              </div>
              <button
                type="button"
                class="inline-flex flex-none items-center justify-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90"
                @click="addRows"
              >
                <PlusIcon class="h-4 w-4" /> Tambah ke daftar
              </button>
            </div>

            <!-- Daftar baris -->
            <div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-mahir-border">
              <div class="flex items-center justify-between gap-3 border-b border-mahir-border bg-slate-50/60 px-4 py-2.5">
                <span class="text-[13px] font-semibold text-slate-700">
                  Daftar perubahan
                  <span class="font-normal text-mahir-muted">({{ rows.length }})</span>
                </span>
                <button
                  v-if="rows.length"
                  type="button"
                  class="text-[12.5px] font-medium text-slate-500 hover:text-mahir-danger disabled:opacity-60"
                  :disabled="submitting"
                  @click="clearAll"
                >
                  Kosongkan
                </button>
              </div>

              <div v-if="!rows.length" class="px-4 py-10 text-center">
                <p class="text-sm text-mahir-muted">
                  Belum ada karyawan. Pilih di atas lalu klik “Tambah ke daftar”.
                </p>
              </div>

              <div v-else class="min-h-0 flex-1 overflow-y-auto">
                <div class="overflow-x-auto">
                <table class="w-full min-w-[620px] text-sm">
                  <thead>
                    <tr class="border-b border-mahir-border text-left text-[12px] text-mahir-muted">
                      <th class="px-4 py-2 font-semibold">Karyawan</th>
                      <th class="px-3 py-2 font-semibold">Email saat ini</th>
                      <th class="px-3 py-2 font-semibold">Email baru <span class="text-mahir-danger">*</span></th>
                      <th class="px-4 py-2 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="r in rows"
                      :key="r.key"
                      class="border-b border-mahir-border/60 last:border-0"
                    >
                      <td class="px-4 py-2.5 font-medium text-slate-800">{{ r.name }}</td>
                      <td class="px-3 py-2.5 text-slate-500">
                        <span class="block max-w-[180px] truncate" :title="r.currentEmail">
                          {{ r.currentEmail || "—" }}
                        </span>
                      </td>
                      <td class="px-3 py-2.5">
                        <input
                          v-model="r.newEmail"
                          type="email"
                          placeholder="email.baru@perusahaan.com"
                          class="w-full min-w-[180px] rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1"
                          :class="rowError(r)
                            ? 'border-mahir-danger focus:border-mahir-danger focus:ring-mahir-danger'
                            : 'border-mahir-border focus:border-mahir-primary focus:ring-mahir-primary'"
                        />
                        <span v-if="r.newEmail.trim() && rowError(r)" class="mt-0.5 block text-[11px] text-mahir-danger">
                          {{ rowError(r) }}
                        </span>
                      </td>
                      <td class="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-mahir-danger"
                          title="Hapus baris"
                          @click="removeRow(r.key)"
                        >
                          <TrashIcon class="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
                </div>
              </div>
            </div>

            <!-- Email ringkasan hasil (opsional) -->
            <div>
              <label class="mb-1 block text-sm font-medium text-slate-700">
                Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
              </label>
              <input
                v-model="notifyEmail"
                type="email"
                placeholder="nama@perusahaan.com"
                class="w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
              />
              <p class="mt-1 text-[11.5px] text-slate-400">
                Bila diisi, ringkasan hasil (berhasil/gagal) dikirim ke email ini saat proses selesai.
              </p>
            </div>

            <p
              v-if="rows.length && invalidCount"
              class="text-[12.5px] font-medium text-mahir-danger"
            >
              {{ invalidCount }} baris belum valid (email baru wajib diisi, format benar, & beda dari email lama).
            </p>
          </div>

          <!-- Footer -->
          <div class="flex justify-end gap-2 border-t border-mahir-border px-6 py-4">
            <button
              type="button"
              class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
              :disabled="submitting"
              @click="close"
            >
              Batal
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="!canSubmit"
              @click="submit"
            >
              <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
              {{ submitting ? "Menyimpan…" : `Simpan Semua${rows.length ? ` (${rows.length})` : ""}` }}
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
