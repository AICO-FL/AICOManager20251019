"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const teacherController_1 = require("../controllers/teacherController");
const router = (0, express_1.Router)();
router.get('/', teacherController_1.getScripts);
router.post('/', teacherController_1.createScript);
router.put('/:id', teacherController_1.updateScript);
router.delete('/:id', teacherController_1.deleteScript);
router.post('/:scriptId/start', teacherController_1.startTeacherMode);
router.post('/:scriptId/stop', teacherController_1.stopTeacherMode);
router.get('/runtime/:terminalId', teacherController_1.getTeacherRuntimeStatus);
exports.default = router;
//# sourceMappingURL=teacher.js.map