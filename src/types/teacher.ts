import { z } from 'zod';

export const TeacherScriptSchema = z.object({
  name: z.string().min(1, '名前は必須です'),
  content: z.string().min(1, '内容は必須です'),
  terminalId: z.string().min(1, '端末は必須です'),
});

export type TeacherScriptFormData = z.infer<typeof TeacherScriptSchema>;

export interface TeacherScript {
  id: string;
  name: string;
  content: string;
  terminalId: string;
  terminal: {
    id: string;
    name: string;
    aicoId: string;
  };
  createdAt: string;
  updatedAt: string;
  isRunning: boolean;
}