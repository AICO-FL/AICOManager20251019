"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const printerController_1 = require("../controllers/printerController");
const router = (0, express_1.Router)();
// プリンター一覧・管理
router.get('/', printerController_1.getPrinters);
router.get('/by-location', printerController_1.getPrintersByLocation);
router.get('/:aicoId/:printerId', printerController_1.getPrinter);
router.post('/', printerController_1.createPrinter);
router.put('/:aicoId/:printerId', printerController_1.updatePrinter);
router.delete('/:aicoId/:printerId', printerController_1.deletePrinter);
// プリンター操作
router.post('/:aicoId/:printerId/test', printerController_1.testPrinterConnection);
router.post('/:aicoId/:printerId/print', printerController_1.printTest);
exports.default = router;
//# sourceMappingURL=printers.js.map