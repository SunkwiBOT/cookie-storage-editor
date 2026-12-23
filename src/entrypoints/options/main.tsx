import { Surface } from '$features/app/app.context';
import { mountPage } from '$features/app/mount';
import SettingsPage from '$features/settings/components/SettingsPage';

mountPage(Surface.OPTIONS, <SettingsPage />);
