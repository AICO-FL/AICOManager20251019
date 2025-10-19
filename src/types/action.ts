import { z } from 'zod';

export const ActionSchema = z.object({
  name: z.string().min(1, '名前は必須です'),
  terminalId: z.string().min(1, '端末は必須です'),
  description: z.string().optional(),
  type: z.enum(['MEDIA', 'CHATWORK', 'EMAIL', 'WEBHOOK', 'MOTION', 'EXPRESSION', 'URL']),
  condition: z.enum(['AND', 'OR']),
  mediaId: z.string().optional(),
  templateId: z.string().optional(),
  userId: z.string().optional(),
  webhookUrl: z.string().optional(),
  webhookPort: z.string().optional(),
  motionNumber: z.number().optional(),
  expressionNumber: z.number().optional(),
  linkUrl: z.string().optional(),
});

export type ActionFormData = z.infer<typeof ActionSchema>;

export interface Action {
  id: string;
  name: string;
  terminalId: string;
  description?: string;
  keywords: string[];
  condition: 'AND' | 'OR';
  type: 'MEDIA' | 'CHATWORK' | 'EMAIL' | 'WEBHOOK' | 'MOTION' | 'EXPRESSION' | 'URL';
  mediaId?: string | null;
  templateId?: string | null;
  userId?: string | null;
  webhookUrl?: string | null;
  webhookPort?: string | null;
  motionNumber?: number | null;
  expressionNumber?: number | null;
  linkUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  terminal: {
    id: string;
    name: string;
  };
  mediaFile?: {
    id: string;
    name: string;
    url: string;
  } | null;
  template?: {
    id: string;
    name: string;
    content: string;
  } | null;
  user?: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    email: string;
    chatworkId: string | null;
  } | null;
}