import gql from "graphql-tag";

// Daftar karyawan (paginated) sesuai kontrak backend nyata.
// `params` opsional: fullName, unitsName, nik, search, page, pageSize.
export const LIST_EMPLOYEE = gql`
  query ListEmployee($params: EmployeeParams) {
    listEmployee(params: $params) {
      data {
        count
        currentPage
        hasNext
        hasPrev
        totalPages
        results {
          id
          fullName
          image
          code
          nik
          units {
            id
            name
          }
          level {
            id
            name
          }
          hiredDate
          user {
            dateJoined
            id
            isActive
          }
        }
      }
    }
  }
`;

// Field inti profil karyawan — dipakai bersama oleh GET_EMPLOYEE (detail
// karyawan) dan GET_MY_PROFILE (profil sendiri) agar satu sumber kebenaran.
const EMPLOYEE_CORE_FIELDS = gql`
  fragment EmployeeCoreFields on Employee {
    id
    nearestResponse {
      id
      fullName
    }
    image
    addresses {
      city
      country
      id
      line1
      line2
      state
    }
    birthDate
    birthPlace
    branch {
      id
      name
    }
    childrens {
      id
      fullName
      nik
    }
    citizenship
    code
    companies {
      id
      name
    }
    description
    employmentType {
      id
      name
    }
    firstName
    fullName
    middleName
    hiredDate
    lastName
    level {
      id
      name
    }
    maritalStatus
    nik
    parent {
      id
      nik
      fullName
    }
    religion
    resignDate
    responses {
      id
      fullName
    }
    roleName
    workPattern {
      id
      name
      details {
        id
        weekday
        weekdayDisplay
        isWorkday
        shift {
          id
          name
          code
          startTime
          endTime
          breakStart
          breakEnd
          requiredHours
          requiredHoursPeriod
          flexibleByPlace
          flexibleByWorkingHours
        }
      }
    }
    talentaId
    units {
      id
      name
    }
    bpjs {
      id
      kesehatanNumber
      kesehatanClass
      kesehatanRegisteredDate
      ketenagakerjaanNumber
      ketenagakerjaanRegisteredDate
      notes
    }
    taxInfo {
      id
      npwp
      npwpRegisteredDate
      isNpwpActive
      ptkpStatus
      taxMethod
      ptkpDependents
    }
    user {
      id
      isActive
      isStaff
      isSuperuser
      email
      username
      groups {
        id
        name
      }
    }
  }
`;

// Detail satu karyawan untuk halaman detail karyawan (karyawan lain).
// Sengaja TIDAK memuat field nested sensitif (leaveBalances, salaries) agar
// akses data antar-karyawan tetap melewati query list-nya sendiri yang di-gate.
export const GET_EMPLOYEE = gql`
  query GetEmployee($getEmployeeId: Int!) {
    getEmployee(id: $getEmployeeId) {
      data {
        ...EmployeeCoreFields
      }
    }
  }
  ${EMPLOYEE_CORE_FIELDS}
`;

// Profil milik user yang login. Satu panggilan getEmployee(id-sendiri) yang
// sekaligus menarik field nested milik karyawan itu (mis. saldo cuti), sehingga
// user bisa melihat datanya sendiri tanpa memanggil query list yang di-gate
// permission backend. Tambah nested lain (mis. salaries) di sini bila perlu.
export const GET_MY_PROFILE = gql`
  query GetMyProfile(
    $getEmployeeId: Int!
    $leaveBalanceParams: LeaveBalanceParams
    $bankAccountParams: EmployeeBankAccountParams
    $emergencyContactParams: EmployeeEmergencyContactParams
    $familyMemberParams: EmployeeFamilyMemberParams
  ) {
    getEmployee(id: $getEmployeeId) {
      data {
        ...EmployeeCoreFields
        leaveBalances(params: $leaveBalanceParams) {
          count
          totalPages
          currentPage
          hasNext
          hasPrev
          results {
            id
            year
            allocated
            used
            remaining
            leaveType {
              id
              name
            }
          }
        }
        bankAccounts(params: $bankAccountParams) {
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
        emergencyContacts(params: $emergencyContactParams) {
          count
          totalPages
          currentPage
          hasNext
          hasPrev
          results {
            id
            name
            relationship
            phone
            alternatePhone
            address
            isPrimary
          }
        }
        familyMembers(params: $familyMemberParams) {
          count
          totalPages
          currentPage
          hasNext
          hasPrev
          results {
            id
            name
            relationship
            birthDate
            gender
            nik
            occupation
            isDependent
          }
        }
      }
    }
  }
  ${EMPLOYEE_CORE_FIELDS}
`;

