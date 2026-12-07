import type { DimKey } from '../../engine/core';
import verbal from '../../assets/icons/verbal.webp';
import numeric from '../../assets/icons/numeric.webp';
import spatial from '../../assets/icons/spatial.webp';
import speed from '../../assets/icons/speed.webp';
import logic from '../../assets/icons/logic.webp';
import memory from '../../assets/icons/memory.webp';
import judgment from '../../assets/icons/judgment.webp';

/** 分測驗圖示。放在介面這一層，出題程式不依賴任何圖片，才能在 Node 裡自動檢查。 */
export const SECTION_ICONS: Record<DimKey, string> = { verbal, numeric, spatial, speed, logic, memory, judgment, vocab: verbal, prodmath: numeric, pattern: logic };
