// Checks that a value is a proper UUID string (also narrows the type for TS).
export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

// Filters a list of unknown values down to only the valid UUIDs.
// Used so we never trust document ids coming straight from a request body.
export function validDocumentIds(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isUuid);
}
