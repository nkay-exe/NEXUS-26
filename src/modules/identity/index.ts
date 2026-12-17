// Public interface of the identity module. Other modules import from here only.
export { getAccess, requireAnyPermission, requirePermission, requireUser, type Access } from "./access";
export {
  PERMISSIONS,
  PRIVACY_NOTICE_VERSION,
  PRIVILEGED_ROLES,
  ROLE_LABELS,
  ROLES,
  type Permission,
  type Role,
} from "./permissions";
export type { FormState } from "./schemas";
