import general from '../../assets/papers/general.webp';
import fab from '../../assets/papers/fab.webp';
import mfg from '../../assets/papers/mfg.webp';
import finance from '../../assets/papers/finance.webp';
import retail from '../../assets/papers/retail.webp';
import software from '../../assets/papers/software.webp';

/** 各產業考卷的插圖（依產業模組的 id）。新增產業時在這裡補一張 */
export const PAPER_ART: Record<string, string> = { general, fab, mfg, finance, retail, software };
export const paperArt = (trackId: string) => PAPER_ART[trackId] ?? general;
