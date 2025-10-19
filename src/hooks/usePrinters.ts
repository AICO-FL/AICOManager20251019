import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { Printer, PrinterTerminal, CreatePrinterData, UpdatePrinterData } from '../types/printer';

// プリンター一覧取得
export function usePrinters() {
  return useQuery<Printer[]>({
    queryKey: ['printers'],
    queryFn: () => adminApi.get('/printers').then((res: any) => res.data),
  });
}

// AICO端末別プリンター取得
export function usePrintersByLocation() {
  return useQuery<PrinterTerminal[]>({
    queryKey: ['printers', 'by-location'],
    queryFn: () => adminApi.get('/printers/by-location').then((res: any) => res.data),
  });
}

// プリンター詳細取得
export function usePrinter(aicoId: string, printerId: string) {
  return useQuery<Printer>({
    queryKey: ['printers', aicoId, printerId],
    queryFn: () => adminApi.get(`/printers/${aicoId}/${printerId}`).then((res: any) => res.data),
    enabled: !!aicoId && !!printerId,
  });
}

// プリンター追加
export function useCreatePrinter() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreatePrinterData) => 
      adminApi.post('/printers', data).then((res: any) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['printers'] });
    },
  });
}

// プリンター更新
export function useUpdatePrinter() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ aicoId, printerId, data }: { aicoId: string; printerId: string; data: UpdatePrinterData }) =>
      adminApi.put(`/printers/${aicoId}/${printerId}`, data).then((res: any) => res.data),
    onSuccess: (_, { aicoId, printerId }) => {
      queryClient.invalidateQueries({ queryKey: ['printers'] });
      queryClient.invalidateQueries({ queryKey: ['printers', aicoId, printerId] });
    },
  });
}

// プリンター削除
export function useDeletePrinter() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ aicoId, printerId }: { aicoId: string; printerId: string }) =>
      adminApi.delete(`/printers/${aicoId}/${printerId}`).then((res: any) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['printers'] });
    },
  });
}

// プリンター接続テスト
export function useTestPrinterConnection() {
  return useMutation({
    mutationFn: ({ aicoId, printerId }: { aicoId: string; printerId: string }) =>
      adminApi.post(`/printers/${aicoId}/${printerId}/test`).then((res: any) => res.data),
  });
}

// プリンター印刷
export function usePrintTest() {
  return useMutation({
    mutationFn: ({ aicoId, printerId, content }: { aicoId: string; printerId: string; content: string }) =>
      adminApi.post(`/printers/${aicoId}/${printerId}/print`, { content }).then((res: any) => res.data),
  });
}
