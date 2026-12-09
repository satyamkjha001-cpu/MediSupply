import multer from 'multer';

import AppError from '../../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../../utils/constants.js';
import { verificationLimits } from '../services/verification.service.js';

const acceptedMimeTypes = new Set(verificationLimits.acceptedMimeTypes);
const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: verificationLimits.maxFileSize,
        files: 1,
        fields: 0,
        parts: 1
    },
    fileFilter: (req, file, callback) => {
        if (!acceptedMimeTypes.has(file.mimetype)) {
            return callback(new AppError(
                'Upload a PDF, JPEG, or PNG verification document.',
                HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
                'INVALID_DOCUMENT_TYPE'
            ));
        }

        return callback(null, true);
    }
}).single('document');

export function parseVerificationDocument(req, res, next) {
    parser(req, res, (error) => {
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return next(new AppError(
                    'Verification documents must not exceed 10 MB.',
                    HTTP_STATUS.PAYLOAD_TOO_LARGE,
                    'DOCUMENT_TOO_LARGE'
                ));
            }

            return next(new AppError(
                'Upload exactly one file in the document field.',
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_DOCUMENT_UPLOAD'
            ));
        }

        return next(error);
    });
}
