import gql from "graphql-tag";

// Struktur gaji milik satu karyawan (tab "Struktur Gaji" di detail karyawan).
// Difilter via `params.employeeIds` = [id karyawan yang sedang dibuka].
// `components.componentType { id }` diperlukan untuk prefill saat edit.
export const LIST_EMPLOYEE_SALARY = gql`
  query ListEmployeeSalary($params: EmployeeSalaryParams) {
    listEmployeeSalary(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          effectiveDate
          payPeriod
          currency
          paymentMethod
          isActive
          notes
          takeHome
          components {
            id
            value
            notes
            componentType {
              id
              name
              code
              category
            }
          }
        }
      }
    }
  }
`;

// Riwayat gaji milik satu karyawan, dibaca dari field ber-paginasi
// `getEmployee.salaries(params)` (bukan query listEmployeeSalary terpisah).
// Dipakai tab read-only "Riwayat Gaji" di detail karyawan. `params`
// (EmployeeSalaryParams): page, pageSize, isActive, payPeriod, search.
export const GET_EMPLOYEE_SALARIES = gql`
  query GetEmployeeSalaries($getEmployeeId: Int!, $params: EmployeeSalaryParams) {
    getEmployee(id: $getEmployeeId) {
      data {
        id
        salaries(params: $params) {
          count
          totalPages
          currentPage
          hasNext
          hasPrev
          results {
            id
            effectiveDate
            payPeriod
            currency
            paymentMethod
            isActive
            notes
            takeHome
            components {
              id
              value
              notes
              componentType {
                id
                name
                code
                category
              }
            }
          }
        }
      }
    }
  }
`;

// Tambah struktur gaji baru. `input` (EmployeeSalaryInput): employeeId,
// effectiveDate, payPeriod, currency, paymentMethod, isActive, notes,
// components [{ componentTypeId, value, notes }].
export const CREATE_EMPLOYEE_SALARY = gql`
  mutation CreateEmployeeSalary($input: EmployeeSalaryInput!) {
    createEmployeeSalary(input: $input) {
      data {
        id
        effectiveDate
        takeHome
      }
    }
  }
`;

// Ubah satu struktur gaji. `editEmployeeSalaryId` = id record (dari baris list).
export const EDIT_EMPLOYEE_SALARY = gql`
  mutation EditEmployeeSalary($input: EmployeeSalaryInput!, $editEmployeeSalaryId: Int!) {
    editEmployeeSalary(input: $input, id: $editEmployeeSalaryId) {
      data {
        id
        effectiveDate
        takeHome
      }
    }
  }
`;

// Ringkasan struktur gaji AKTIF milik beberapa karyawan sekaligus (difilter
// `params.employeeIds`). Dipakai section "Struktur Gaji" pada Ubah Massal untuk
// menampilkan kondisi awal: apakah karyawan terpilih sudah punya struktur gaji
// aktif sebelum dibuatkan yang baru. `employee { id }` untuk pemetaan per orang.
export const LIST_EMPLOYEE_SALARY_SUMMARY = gql`
  query ListEmployeeSalarySummary($params: EmployeeSalaryParams) {
    listEmployeeSalary(params: $params) {
      data {
        results {
          id
          effectiveDate
          isActive
          payPeriod
          currency
          takeHome
          employee {
            id
          }
          components {
            id
            value
            notes
            componentType {
              id
              name
              code
              category
            }
          }
        }
      }
    }
  }
`;

// Buat struktur gaji baru untuk BANYAK karyawan sekaligus. `items` = daftar
// EmployeeSalaryInput (sama seperti create tunggal: employeeId, effectiveDate,
// payPeriod, currency, paymentMethod, isActive, notes, components[]). Tiap item
// bisa punya nilai sendiri. `notifyEmail` opsional (proses bisa async/queued);
// respons { count, queued, requestId, results[EmployeeSalary] }.
export const CREATE_EMPLOYEE_SALARY_BULK = gql`
  mutation CreateEmployeeSalaryBulk($items: [EmployeeSalaryInput!]!, $notifyEmail: String) {
    createEmployeeSalaryBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
        results {
          id
          effectiveDate
          takeHome
        }
      }
    }
  }
`;

// Ubah struktur gaji BANYAK record sekaligus. `items` = daftar
// EmployeeSalaryBulkUpdateInput (wajib `id` = id record gaji; field lain
// opsional → yang dikirim yang diubah). `components` yang dikirim MENGGANTIKAN
// himpunan komponen record tsb (sama seperti editEmployeeSalary tunggal).
export const UPDATE_EMPLOYEE_SALARY_BULK = gql`
  mutation UpdateEmployeeSalaryBulk($items: [EmployeeSalaryBulkUpdateInput!]!, $notifyEmail: String) {
    updateEmployeeSalaryBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
        results {
          id
          effectiveDate
          takeHome
        }
      }
    }
  }
`;

// Hapus struktur gaji. `hard` selalu false (soft delete) sesuai kebijakan.
export const DELETE_EMPLOYEE_SALARY = gql`
  mutation DeleteEmployeeSalary($deleteEmployeeSalaryId: Int!, $hard: Boolean!) {
    deleteEmployeeSalary(id: $deleteEmployeeSalaryId, hard: $hard) {
      data
    }
  }
`;
