import gql from "graphql-tag";

// Daftar changelog (paginated). `params` (ChangeLogParams): page, pageSize,
// search, appName, platform, changeType, version, createdBy.
// Filter appName/platform/changeType mengirim `value` dari `changeLogChoices` (mis. "Fix", "Mahir").
export const LIST_CHANGELOG = gql`
  query ListChangeLog($params: ChangeLogParams) {
    listChangeLog(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          title
          description
          changeType
          platform
          appName
          version
          minVersion
          reference
          authorName
          createdAt
          attachments {
            file
          }
        }
      }
    }
  }
`;

// Detail satu changelog untuk modal detail.
export const GET_CHANGELOG = gql`
  query GetChangeLog($id: Int!) {
    getChangeLog(id: $id) {
      data {
        id
        title
        description
        changeType
        platform
        appName
        version
        minVersion
        reference
        authorName
        metadata
        createdAt
        attachments {
          id
          file
          kind
          caption
          uploadedAt
        }
      }
    }
  }
`;

// ChangeLogInput: title!, description!, changeType, platform, appName, version,
// minVersion, reference, authorName, metadata. (Lampiran tidak ada di input.)
export const CREATE_CHANGELOG = gql`
  mutation CreateChangeLog($input: ChangeLogInput!) {
    createChangeLog(input: $input) {
      data {
        id
        title
      }
    }
  }
`;

export const EDIT_CHANGELOG = gql`
  mutation EditChangeLog($input: ChangeLogInput!, $editChangeLogId: Int!) {
    editChangeLog(input: $input, id: $editChangeLogId) {
      data {
        id
        title
        description
        changeType
        platform
        appName
        version
        minVersion
        reference
        authorName
      }
    }
  }
`;

// Soft delete (hard: false).
export const DELETE_CHANGELOG = gql`
  mutation DeleteChangeLog($deleteChangeLogId: Int!, $hard: Boolean!) {
    deleteChangeLog(id: $deleteChangeLogId, hard: $hard) {
      data
    }
  }
`;

// Pilihan khusus changelog: changeLogChoices(group: ChangeLogChoiceGroup!)
// group = CHANGE_TYPE | PLATFORM | APP_NAME → [{ value, label }] (JSON).
export const CHANGELOG_CHOICES = gql`
  query ChangeLogChoices($group: ChangeLogChoiceGroup!) {
    changeLogChoices(group: $group)
  }
`;
