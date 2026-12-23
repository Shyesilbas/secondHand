import { AdminAuthProvider } from '../context/AdminAuthContext.jsx';
import LazyOutlet from '../../common/routes/LazyOutlet.jsx';

/** Root of every /admin route: provides the admin session, separate from the customer one. */
const AdminAuthLayout = () => (
  <AdminAuthProvider>
    <LazyOutlet />
  </AdminAuthProvider>
);

export default AdminAuthLayout;
