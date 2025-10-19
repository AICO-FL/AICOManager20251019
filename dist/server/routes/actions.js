"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const actionController_1 = require("../controllers/actionController");
const router = (0, express_1.Router)();
router.get('/', actionController_1.getActions);
router.post('/', actionController_1.createAction);
router.put('/:id', actionController_1.updateAction);
router.delete('/:id', actionController_1.deleteAction);
router.post('/:id/test', actionController_1.testAction);
exports.default = router;
//# sourceMappingURL=actions.js.map