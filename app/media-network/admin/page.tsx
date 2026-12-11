import '@/app/media-network.css';
import { StaffLogin } from '@/components/media-network/staff-login';

export const metadata = {title:'SaaSolution Media', robots:{index:false,follow:false}};
export default function Page() {
  return <main className="mn mn-admin-page" id="main" data-i18n-skip><StaffLogin/></main>;
}
