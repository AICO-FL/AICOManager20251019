import { Router } from 'express';
import {
  getPrinters,
  getPrintersByLocation,
  getPrinter,
  createPrinter,
  updatePrinter,
  deletePrinter,
  testPrinterConnection,
  printTest
} from '../controllers/printerController';

const router = Router();

// プリンター一覧・管理
router.get('/', getPrinters);
router.get('/by-location', getPrintersByLocation);
router.get('/:aicoId/:printerId', getPrinter);
router.post('/', createPrinter);
router.put('/:aicoId/:printerId', updatePrinter);
router.delete('/:aicoId/:printerId', deletePrinter);

// プリンター操作
router.post('/:aicoId/:printerId/test', testPrinterConnection);
router.post('/:aicoId/:printerId/print', printTest);

export default router;
