"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const systemController_1 = require("../controllers/systemController");
const router = (0, express_1.Router)();
// Server settings routes
router.get('/server-settings', systemController_1.getServerSettings);
router.put('/server-settings', systemController_1.updateServerSettings);
// Server status summary (backend fetch to avoid CORS/redirect issues)
router.get('/server-status', systemController_1.getServerStatusSummary);
// Generic system settings routes
router.get('/settings/:key', systemController_1.getSystemSetting);
router.put('/settings/:key', systemController_1.updateSystemSetting);
exports.default = router;
//# sourceMappingURL=system.js.map