<script setup>
import { ref, computed } from "vue";
import { useChangelogs } from "../composables/useChangelogs";
import { useChangelogForm } from "../composables/useChangelogForm";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import ChangelogToolbar from "../components/ChangelogToolbar.vue";
import ChangelogTable from "../components/ChangelogTable.vue";
import ChangelogDetailModal from "../components/ChangelogDetailModal.vue";
import ChangelogFormModal from "../components/ChangelogFormModal.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";
import { PlusIcon } from "@heroicons/vue/24/outline";

const { changelogs, pagination, loading, nextPage, prevPage } = useChangelogs();
const { createChangelog, editChangelog, deleteChangelog, loading: saving } = useChangelogForm();

// Melihat daftar tidak butuh permission; tambah/ubah/hapus di-gate (superuser bypass).
const auth = useAuthStore();
const canCreate = computed(() => auth.can(PERM.CREATE));
const canEdit = computed(() => auth.can(PERM.EDIT));
const canDelete = computed(() => auth.can(PERM.DELETE));

// Form tambah/ubah.
const formOpen = ref(false);
const editing = ref(null);
function openCreate() {
  editing.value = null;
  formOpen.value = true;
}
function openEdit(row) {
  editing.value = row;
  formOpen.value = true;
}
async function onSave({ input, id }) {
  const ok = id ? await editChangelog(id, input) : await createChangelog(input);
  if (ok) formOpen.value = false;
}

// Hapus (soft delete).
const confirmOpen = ref(false);
const toDelete = ref(null);
const deleteMessage = computed(() => `Hapus changelog "${toDelete.value?.title ?? ""}"?`);
function askDelete(row) {
  toDelete.value = row;
  confirmOpen.value = true;
}
async function onConfirmDelete() {
  if (!toDelete.value) return;
  const ok = await deleteChangelog(toDelete.value.id);
  if (ok) {
    confirmOpen.value = false;
    toDelete.value = null;
  }
}

// Detail modal.
const detailOpen = ref(false);
const detailId = ref(null);
function openDetail(row) {
  detailId.value = row.id;
  detailOpen.value = true;
}
</script>

<template>
  <!-- Header -->
  <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">Changelog</h1>
      <p class="text-sm text-mahir-muted">Riwayat perubahan & rilis aplikasi MAHIR</p>
    </div>
    <button
      v-if="canCreate"
      class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90"
      @click="openCreate"
    >
      <PlusIcon class="h-4 w-4" /> Tambah Changelog
    </button>
  </div>

  <!-- Table card -->
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5">
      <h2 class="font-semibold text-slate-900">
        Daftar Changelog
        <span class="ml-1 text-[13px] font-normal text-slate-400">{{ pagination.count }}</span>
      </h2>
      <ChangelogToolbar />
    </div>

    <ChangelogTable
      :changelogs="changelogs"
      :loading="loading"
      :can-edit="canEdit"
      :can-delete="canDelete"
      @detail="openDetail"
      @edit="openEdit"
      @delete="askDelete"
    />

    <!-- Footer / pagination -->
    <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
      <span class="text-[13px] text-mahir-muted"
        >Menampilkan {{ changelogs.length }} dari {{ pagination.count }} changelog</span
      >
      <nav class="flex items-center gap-1">
        <button
          class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50"
          :disabled="!pagination.hasPrev"
          @click="prevPage"
        >
          ‹
        </button>
        <span class="rounded-lg bg-mahir-primary px-3 py-1 text-sm font-medium text-white">
          {{ pagination.currentPage }}
        </span>
        <span class="px-1 text-[13px] text-mahir-muted">dari {{ pagination.totalPages }}</span>
        <button
          class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50"
          :disabled="!pagination.hasNext"
          @click="nextPage"
        >
          ›
        </button>
      </nav>
    </div>
  </div>

  <!-- Detail -->
  <ChangelogDetailModal v-model:open="detailOpen" :id="detailId" />

  <!-- Tambah / Ubah -->
  <ChangelogFormModal v-model:open="formOpen" :changelog="editing" :saving="saving" @save="onSave" />

  <!-- Konfirmasi hapus -->
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Hapus Changelog"
    :message="deleteMessage"
    confirm-text="Ya, Hapus"
    :loading="saving"
    @confirm="onConfirmDelete"
  />
</template>
