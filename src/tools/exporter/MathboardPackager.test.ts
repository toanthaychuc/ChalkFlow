import { describe, expect, it } from 'vitest';
import { createNewBoardRecord } from '../../storage/db/boardRepository';
import {
  packageBoardDataToZipBytes,
  unpackBoardDataFromZipBytes,
} from './MathboardPackager';

describe('MathboardPackager', () => {
  it('round-trips board JSON and binary image assets in a .mathboard ZIP archive', async () => {
    const board = createNewBoardRecord('fld_12', 'Ôn thi THPT QG');
    board.elements.push({
      id: 'img_1',
      type: 'image',
      zIndex: 1,
      assetId: 'ast_abc',
      x: 100,
      y: 120,
      width: 300,
      height: 180,
      rotation: 0,
      filterMode: 'smart-invert',
      bbox: { minX: 100, minY: 120, maxX: 400, maxY: 300 },
    });

    const sampleBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 42, 99]);
    const zipBytes = await packageBoardDataToZipBytes(board, [
      { assetId: 'ast_abc', mimeType: 'image/png', bytes: sampleBytes },
    ]);

    const unpacked = await unpackBoardDataFromZipBytes(zipBytes);
    expect(unpacked.board.title).toBe('Ôn thi THPT QG');
    expect(unpacked.board.elements.length).toBe(1);
    expect(unpacked.assets.length).toBe(1);
    expect(unpacked.assets[0].assetId).toBe('ast_abc');
    expect(Array.from(unpacked.assets[0].bytes)).toEqual(Array.from(sampleBytes));
  });

  it('preserves multi-sheet boards and sheet images across pack and unpack', async () => {
    const board = createNewBoardRecord('fld_11', 'Đề cương nhiều sheet');
    board.sheets = [
      ...(board.sheets ?? []),
      {
        id: 'sht_2',
        name: 'Sheet 2',
        spaceMode: 'a4-vertical',
        background: board.background,
        camera: board.camera,
        elements: [
          {
            id: 'img_s2',
            type: 'image',
            zIndex: 1,
            assetId: 'ast_s2',
            x: 40,
            y: 60,
            width: 240,
            height: 150,
            rotation: 0,
            filterMode: 'transparent-white',
            bbox: { minX: 40, minY: 60, maxX: 280, maxY: 210 },
          },
        ],
      },
    ];

    const sheet2Bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const zipBytes = await packageBoardDataToZipBytes(board, [
      { assetId: 'ast_s2', mimeType: 'image/png', bytes: sheet2Bytes },
    ]);
    const unpacked = await unpackBoardDataFromZipBytes(zipBytes);
    expect(unpacked.board.sheets).toHaveLength(2);
    expect(unpacked.board.sheets?.[1].elements[0].type).toBe('image');
    expect(unpacked.assets[0].assetId).toBe('ast_s2');
  });
});
