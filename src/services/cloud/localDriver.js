import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from '../storageService';

const LOCAL_CLOUD_MIRROR_PREFIX = 'pulsefi_cloud_sandbox_';

export const localSandboxDriver = {
  async signInWithEmail(email) {
    const normalizedEmail = email.trim().toLowerCase();
    const encodedId = btoa(normalizedEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
    return {
      uid: `local_${encodedId}`,
      email: normalizedEmail,
      displayName: normalizedEmail.split('@')[0],
      provider: 'local',
      authMethod: 'email',
      token: 'sandbox-token',
    };
  },

  async signUpWithEmail(email) {
    return localSandboxDriver.signInWithEmail(email);
  },

  async signInWithGoogle() {
    return {
      uid: 'local_google_demo',
      email: 'conta.demo@gmail.com',
      displayName: 'Usuário Google (Sandbox)',
      provider: 'local',
      authMethod: 'google',
      token: 'sandbox-google-token',
    };
  },

  async pushState(session, snapshot) {
    const updatedAt = new Date().toISOString();
    writeStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, {
      ...snapshot,
      updatedAt,
    });
    return updatedAt;
  },

  async pullState(session) {
    return readStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, null);
  },

  async deleteAccountData(session) {
    removeStorageKey(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`);
    return { deletedAuthAccount: true };
  },
};
