"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileUploadService = void 0;
const multer_1 = __importDefault(require("multer"));
const crypto_1 = require("crypto");
const path_1 = require("path");
const AppError_1 = require("../utils/AppError");
class FileUploadService {
    constructor() {
        Object.defineProperty(this, "storage", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: multer_1.default.diskStorage({
                destination: './uploads',
                filename: (_req, file, cb) => {
                    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
                    const randomName = (0, crypto_1.randomBytes)(16).toString('hex');
                    cb(null, `${randomName}${(0, path_1.extname)(originalName)}`);
                },
            })
        });
        Object.defineProperty(this, "fileFilter", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (_req, file, cb) => {
                const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
                if (allowedTypes.includes(file.mimetype)) {
                    cb(null, true);
                }
                else {
                    cb(new AppError_1.AppError('Invalid file type', 400));
                }
            }
        });
    }
    getMulterUpload() {
        return (0, multer_1.default)({
            storage: this.storage,
            limits: {
                fileSize: 10 * 1024 * 1024, // 10MB
                files: 500, // Maximum number of files
            },
            fileFilter: this.fileFilter,
        });
    }
}
exports.FileUploadService = FileUploadService;
//# sourceMappingURL=fileUploadService.js.map