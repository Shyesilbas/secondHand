import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import MyShowcasesPanel from '../components/MyShowcasesPanel.jsx';

const MyShowcasesPage = () => {
  const { user } = useAuthState();
  return (
    <div className="bg-background-page">
      <PageContainer className="py-8">
        <MyShowcasesPanel userId={user?.id} />
      </PageContainer>
    </div>
  );
};

export default MyShowcasesPage;
