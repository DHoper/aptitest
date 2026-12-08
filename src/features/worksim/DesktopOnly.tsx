import { IconDeviceDesktop } from '@tabler/icons-react';

/** 小螢幕時顯示：實作題請用電腦作答 */
export function DesktopOnly() {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-field border-2 border-ink bg-primary/10 text-primary"><IconDeviceDesktop size={30} /></span>
      <p className="text-lg font-bold">請用電腦作答</p>
      <p className="max-w-md text-[0.9375rem] leading-relaxed text-muted">
        實作測驗和企業的實際考試一樣，需要在電腦上操作試算表。請用電腦（螢幕寬度至少 1024 像素）打開這個網址作答。
      </p>
    </div>
  );
}
