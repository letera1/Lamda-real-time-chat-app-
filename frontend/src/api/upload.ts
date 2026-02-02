import { apiClient } from './client';
import { PresignedUrlResponse } from '../types';
import axios from 'axios';

// Convert file to base64 data URL
const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
    });
};

export const uploadApi = {
    getPresignedUrl: async (
        fileName: string,
        fileType: string,
        conversationId: string
    ): Promise<PresignedUrlResponse> => {
        return apiClient.post<PresignedUrlResponse>('/upload/presigned', {
            fileName,
            fileType,
            conversationId,
        });
    },

    uploadToS3: async (uploadUrl: string, file: File): Promise<void> => {
        // For local development, skip actual S3 upload
        if (uploadUrl === 'LOCAL_UPLOAD') {
            console.log('[Local Mode] Skipping S3 upload, using base64');
            return;
        }
        
        await axios.put(uploadUrl, file, {
            headers: {
                'Content-Type': file.type,
            },
        });
    },

    // For local development - convert file to base64 data URL
    fileToDataUrl: fileToBase64,
};
