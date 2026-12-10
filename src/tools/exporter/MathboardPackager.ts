import JSZip from 'jszip';
import type { BoardRecord } from '../../types/storage';
import { generateId } from '../../core/utils/bbox';
import { saveAssetBlob, saveBoardState } from '../../storage/db/boardRepository';
import { db } from '../../storage/db/database';

export interface MathboardAssetEntry {
  assetId: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface MathboardManifest {
  version: 1;
  exportedAt: number;
  assets: { assetId: string; fileName: string; mimeType: string }[];
}

export async function packageBoardDataToZipBytes(
  board: BoardRecord,
  assets: MathboardAssetEntry[]
): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('board.json', JSON.stringify(board, null, 2));

  const manifest: MathboardManifest = {
    version: 1,
    exportedAt: Date.now(),
    assets: [],
  };

  const assetsFolder = zip.folder('assets');
  for (const a of assets) {
    const fileName = `${a.assetId}.bin`;
    manifest.assets.push({
      assetId: a.assetId,
      fileName,
      mimeType: a.mimeType,
    });
    assetsFolder?.file(fileName, a.bytes);
  }

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function unpackBoardDataFromZipBytes(zipData: ArrayBuffer | Uint8Array): Promise<{
  board: BoardRecord;
  assets: MathboardAssetEntry[];
}> {
  const zip = await JSZip.loadAsync(zipData);
  const boardFile = zip.file('board.json');
  if (!boardFile) {
    throw new Error('File .mathboard không hợp lệ (thiếu board.json)');
  }

  const board = JSON.parse(await boardFile.async('string')) as BoardRecord;
  const manifestFile = zip.file('manifest.json');
  const assets: MathboardAssetEntry[] = [];

  if (manifestFile) {
    const manifest = JSON.parse(await manifestFile.async('string')) as MathboardManifest;
    for (const item of manifest.assets) {
      const f = zip.file(`assets/${item.fileName}`);
      if (!f) continue;
      const bytes = await f.async('uint8array');
      assets.push({
        assetId: item.assetId,
        mimeType: item.mimeType || 'image/png',
        bytes,
      });
    }
  }

  return { board, assets };
}

export async function exportBoardAsMathboardFile(board: BoardRecord): Promise<Blob> {
  const assetIdSet = new Set<string>();
  const collectElAssetIds = (list: BoardRecord['elements']) => {
    for (const el of list) {
      if (el.type === 'image') {
        if (el.assetId) assetIdSet.add(el.assetId);
        if (el.pdfSource?.pdfAssetId) assetIdSet.add(el.pdfSource.pdfAssetId);
      }
    }
  };
  collectElAssetIds(board.elements);
  for (const sheet of board.sheets ?? []) {
    collectElAssetIds(sheet.elements);
  }
  const assetIds = Array.from(assetIdSet);

  const assetEntries: MathboardAssetEntry[] = [];
  for (const id of assetIds) {
    const rec = await db.assets.get(id);
    if (!rec) continue;
    const buf = await rec.blob.arrayBuffer();
    assetEntries.push({
      assetId: id,
      mimeType: rec.mimeType,
      bytes: new Uint8Array(buf),
    });
  }

  const bytes = await packageBoardDataToZipBytes(board, assetEntries);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
}

export async function importMathboardBlob(
  blobOrFile: Blob,
  targetFolderId: string,
  options?: { preserveId?: boolean }
): Promise<BoardRecord> {
  const buf = await blobOrFile.arrayBuffer();
  const { board, assets } = await unpackBoardDataFromZipBytes(buf);

  const assetIdMap = new Map<string, string>();
  for (const a of assets) {
    const blob = new Blob([a.bytes.buffer as ArrayBuffer], { type: a.mimeType });
    let w = 400;
    let h = 300;
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(blob);
        w = bmp.width;
        h = bmp.height;
        bmp.close?.();
      } catch {
        // Ignore dimension probe failure
      }
    }
    const saved = await saveAssetBlob(blob, w, h);
    assetIdMap.set(a.assetId, saved.id);
  }

  const remapList = (list: BoardRecord['elements']) =>
    list.map((el) => {
      if (el.type === 'image') {
        const nextAssetId = el.assetId && assetIdMap.has(el.assetId) ? assetIdMap.get(el.assetId)! : el.assetId;
        const nextPdfSource =
          el.pdfSource && assetIdMap.has(el.pdfSource.pdfAssetId)
            ? { ...el.pdfSource, pdfAssetId: assetIdMap.get(el.pdfSource.pdfAssetId)! }
            : el.pdfSource;
        return { ...el, assetId: nextAssetId, ...(nextPdfSource ? { pdfSource: nextPdfSource } : {}) };
      }
      return el;
    });

  const now = Date.now();
  const remappedElements = remapList(board.elements);
  const remappedSheets = board.sheets?.map((s) => ({
    ...s,
    elements: remapList(s.elements),
  }));

  const importedBoard: BoardRecord = {
    ...board,
    id: options?.preserveId ? board.id : generateId('brd'),
    folderId: options?.preserveId ? (board.folderId ?? targetFolderId) : targetFolderId,
    elements: remappedElements,
    sheets: remappedSheets,
    createdAt: options?.preserveId ? board.createdAt : now,
    updatedAt: options?.preserveId ? board.updatedAt : now,
  };

  await saveBoardState(importedBoard);
  return importedBoard;
}

export async function importMathboardFile(
  file: File,
  targetFolderId: string
): Promise<BoardRecord> {
  return importMathboardBlob(file, targetFolderId);
}
