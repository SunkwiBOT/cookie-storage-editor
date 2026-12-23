import { PageError, PageFailure } from '$lib/page/run-in-page';

const DATABASE = 'vault';
const KEYS = 'keys';
const KEY_ID = 'content';
const ALGORITHM = 'AES-GCM';
const KEY_BITS = 256;
const IV_BYTES = 12;
const CHUNK_BYTES = 32_768;

const settle = <Result>(request: IDBRequest<Result>): Promise<Result> => new Promise((resolve, reject) => {
  request.onsuccess = () => {
    resolve(request.result);
  };
  request.onerror = () => {
    reject(request.error ?? new Error('The database gave no reason.'));
  };
});

const openDatabase = (): Promise<IDBDatabase> => {
  const request = indexedDB.open(DATABASE);

  request.onupgradeneeded = () => {
    request.result.createObjectStore(KEYS);
  };

  return settle(request);
};

// ! Read each time: a key kept in memory after its loss would seal what nothing can open again.
const readKey = async (): Promise<CryptoKey | null> => {
  const database = await openDatabase();

  try {
    const key: unknown = await settle(database.transaction(KEYS).objectStore(KEYS).get(KEY_ID));

    return key instanceof CryptoKey ? key : null;
  } finally {
    database.close();
  }
};

// ! In one transaction: of two contexts that make a key at once, the second takes the key of the first.
const makeKey = async (): Promise<CryptoKey> => {
  const made = await crypto.subtle.generateKey({
    length: KEY_BITS,
    name: ALGORITHM,
  }, false, [
    'decrypt',
    'encrypt',
  ]);
  const database = await openDatabase();

  try {
    return await new Promise((resolve, reject) => {
      // ! On the disk before anything is sealed with it.
      const transaction = database.transaction(KEYS, 'readwrite', {
        durability: 'strict',
      });
      const keys = transaction.objectStore(KEYS);
      const request: IDBRequest<unknown> = keys.get(KEY_ID);
      let key = made;

      request.onsuccess = () => {
        if (request.result instanceof CryptoKey) {
          key = request.result;
        } else {
          keys.put(made, KEY_ID);
        }
      };
      transaction.oncomplete = () => {
        resolve(key);
      };
      transaction.onabort = () => {
        reject(transaction.error ?? new Error('The key was not kept.'));
      };
    });
  } finally {
    database.close();
  }
};

const toText = (bytes: Uint8Array): string => {
  const parts: string[] = [];

  // ! All at once, a large content would exceed the number of arguments a call takes.
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    parts.push(String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES)));
  }

  return btoa(parts.join(''));
};

const toBytes = (text: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

// ! `owner` is checked again on opening: a content moved to another entry does not open there.
const toParameters = (iv: Uint8Array<ArrayBuffer>, owner: string): AesGcmParams => ({
  additionalData: new TextEncoder().encode(owner),
  iv,
  name: ALGORITHM,
});

// ! Only in the background: Firefox gives the pages of a private window an IndexedDB of their own, without the key.
export const seal = async (content: unknown, owner: string): Promise<string> => {
  const key = await readKey() ?? await makeKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plain = new TextEncoder().encode(JSON.stringify(content));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(toParameters(iv, owner), key, plain));
  const sealed = new Uint8Array(IV_BYTES + encrypted.length);

  sealed.set(iv);
  sealed.set(encrypted, IV_BYTES);

  return toText(sealed);
};

export const unseal = async (sealed: string, owner: string): Promise<unknown> => {
  const key = await readKey();

  if (!key) {
    throw new PageError(PageFailure.UNDECRYPTABLE);
  }

  try {
    const bytes = toBytes(sealed);
    const parameters = toParameters(bytes.subarray(0, IV_BYTES), owner);
    const plain = await crypto.subtle.decrypt(parameters, key, bytes.subarray(IV_BYTES));

    return JSON.parse(new TextDecoder().decode(plain)) as unknown;
  } catch (e: unknown) {
    throw new PageError(PageFailure.UNDECRYPTABLE, {
      cause: e,
    });
  }
};
