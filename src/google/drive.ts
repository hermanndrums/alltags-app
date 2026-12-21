import { googleFetch } from './auth';
import type { AppData } from '../domain/types';

const FILE_NAME = 'alltag-data.json';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

export interface RemoteFile { id: string; version: string }

export interface DataFile {
  find(): Promise<RemoteFile | null>;
  create(data: AppData): Promise<RemoteFile>;
  read(id: string): Promise<{ data: AppData; version: string }>;
  version(id: string): Promise<string>;
  write(id: string, data: AppData): Promise<string>;
}

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export function createDriveDataFile(fetchFn: FetchFn = googleFetch): DataFile {
  async function call<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await fetchFn(url, init);
    if (!r.ok) throw new Error(`Drive ${r.status}`);
    return r.json() as Promise<T>;
  }
  const version = async (id: string) => (await call<{ version: string }>(`${API}/${id}?fields=version`)).version;

  return {
    async find() {
      const q = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE_NAME}'`, fields: 'files(id,version)' });
      const r = await call<{ files: RemoteFile[] }>(`${API}?${q}`);
      return r.files[0] ?? null;
    },
    async create(data) {
      const boundary = 'alltag' + Math.random().toString(36).slice(2);
      const body =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] }) +
        `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
        JSON.stringify(data) +
        `\r\n--${boundary}--`;
      return call<RemoteFile>(`${UPLOAD}?uploadType=multipart&fields=id,version`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      });
    },
    async read(id) {
      const v = await version(id);
      const data = await call<AppData>(`${API}/${id}?alt=media`);
      return { data, version: v };
    },
    version,
    async write(id, data) {
      const r = await call<{ version: string }>(`${UPLOAD}/${id}?uploadType=media&fields=version`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return r.version;
    },
  };
}
