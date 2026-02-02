import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
    DynamoDBDocumentClient,
    GetCommand,
    PutCommand,
    UpdateCommand,
    QueryCommand,
    DeleteCommand,
    ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { config } from '../config';
import { User, Conversation, Message, UserConversation, MessagePreview } from '../types';

// Configure client for local or AWS
const isOffline = process.env.IS_OFFLINE === 'true';
const dynamoDbConfig = isOffline
    ? {
        region: 'localhost',
        endpoint: 'http://localhost:8000',
        credentials: {
            accessKeyId: 'MockAccessKeyId',
            secretAccessKey: 'MockSecretAccessKey',
        },
    }
    : { region: config.region };

const client = new DynamoDBClient(dynamoDbConfig);
const docClient = DynamoDBDocumentClient.from(client);

// User operations
export const createUser = async (user: User): Promise<void> => {
    await docClient.send(
        new PutCommand({
            TableName: config.tables.users,
            Item: user,
            ConditionExpression: 'attribute_not_exists(userId)',
        })
    );
};

export const getUserById = async (userId: string): Promise<User | null> => {
    const result = await docClient.send(
        new GetCommand({
            TableName: config.tables.users,
            Key: { userId },
        })
    );
    return (result.Item as User) || null;
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
    const result = await docClient.send(
        new QueryCommand({
            TableName: config.tables.users,
            IndexName: 'email-index',
            KeyConditionExpression: 'email = :email',
            ExpressionAttributeValues: {
                ':email': email,
            },
            Limit: 1,
        })
    );
    return (result.Items?.[0] as User) || null;
};

export const updateUserPresence = async (
    userId: string,
    status: 'online' | 'offline'
): Promise<void> => {
    await docClient.send(
        new UpdateCommand({
            TableName: config.tables.users,
            Key: { userId },
            UpdateExpression: 'SET #status = :status, lastSeen = :lastSeen',
            ExpressionAttributeNames: {
                '#status': 'status',
            },
            ExpressionAttributeValues: {
                ':status': status,
                ':lastSeen': new Date().toISOString(),
            },
        })
    );
};

export const searchUsersByEmail = async (
    emailPrefix: string,
    excludeUserId: string
): Promise<User[]> => {
    // Note: For production, consider using OpenSearch for better search
    // Using Scan with filter because begins_with is not supported on GSI hash keys
    const result = await docClient.send(
        new ScanCommand({
            TableName: config.tables.users,
            FilterExpression: 'begins_with(email, :prefix) AND userId <> :excludeId',
            ExpressionAttributeValues: {
                ':prefix': emailPrefix,
                ':excludeId': excludeUserId,
            },
            Limit: 10,
        })
    );
    return (result.Items as User[]) || [];
};

// Conversation operations
export const createConversation = async (conversation: Conversation): Promise<void> => {
    await docClient.send(
        new PutCommand({
            TableName: config.tables.conversations,
            Item: conversation,
        })
    );
};

export const getConversationById = async (conversationId: string): Promise<Conversation | null> => {
    const result = await docClient.send(
        new GetCommand({
            TableName: config.tables.conversations,
            Key: { conversationId },
        })
    );
    return (result.Item as Conversation) || null;
};

export const updateConversationLastMessage = async (
    conversationId: string,
    lastMessage: MessagePreview
): Promise<void> => {
    await docClient.send(
        new UpdateCommand({
            TableName: config.tables.conversations,
            Key: { conversationId },
            UpdateExpression: 'SET lastMessage = :lastMessage, updatedAt = :updatedAt',
            ExpressionAttributeValues: {
                ':lastMessage': lastMessage,
                ':updatedAt': new Date().toISOString(),
            },
        })
    );
};

// UserConversation operations
export const createUserConversation = async (userConv: UserConversation): Promise<void> => {
    await docClient.send(
        new PutCommand({
            TableName: config.tables.userConversations,
            Item: userConv,
        })
    );
};

export const getUserConversations = async (
    userId: string,
    limit = 50,
    lastKey?: Record<string, unknown>
): Promise<{ items: UserConversation[]; lastKey?: Record<string, unknown> }> => {
    const result = await docClient.send(
        new QueryCommand({
            TableName: config.tables.userConversations,
            KeyConditionExpression: 'userId = :userId',
            ExpressionAttributeValues: {
                ':userId': userId,
            },
            ScanIndexForward: false, // Descending order (newest first)
            Limit: limit,
            ExclusiveStartKey: lastKey,
        })
    );
    return {
        items: (result.Items as UserConversation[]) || [],
        lastKey: result.LastEvaluatedKey,
    };
};

export const updateUserConversation = async (
    userId: string,
    oldUpdatedAt: string,
    updates: Partial<UserConversation>
): Promise<void> => {
    // Delete old record and create new one with updated timestamp
    await docClient.send(
        new DeleteCommand({
            TableName: config.tables.userConversations,
            Key: { userId, updatedAt: oldUpdatedAt },
        })
    );

    const newUpdatedAt = new Date().toISOString();
    await docClient.send(
        new PutCommand({
            TableName: config.tables.userConversations,
            Item: { ...updates, userId, updatedAt: newUpdatedAt },
        })
    );
};

export const findUserConversationByParticipant = async (
    userId: string,
    otherUserId: string
): Promise<UserConversation | null> => {
    const result = await docClient.send(
        new QueryCommand({
            TableName: config.tables.userConversations,
            KeyConditionExpression: 'userId = :userId',
            FilterExpression: 'otherUserId = :otherUserId',
            ExpressionAttributeValues: {
                ':userId': userId,
                ':otherUserId': otherUserId,
            },
        })
    );
    return (result.Items?.[0] as UserConversation) || null;
};

// Message operations
export const createMessage = async (message: Message): Promise<void> => {
    await docClient.send(
        new PutCommand({
            TableName: config.tables.messages,
            Item: message,
        })
    );
};

export const getMessages = async (
    conversationId: string,
    limit = 50,
    lastKey?: Record<string, unknown>
): Promise<{ items: Message[]; lastKey?: Record<string, unknown> }> => {
    const result = await docClient.send(
        new QueryCommand({
            TableName: config.tables.messages,
            KeyConditionExpression: 'conversationId = :conversationId',
            ExpressionAttributeValues: {
                ':conversationId': conversationId,
            },
            ScanIndexForward: false, // Descending order (newest first)
            Limit: limit,
            ExclusiveStartKey: lastKey,
        })
    );
    return {
        items: (result.Items as Message[]) || [],
        lastKey: result.LastEvaluatedKey,
    };
};

export const getMessagesSince = async (
    conversationId: string,
    since: string
): Promise<Message[]> => {
    const result = await docClient.send(
        new QueryCommand({
            TableName: config.tables.messages,
            KeyConditionExpression: 'conversationId = :conversationId AND createdAt > :since',
            ExpressionAttributeValues: {
                ':conversationId': conversationId,
                ':since': since,
            },
            ScanIndexForward: true,
        })
    );
    return (result.Items as Message[]) || [];
};
