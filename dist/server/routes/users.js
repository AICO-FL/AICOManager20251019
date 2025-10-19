"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const userController_1 = require("../controllers/userController");
const router = (0, express_1.Router)();
// AICO User routes
router.get('/', userController_1.getUsers);
router.post('/', userController_1.createUser);
router.put('/:id', userController_1.updateUser);
router.delete('/:id', userController_1.deleteUser);
// System User routes
router.get('/system', userController_1.getSystemUser);
router.put('/system', userController_1.updateSystemUser);
exports.default = router;
//# sourceMappingURL=users.js.map