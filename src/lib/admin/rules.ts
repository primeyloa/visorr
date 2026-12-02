// Pure admin rules. No imports, so plain node can test them.
// The database decides (supabase/migrations/0012_admin.sql); these only mirror it for the API and the UI.

/** Only a real `true` counts. null, undefined, "true" and 1 do not. */
export function isAdminFlag(v: unknown): boolean {
  return v === true;
}

/** Who sees a "Remove" button on someone else's Story, comment or room. The owner has their own Delete. */
export function showRemove(isAdmin: boolean, isOwner: boolean): boolean {
  return isAdmin && !isOwner;
}

/** True when the error says a column is missing (migration 0012 not run yet): old databases keep working. */
export function missingAdminColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === "42703" || /is_admin/.test(error.message ?? ""));
}
