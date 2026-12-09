import { firebaseDriver } from './cloud/firebaseDriver';
import { localSandboxDriver } from './cloud/localDriver';
import {
  revokeSupabaseSession,
  supabaseDriver,
  updateUserDisplayName,
} from './cloud/supabaseDriver';
import {
  clearAccountLocalStorage,
  getInitialCloudConfig,
  isManagedCloudBuild,
  loadSavedSession,
  saveCloudConfig,
  saveSession,
} from './cloud/cloudStorage';
import {
  consumeOAuthRedirectSession,
  inspectAuthRedirectStatus,
} from './cloud/oauthRedirect';

export {
  clearAccountLocalStorage,
  consumeOAuthRedirectSession,
  getInitialCloudConfig,
  inspectAuthRedirectStatus,
  isManagedCloudBuild,
  loadSavedSession,
  revokeSupabaseSession,
  saveCloudConfig,
  saveSession,
  updateUserDisplayName,
};

const CLOUD_DRIVERS = {
  local: localSandboxDriver,
  firebase: firebaseDriver,
  supabase: supabaseDriver,
};

export function getCloudDriver(providerId) {
  return CLOUD_DRIVERS[providerId] || localSandboxDriver;
}
