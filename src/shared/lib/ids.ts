/**
 * Creates a UUID v4 for a new entity (ADR-15). IDs are generated on the device so that
 * records from different devices can be merged without conflicts (F-FUT-01).
 */
export function createId(): string {
  return crypto.randomUUID();
}
