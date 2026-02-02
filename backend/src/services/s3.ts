import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config';
import { PresignedUrlResponse } from '../types';

const isOffline = process.env.IS_OFFLINE === 'true';

// For local development, we'll return mock URLs
// In production, this connects to real S3
const s3Client = new S3Client({ region: config.region });

export const generatePresignedUploadUrl = async (
    conversationId: string,
    fileName: string,
    fileType: string,
    userId: string
): Promise<PresignedUrlResponse> => {
    const timestamp = Date.now();
    const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const key = `conversations/${conversationId}/${userId}/${timestamp}-${sanitizedFileName}`;

    // For local development, use base64 data URLs (stored in message content)
    if (isOffline) {
        console.log('[S3 Mock] Local mode - will use base64 encoding for:', key);
        // Return placeholder URLs - actual upload will be handled differently
        return {
            uploadUrl: `LOCAL_UPLOAD`,
            downloadUrl: `LOCAL_DOWNLOAD_${key}`,
            key,
        };
    }

    const putCommand = new PutObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
        ContentType: fileType,
    });

    const uploadUrl = await getSignedUrl(s3Client, putCommand, {
        expiresIn: config.s3.presignedUrlExpiry,
    });

    const getCommand = new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
    });

    const downloadUrl = await getSignedUrl(s3Client, getCommand, {
        expiresIn: config.s3.presignedUrlExpiry * 24,
    });

    return {
        uploadUrl,
        downloadUrl,
        key,
    };
};

export const getDownloadUrl = async (key: string): Promise<string> => {
    const command = new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
    });

    return getSignedUrl(s3Client, command, {
        expiresIn: config.s3.presignedUrlExpiry,
    });
};

export const getPublicUrl = (key: string): string => {
    return `https://${config.s3.bucket}.s3.${config.region}.amazonaws.com/${key}`;
};
