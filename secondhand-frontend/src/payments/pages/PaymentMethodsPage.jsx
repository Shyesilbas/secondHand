import PageContainer from '@/common/components/layout/PageContainer';
import EWalletSection from '../components/payment-methods/EWalletSection.jsx';

const PaymentMethodsPage = () => (
  <div className="min-h-screen bg-background-page">
    <PageContainer className="pb-16 pt-8">
      <EWalletSection />
    </PageContainer>
  </div>
);

export default PaymentMethodsPage;
