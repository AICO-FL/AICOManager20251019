"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const conversationController_1 = require("../controllers/conversationController");
const router = (0, express_1.Router)();
router.get('/', conversationController_1.getConversations);
router.get('/download', conversationController_1.downloadConversations);
router.get('/hourly-stats', conversationController_1.getHourlyStats);
router.get('/stats', conversationController_1.getConversationStats);
exports.default = router;
//# sourceMappingURL=conversations.js.map