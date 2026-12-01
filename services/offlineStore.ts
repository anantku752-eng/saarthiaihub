/**
 * Saarthi IndexedDB Offline-First Storage Service
 * Provides local caching for workers, jobs, booking drafts, and availability
 */

const DB_NAME = 'SaarthiOfflineDB';
const DB_VERSION = 1;

interface OfflineDraft {
  id: string;
  type: 'job' | 'booking' | 'review';
  data: any;
  createdAt: string;
}

class OfflineStore {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not supported in this environment'));
        return;
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result as IDBDatabase;
        if (!db.objectStoreNames.contains('workers')) {
          db.createObjectStore('workers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('jobs')) {
          db.createObjectStore('jobs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('offline_drafts')) {
          db.createObjectStore('offline_drafts', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata', { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.dbPromise;
  }

  // Cache workers
  async cacheWorkers(workers: any[]): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('workers', 'readwrite');
      const store = tx.objectStore('workers');
      workers.forEach(w => store.put(w));
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('IndexedDB cacheWorkers error:', err);
    }
  }

  // Retrieve cached workers
  async getCachedWorkers(): Promise<any[]> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('workers', 'readonly');
      const store = tx.objectStore('workers');
      const request = store.getAll();
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    } catch {
      return [];
    }
  }

  // Cache jobs
  async cacheJobs(jobs: any[]): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('jobs', 'readwrite');
      const store = tx.objectStore('jobs');
      jobs.forEach(j => store.put(j));
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('IndexedDB cacheJobs error:', err);
    }
  }

  // Retrieve cached jobs
  async getCachedJobs(): Promise<any[]> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('jobs', 'readonly');
      const store = tx.objectStore('jobs');
      const request = store.getAll();
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    } catch {
      return [];
    }
  }

  // Save offline draft for sync
  async saveOfflineDraft(type: 'job' | 'booking' | 'review', data: any): Promise<string> {
    const id = `draft_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    try {
      const db = await this.getDB();
      const tx = db.transaction('offline_drafts', 'readwrite');
      const store = tx.objectStore('offline_drafts');
      store.put({ id, type, data, createdAt: new Date().toISOString() });
      return id;
    } catch (err) {
      console.warn('Save offline draft error:', err);
      return id;
    }
  }

  // Get all pending offline drafts
  async getPendingDrafts(): Promise<OfflineDraft[]> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('offline_drafts', 'readonly');
      const store = tx.objectStore('offline_drafts');
      const request = store.getAll();
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    } catch {
      return [];
    }
  }

  // Clear a synced draft
  async removeDraft(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction('offline_drafts', 'readwrite');
      tx.objectStore('offline_drafts').delete(id);
    } catch {}
  }
}

export const offlineStore = new OfflineStore();
