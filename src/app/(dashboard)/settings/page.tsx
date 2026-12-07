import { SettingsForms } from '@/components/settings/settings-forms';
import { pageUser } from '@/lib/auth/session';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  return <><h1>Settings</h1><SettingsForms user={await pageUser('DEVELOPER')} /></>;
}
