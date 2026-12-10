import Dexie, { type Table } from 'dexie';
import type {
  AppSettingsRecord,
  AssetRecord,
  BoardAttachmentRecord,
  BoardRecord,
  FolderRecord,
} from '../../types/storage';

export interface SnippetRecord {
  id: string;
  title: string;
  tags: string[];
  elementsJson: string;
  thumbnailDataUrl?: string;
  createdAt: number;
}

export class ChalkFlowDatabase extends Dexie {
  folders!: Table<FolderRecord, string>;
  boards!: Table<BoardRecord, string>;
  assets!: Table<AssetRecord, string>;
  snippets!: Table<SnippetRecord, string>;
  settings!: Table<AppSettingsRecord, string>;
  boardAttachments!: Table<BoardAttachmentRecord, string>;

  constructor() {
    super('ChalkFlowDB');
    this.version(1).stores({
      folders: 'id, order, createdAt',
      boards: 'id, folderId, updatedAt, createdAt',
      assets: 'id, createdAt',
      snippets: 'id, createdAt, *tags',
      settings: 'id',
    });
    this.version(2).stores({
      folders: 'id, order, createdAt',
      boards: 'id, folderId, updatedAt, createdAt',
      assets: 'id, createdAt',
      snippets: 'id, createdAt, *tags',
      settings: 'id',
      boardAttachments: 'boardId, updatedAt',
    });
  }
}

export const db = new ChalkFlowDatabase();
