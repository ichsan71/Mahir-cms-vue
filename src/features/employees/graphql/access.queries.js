import gql from "graphql-tag";

// Daftar Group (role) beserta permission di dalamnya. Dipakai sebagai katalog
// hak akses pada tab "Hak Akses" karyawan: nama group → judul seksi,
// `permissions` → checkbox. `params` (GroupParams): page, pageSize, search.
export const LIST_GROUP = gql`
  query ListGroup($params: GroupParams) {
    listGroup(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          name
          permissions {
            id
            name
          }
        }
      }
    }
  }
`;

// Setel (ganti seluruh) group milik seorang user. `userId` = id akun user
// (employee.user.id, BUKAN id karyawan), `groupIds` = daftar id group terpilih.
// Bersifat replace: himpunan yang dikirim menjadi group final user tsb.
export const SET_USER_GROUPS = gql`
  mutation SetUserGroups($input: SetUserGroupsInput!) {
    setUserGroups(input: $input) {
      data {
        id
        email
      }
    }
  }
`;

// Ubah email akun seorang karyawan OLEH ADMIN (tak perlu password karyawan tsb).
// `userId` = id akun user (employee.user.id, BUKAN id karyawan), `newEmail` =
// alamat email baru. Berbeda dari `changeEmail` (self-service) yang meminta
// password pemilik akun. Respons mengembalikan user dengan email terbaru.
export const ADMIN_CHANGE_EMAIL = gql`
  mutation AdminChangeEmail($input: AdminChangeEmailInput!) {
    adminChangeEmail(input: $input) {
      data {
        id
        email
      }
    }
  }
`;

// Ubah email BANYAK akun karyawan sekaligus. `items` = daftar { userId, newEmail }
// (userId = id akun user, bukan id karyawan). `notifyEmail` opsional = tujuan
// ringkasan hasil. Backend bisa memprosesnya async (queued=true) & mengirim
// ringkasan ke email; `count` = jumlah yang diproses, `results` = user terbaru.
export const ADMIN_CHANGE_EMAIL_BULK = gql`
  mutation AdminChangeEmailBulk($items: [AdminChangeEmailInput!]!, $notifyEmail: String) {
    adminChangeEmailBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
        results {
          id
          email
        }
      }
    }
  }
`;

// Pencarian karyawan khusus pemilih "Ubah Email Massal": butuh id akun user &
// email terkini (tidak tersedia di LIST_EMPLOYEE). Dipakai useEmployeeAccountSearch.
export const LIST_EMPLOYEE_ACCOUNT = gql`
  query ListEmployeeAccount($params: EmployeeParams) {
    listEmployee(params: $params) {
      data {
        results {
          id
          fullName
          user {
            id
            email
            isActive
          }
        }
      }
    }
  }
`;
