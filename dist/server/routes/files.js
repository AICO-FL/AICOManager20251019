"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const fileController_1 = require("../controllers/fileController");
const router = (0, express_1.Router)();
// Client files
router.get('/client', fileController_1.getClientFiles);
router.get('/client/:id/download', fileController_1.downloadFile);
router.delete('/client/:id', fileController_1.deleteFile);
// Server files
router.get('/server', fileController_1.getServerFiles);
router.post('/server', fileController_1.upload.array('file'), fileController_1.uploadServerFile);
router.get('/server/:id/download', fileController_1.downloadFile);
router.delete('/server/:id', fileController_1.deleteFile);
exports.default = router;
//# sourceMappingURL=files.js.map