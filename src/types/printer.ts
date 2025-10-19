export interface Printer {
  printerId: string;
  aicoId: string;
  name: string;
  terminalId?: string;
  terminalName: string;
  type: 'A4' | 'RECEIPT';
  status: 'ONLINE' | 'OFFLINE' | 'ERROR';
  ipAddress?: string;
  model?: string;
  queueCount: number;
  lastUsedAt?: string;
  lastOnlineAt?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrinterTerminal {
  id: string;
  name: string;
  aicoId: string;
  printers: Printer[];
}

export interface CreatePrinterData {
  printerId: string;
  aicoId: string;
  name: string;
  type: 'A4' | 'RECEIPT';
}

export interface UpdatePrinterData {
  name?: string;
  terminalId?: string;
  type?: 'A4' | 'RECEIPT';
}
