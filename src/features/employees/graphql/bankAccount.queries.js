import gql from "graphql-tag";

// Rekening bank milik satu karyawan (tab "Rekening Bank" di detail karyawan).
// Difilter via `params.employeeIds` = [id karyawan yang sedang dibuka].
export const LIST_EMPLOYEE_BANK_ACCOUNT = gql`
  query ListEmployeeBankAccount($params: EmployeeBankAccountParams) {
    listEmployeeBankAccount(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          bankName
          bankCode
          accountNumber
          accountHolderName
          branchName
          isPrimary
        }
      }
    }
  }
`;

// Tambah rekening bank. `input` (EmployeeBankAccountInput): employeeId, bankName,
// accountNumber, accountHolderName, bankCode, branchName, isPrimary.
export const CREATE_EMPLOYEE_BANK_ACCOUNT = gql`
  mutation CreateEmployeeBankAccount($input: EmployeeBankAccountInput!) {
    createEmployeeBankAccount(input: $input) {
      data {
        id
      }
    }
  }
`;

// Ubah satu rekening bank. `id` = id record (dari baris list).
export const EDIT_EMPLOYEE_BANK_ACCOUNT = gql`
  mutation EditEmployeeBankAccount($input: EmployeeBankAccountInput!, $id: Int!) {
    editEmployeeBankAccount(input: $input, id: $id) {
      data {
        id
      }
    }
  }
`;

// Hapus rekening bank. `hard` selalu false (soft delete) sesuai kebijakan.
export const DELETE_EMPLOYEE_BANK_ACCOUNT = gql`
  mutation DeleteEmployeeBankAccount($id: Int!, $hard: Boolean!) {
    deleteEmployeeBankAccount(id: $id, hard: $hard) {
      data
    }
  }
`;

// Ringkasan rekening beberapa karyawan sekaligus (difilter `params.employeeIds`).
// Dipakai section "Rekening Bank" pada Ubah Massal untuk menampilkan kondisi awal
// (apakah karyawan sudah punya rekening / rekening utama) & menentukan create vs
// update per karyawan. `employee { id }` untuk pemetaan per orang.
export const LIST_EMPLOYEE_BANK_ACCOUNT_SUMMARY = gql`
  query ListEmployeeBankAccountSummary($params: EmployeeBankAccountParams) {
    listEmployeeBankAccount(params: $params) {
      data {
        results {
          id
          bankName
          bankCode
          accountNumber
          accountHolderName
          branchName
          isPrimary
          employee {
            id
          }
        }
      }
    }
  }
`;

// Buat rekening bank untuk BANYAK karyawan sekaligus. `items` = daftar
// EmployeeBankAccountInput (employeeId, bankName, accountNumber, accountHolderName
// [wajib] + bankCode, branchName, isPrimary). `notifyEmail` opsional (bisa async).
// Respons { count, queued, requestId, results[EmployeeBankAccount] }.
export const CREATE_EMPLOYEE_BANK_ACCOUNT_BULK = gql`
  mutation CreateEmployeeBankAccountBulk($items: [EmployeeBankAccountInput!]!, $notifyEmail: String) {
    createEmployeeBankAccountBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;

// Ubah rekening bank BANYAK record sekaligus. `items` = daftar
// EmployeeBankAccountBulkUpdateInput (wajib `id` = id record rekening; field lain
// opsional → yang dikirim yang diubah).
export const UPDATE_EMPLOYEE_BANK_ACCOUNT_BULK = gql`
  mutation UpdateEmployeeBankAccountBulk($items: [EmployeeBankAccountBulkUpdateInput!]!, $notifyEmail: String) {
    updateEmployeeBankAccountBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;
