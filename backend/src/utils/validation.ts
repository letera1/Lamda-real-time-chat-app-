import { z } from 'zod';

export const registerSchema = z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
});

export const loginSchema = z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(1, 'Password is required'),
});

export const createConversationSchema = z.object({
    participantId: z.string().uuid('Invalid participant ID'),
});

export const sendMessageSchema = z.object({
    conversationId: z.string().uuid('Invalid conversation ID'),
    content: z.string().min(1, 'Message content is required').max(4000, 'Message too long'),
    type: z.enum(['text', 'image', 'file']).default('text'),
    mediaUrl: z.string().url().optional(),
    fileName: z.string().max(255).optional(),
});

export const presignedUrlSchema = z.object({
    fileName: z.string().min(1, 'File name is required').max(255, 'File name too long'),
    fileType: z.string().min(1, 'File type is required'),
    conversationId: z.string().uuid('Invalid conversation ID'),
});

export const presenceSchema = z.object({
    status: z.enum(['online', 'offline']),
});

export const paginationSchema = z.object({
    limit: z.coerce.number().min(1).max(100).default(50),
    lastKey: z.string().optional(),
});

export const validateInput = <T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string } => {
    try {
        const result = schema.parse(data);
        return { success: true, data: result };
    } catch (err) {
        if (err instanceof z.ZodError) {
            const messages = err.errors.map(e => e.message).join(', ');
            return { success: false, error: messages };
        }
        return { success: false, error: 'Validation failed' };
    }
};
