// ============================================================================
// DB.TS — Dexie (IndexedDB) wrapper
// ============================================================================

import Dexie, { type Table } from 'dexie';
import type { PatchJSON } from '../types/patch';
import type { BranchSnapshot, EventLogEntry } from '../types/events';

export interface PatchRecord {
  id:         string;          // PatchJSON.id
  name:       string;
  modifiedAt: string;
  data:       PatchJSON;
}

export class M8str0DB extends Dexie {
  patches!:  Table<PatchRecord,  string>;
  branches!: Table<BranchSnapshot, string>;
  events!:   Table<EventLogEntry,  string>;

  constructor() {
    super('m8str0');
    this.version(1).stores({
      patches:  'id, name, modifiedAt',
      branches: 'id, parentId, createdAt',
      events:   'id, action, wall',
    });
  }
}

export const db = new M8str0DB();
