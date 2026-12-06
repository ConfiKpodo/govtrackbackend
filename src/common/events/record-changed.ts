// Announced after a change has been committed, for anything that reacts to it
export const RECORD_CHANGED = 'record.changed';

export interface RecordChanged {
  action: string;
  entity: string;
  record: Record<string, unknown>;
  before?: Record<string, unknown>;
  // Absent for changes made by members of the public
  actorId?: string;
}
