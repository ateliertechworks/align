import { SettingsForms } from '@/components/settings/settings-forms';
import { Banner } from '@/components/ui/banner';
import { pageUser } from '@/lib/auth/session';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  return <><Banner title="Settings"><p className="text-mut">Your profile and password.</p></Banner><SettingsForms user={await pageUser('DEVELOPER')} /></>;
}
