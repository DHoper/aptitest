import type { DimKey } from '../../engine/core';
import verbal from '../../assets/icons/verbal.webp';
import numeric from '../../assets/icons/numeric.webp';
import spatial from '../../assets/icons/spatial.webp';
import speed from '../../assets/icons/speed.webp';
import logic from '../../assets/icons/logic.webp';
import memory from '../../assets/icons/memory.webp';
import judgment from '../../assets/icons/judgment.webp';
import vocab from '../../assets/icons/vocab.webp';
import pattern from '../../assets/icons/pattern.webp';
import prodmath from '../../assets/icons/prodmath.webp';
import aptitude from '../../assets/icons/aptitude.webp';
import care from '../../assets/icons/care.webp';
import reading from '../../assets/icons/reading.webp';
import terms from '../../assets/icons/terms.webp';
import mech from '../../assets/icons/mech.webp';
import idiom from '../../assets/icons/idiom.webp';

/** 分測驗圖示。放在介面這一層，出題程式不依賴任何圖片，才能在 Node 裡自動檢查。 */
export const SECTION_ICONS: Record<DimKey, string> = { verbal, numeric, spatial, speed, logic, memory, judgment, mech, idiom, vocab, prodmath, pattern, terms, care, reading }

/** 職務與其他功能用的圖示 */
export const APTITUDE_ICON = aptitude;
