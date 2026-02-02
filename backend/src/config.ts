export const config = {
    stage: process.env.STAGE || 'dev',
    region: process.env.AWS_REGION || 'us-east-1',

    // DynamoDB Tables
    tables: {
        users: process.env.USERS_TABLE || 'chat-app-users-dev',
        conversations: process.env.CONVERSATIONS_TABLE || 'chat-app-conversations-dev',
        messages: process.env.MESSAGES_TABLE || 'chat-app-messages-dev',
        userConversations: process.env.USER_CONVERSATIONS_TABLE || 'chat-app-user-conversations-dev',
    },

    // S3
    s3: {
        bucket: process.env.S3_BUCKET || 'chat-app-uploads-dev',
        presignedUrlExpiry: 3600, // 1 hour
    },

    // Cognito
    cognito: {
        userPoolId: process.env.USER_POOL_ID || '',
        userPoolClientId: process.env.USER_POOL_CLIENT_ID || '',
    },

    // JWT
    jwt: {
        secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
        expiresIn: '7d',
    },

    // Pagination
    pagination: {
        defaultLimit: 50,
        maxLimit: 100,
    },
} as const;
