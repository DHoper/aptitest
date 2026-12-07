import { Link } from 'react-router';
import { SITE } from '../config/site';
import { Crumbs, PageHeader } from '../ui/layout';


export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: '關於本站' }]} />
      <PageHeader title="關於本站" lead={`${SITE.name} 提供企業筆試與面試的線上練習。`} />

      <div className="prose-like mt-10 space-y-10">
        <section>
          <h2>題目</h2>
          <ul>
            <li>每次作答的題目均重新產生，同一份考卷內不會重複。</li>
            <li>每種題型、每個難度均有 50 題以上。</li>
            <li>所有題目皆經答案唯一性檢查，並附解析。</li>
          </ul>
        </section>

        <section>
          <h2>難度分級</h2>
          <p>題目分為基礎、標準、進階三級：基礎為入門職缺的筆試程度，標準為多數企業的筆試程度，進階為競爭較激烈職缺的程度。模擬考的難度為三級題目的不同比例。</p>
        </section>

        <section>
          <h2>適性問卷</h2>
          <p>適性問卷為練習用途，結果僅供參考。</p>
        </section>

        <section>
          <h2>資料與隱私</h2>
          <p>不需註冊。作答紀錄僅儲存於目前使用的瀏覽器，不會上傳；清除瀏覽器資料後即刪除。</p>
        </section>

        <section>
          <h2>成績</h2>
          <p>成績以答對率呈現，僅供練習參考，不代表任何企業的評分結果。</p>
          <Link to="/tests" className="btn btn-primary mt-5">前往職能測驗</Link>
        </section>
      </div>
    </div>
  );
}