export const CREATE_EMPLOYEE = gql`
  mutation CreateEmployee($input: EmployeeInput!) {
    createEmployee(input: $input) {
      id
      name
    }
  }
`;

// Ubah karyawan yang ada. `editEmployeeId` adalah id karyawan.
export const EDIT_EMPLOYEE = gql`
  mutation EditEmployee($input: EmployeeInput!, $editEmployeeId: Int!) {
    editEmployee(input: $input, id: $editEmployeeId) {
      data {
        id
        fullName
        image
      }
    }
  }
`;

// Hapus karyawan. `hard` selalu false (soft delete) sesuai kebijakan.
export const DELETE_EMPLOYEE = gql`
  mutation DeleteEmployee($deleteEmployeeId: Int!, $hard: Boolean!) {
    deleteEmployee(id: $deleteEmployeeId, hard: $hard) {
      data
    }
  }
`;

// Ekspor data karyawan ke berkas & kirim ke email (proses async di backend).
// `input` (EmployeeExportInput): dateFrom, dateTo (rentang tgl daftar), filters, email tujuan.
// Respons hanya metadata antrean; hasil ekspor dikirim ke email.
export const EXPORT_EMPLOYEE = gql`
  mutation ExportEmployee($input: EmployeeExportInput!) {
    exportEmployee(input: $input) {
      data {
        detail
        employeeCount
        estimatedSeconds
        requestId
      }
    }
  }
`;

// Impor karyawan massal dari berkas (CSV/XLSX) via bulkImportEmployee.
// `file` (Upload) terkirim langsung sebagai berkas berkat createUploadLink;
// `notifyEmail` tujuan hasil. Backend memproses async & mengirim ringkasan
// (berhasil/gagal per baris) ke email; respons hanya metadata antrean.
export const BULK_IMPORT_EMPLOYEE = gql`
  mutation BulkImportEmployee($file: Upload!, $notifyEmail: String!) {
    bulkImportEmployee(file: $file, notifyEmail: $notifyEmail) {
      data {
        detail
        requestId
      }
    }
  }
`;

// Ubah data BANYAK karyawan sekaligus (updateEmployeeBulk). `items` = daftar
// { id, ...field }: hanya field yang disertakan yang diubah (partial update);
// `id` = id karyawan. `notifyEmail` opsional = tujuan ringkasan hasil. Backend
// bisa memprosesnya async (queued); respons { count, queued, requestId, results }.
export const UPDATE_EMPLOYEE_BULK = gql`
  mutation UpdateEmployeeBulk($items: [EmployeeBulkUpdateInput!]!, $notifyEmail: String) {
    updateEmployeeBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
        results {
          id
          fullName
        }
      }
    }
  }
`;

// Minta template impor karyawan dikirim ke email (proses async di backend).
// Backend menyusun berkas template & mengirimkannya ke `email`; respons hanya
// metadata antrean (detail, requestId).
export const EXPORT_EMPLOYEE_IMPORT_TEMPLATE = gql`
  mutation ExportEmployeeImportTemplate($email: String!) {
    exportEmployeeImportTemplate(email: $email) {
      data {
        detail
        requestId
      }
    }
  }
`;

// Kirim ulang email verifikasi/aktivasi untuk user yang belum aktif.
// `userId` = id akun user (emp.user.id). Mengembalikan { detail, success }.
export const RESEND_VERIFICATION_EMAIL = gql`
  mutation ResendVerificationEmail($userId: Int!) {
    resendVerificationEmail(userId: $userId) {
      data {
        detail
        success
      }
    }
  }
`;

// Daftarkan karyawan baru (sekaligus membuat akun user).
// `username` & `email` di level atas; sisanya di `input` (EmployeeInput).
export const REGISTER_EMPLOYEE = gql`
  mutation RegisterEmployee($username: String!, $email: String!, $input: EmployeeInput!) {
    registerEmployee(username: $username, email: $email, input: $input) {
      data {
        id
        fullName
      }
    }
  }
`;
