"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateFileUpload = validateFileUpload;
const AppError_1 = require("../utils/AppError");
function validateFileUpload(files) {
    if (files.length === 0) {
        throw new AppError_1.AppError('ファイルが選択されていません', 400);
    }
    files.forEach(file => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'];
        if (!allowedTypes.includes(file.mimetype)) {
            throw new AppError_1.AppError(`ファイル ${file.originalname} は許可されていない形式です`, 400);
        }
    });
}
//# sourceMappingURL=fileValidators.js.map