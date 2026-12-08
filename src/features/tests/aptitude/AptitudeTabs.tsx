import { useLocation, useNavigate } from 'react-router';
import { Tabs } from '../../../ui/layout';

/** 適性問卷底下的兩份問卷：工作性格（七個面向）與人格類型（十六型） */
export function AptitudeTabs() {
  const loc = useLocation();
  const navigate = useNavigate();
  const value = loc.pathname.endsWith('/personality') ? 'personality' : 'work';
  return (
    <div className="mb-4 lg:mb-6">
      <Tabs label="適性問卷" value={value} onChange={(k) => navigate(k === 'work' ? '/tests/aptitude' : '/tests/aptitude/personality')}
        items={[{ key: 'work', label: '工作性格' }, { key: 'personality', label: '人格類型（十六型）' }]} />
    </div>
  );
}
