import { chmod, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import env from '../../../../config/env.js';
import AppError from '../../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../../utils/constants.js';

const STORAGE_KEY_PATTERN = /^[0-9a-f-]{36}\.bin$/i;
const serviceDirectory = path.dirname(fileURLToPath(import.meta.url));
const serverDirectory = path.resolve(serviceDirectory, '../../../../../');

const storageDirectory = env.DOCUMENT_STORAGE_PATH
    ? path.resolve(env.DOCUMENT_STORAGE_PATH)
    : env.NODE_ENV === 'production'
        ? null
        : path.join(serverDirectory, 'private-storage');

const unavailable = () => new AppError(
    'Private document storage is not configured for this environment.',
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    'DOCUMENT_STORAGE_UNAVAILABLE'
);

function resolveStorageKey(key) {
    if (!storageDirectory) throw unavailable();
    if (typeof key !== 'string' || !STORAGE_KEY_PATTERN.test(key)) {
        throw new AppError(
            'Invalid document storage key.',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_DOCUMENT_STORAGE_KEY'
        );
    }

    return path.join(storageDirectory, key);
}

async function ensurePrivateDirectory() {
    await mkdir(storageDirectory, { recursive: true, mode: 0o700 });
    await chmod(storageDirectory, 0o700);
}

export const privateDocumentStorage = Object.freeze({
    isConfigured: Boolean(storageDirectory),

    async put(key, contents) {
        const filePath = resolveStorageKey(key);
        await ensurePrivateDirectory();
        await writeFile(filePath, contents, { flag: 'wx', mode: 0o600 });
    },

    async get(key) {
        const filePath = resolveStorageKey(key);
        await ensurePrivateDirectory();
        try {
            return await readFile(filePath);
        } catch (error) {
            if (error.code === 'ENOENT') {
                throw new AppError(
                    'Verification document not found.',
                    HTTP_STATUS.NOT_FOUND,
                    'DOCUMENT_NOT_FOUND'
                );
            }

            throw error;
        }
    },

    async remove(key) {
        const filePath = resolveStorageKey(key);
        try {
            await unlink(filePath);
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
    }
});
