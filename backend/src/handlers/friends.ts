import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
    DynamoDBDocumentClient,
    PutCommand,
    QueryCommand,
    UpdateCommand,
    ScanCommand,
    GetCommand,
    DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { success, error, unauthorized, serverError } from '../utils/response';
import { authenticate } from '../middleware/auth';
import { config } from '../config';
import { FriendRequest, Friendship, Notification } from '../types';

// Configure DynamoDB client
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

const FRIEND_REQUESTS_TABLE = `chat-app-friend-requests-${process.env.STAGE || 'local'}`;
const FRIENDSHIPS_TABLE = `chat-app-friendships-${process.env.STAGE || 'local'}`;
const NOTIFICATIONS_TABLE = `chat-app-notifications-${process.env.STAGE || 'local'}`;

// Get all users (for friend discovery)
export const listAllUsers = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const result = await docClient.send(
            new ScanCommand({
                TableName: config.tables.users,
                FilterExpression: 'userId <> :currentUser',
                ExpressionAttributeValues: {
                    ':currentUser': auth.user.userId,
                },
                Limit: 50,
            })
        );

        const users = (result.Items || []).map(user => ({
            userId: user.userId,
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            status: user.status,
        }));

        return success({ users });
    } catch (err) {
        console.error('List all users error:', err);
        return serverError('Failed to list users');
    }
};

// Send friend request
export const sendRequest = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const body = JSON.parse(event.body || '{}');
        const { toUserId } = body;

        if (!toUserId) {
            return error('toUserId is required');
        }

        if (toUserId === auth.user.userId) {
            return error('Cannot send friend request to yourself');
        }

        // Check if user exists
        const userResult = await docClient.send(
            new GetCommand({
                TableName: config.tables.users,
                Key: { userId: toUserId },
            })
        );

        if (!userResult.Item) {
            return error('User not found', 404);
        }

        // Check if already friends
        const existingFriendship = await docClient.send(
            new ScanCommand({
                TableName: FRIENDSHIPS_TABLE,
                FilterExpression: 'odId = :userId AND friendId = :friendId',
                ExpressionAttributeValues: {
                    ':userId': auth.user.userId,
                    ':friendId': toUserId,
                },
            })
        );

        if (existingFriendship.Items && existingFriendship.Items.length > 0) {
            return error('Already friends with this user');
        }

        // Check if request already exists
        const existingRequest = await docClient.send(
            new ScanCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                FilterExpression: '(fromUserId = :from AND toUserId = :to) OR (fromUserId = :to AND toUserId = :from)',
                ExpressionAttributeValues: {
                    ':from': auth.user.userId,
                    ':to': toUserId,
                },
            })
        );

        const pendingRequest = existingRequest.Items?.find(r => r.status === 'pending');
        if (pendingRequest) {
            return error('Friend request already pending');
        }

        // Get current user info
        const currentUserResult = await docClient.send(
            new GetCommand({
                TableName: config.tables.users,
                Key: { userId: auth.user.userId },
            })
        );

        const currentUser = currentUserResult.Item;
        const now = new Date().toISOString();
        const requestId = uuidv4();

        const friendRequest: FriendRequest = {
            requestId,
            fromUserId: auth.user.userId,
            toUserId,
            fromUserName: currentUser?.name || 'Unknown',
            fromUserAvatar: currentUser?.avatarUrl,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
        };

        await docClient.send(
            new PutCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                Item: friendRequest,
            })
        );

        // Create notification for the recipient
        const notification: Notification = {
            notificationId: uuidv4(),
            odId: toUserId,
            type: 'friend_request',
            title: 'New Friend Request',
            message: `${currentUser?.name || 'Someone'} sent you a friend request`,
            data: { requestId, fromUserId: auth.user.userId },
            read: false,
            createdAt: now,
        };

        await docClient.send(
            new PutCommand({
                TableName: NOTIFICATIONS_TABLE,
                Item: notification,
            })
        );

        return success({ request: friendRequest }, 201);
    } catch (err) {
        console.error('Send friend request error:', err);
        return serverError('Failed to send friend request');
    }
};

// Get pending friend requests (received)
export const listRequests = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const result = await docClient.send(
            new ScanCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                FilterExpression: 'toUserId = :userId AND #status = :status',
                ExpressionAttributeNames: {
                    '#status': 'status',
                },
                ExpressionAttributeValues: {
                    ':userId': auth.user.userId,
                    ':status': 'pending',
                },
            })
        );

        return success({ requests: result.Items || [] });
    } catch (err) {
        console.error('List friend requests error:', err);
        return serverError('Failed to list friend requests');
    }
};

// Accept friend request
export const acceptRequest = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const requestId = event.pathParameters?.requestId;
        if (!requestId) {
            return error('requestId is required');
        }

        // Get the request
        const requestResult = await docClient.send(
            new ScanCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                FilterExpression: 'requestId = :requestId',
                ExpressionAttributeValues: {
                    ':requestId': requestId,
                },
            })
        );

        const request = requestResult.Items?.[0] as FriendRequest;
        if (!request) {
            return error('Friend request not found', 404);
        }

        if (request.toUserId !== auth.user.userId) {
            return unauthorized('Not authorized to accept this request');
        }

        if (request.status !== 'pending') {
            return error('Request already processed');
        }

        const now = new Date().toISOString();

        // Update request status
        await docClient.send(
            new UpdateCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                Key: { requestId },
                UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt',
                ExpressionAttributeNames: {
                    '#status': 'status',
                },
                ExpressionAttributeValues: {
                    ':status': 'accepted',
                    ':updatedAt': now,
                },
            })
        );

        // Get both users' info
        const [fromUser, toUser] = await Promise.all([
            docClient.send(new GetCommand({
                TableName: config.tables.users,
                Key: { userId: request.fromUserId },
            })),
            docClient.send(new GetCommand({
                TableName: config.tables.users,
                Key: { userId: request.toUserId },
            })),
        ]);

        // Create friendship for both users
        const friendship1: Friendship = {
            odId: request.fromUserId,
            friendId: request.toUserId,
            friendName: toUser.Item?.name || 'Unknown',
            friendAvatar: toUser.Item?.avatarUrl,
            friendEmail: toUser.Item?.email || '',
            createdAt: now,
        };

        const friendship2: Friendship = {
            odId: request.toUserId,
            friendId: request.fromUserId,
            friendName: fromUser.Item?.name || 'Unknown',
            friendAvatar: fromUser.Item?.avatarUrl,
            friendEmail: fromUser.Item?.email || '',
            createdAt: now,
        };

        await Promise.all([
            docClient.send(new PutCommand({
                TableName: FRIENDSHIPS_TABLE,
                Item: { ...friendship1, odId: friendship1.odId, odId_friendId: `${friendship1.odId}#${friendship1.friendId}` },
            })),
            docClient.send(new PutCommand({
                TableName: FRIENDSHIPS_TABLE,
                Item: { ...friendship2, odId: friendship2.odId, odId_friendId: `${friendship2.odId}#${friendship2.friendId}` },
            })),
        ]);

        // Create notification for the sender
        const notification: Notification = {
            notificationId: uuidv4(),
            odId: request.fromUserId,
            type: 'friend_accepted',
            title: 'Friend Request Accepted',
            message: `${toUser.Item?.name || 'Someone'} accepted your friend request`,
            data: { friendId: request.toUserId },
            read: false,
            createdAt: now,
        };

        await docClient.send(
            new PutCommand({
                TableName: NOTIFICATIONS_TABLE,
                Item: notification,
            })
        );

        return success({ message: 'Friend request accepted' });
    } catch (err) {
        console.error('Accept friend request error:', err);
        return serverError('Failed to accept friend request');
    }
};

// Reject friend request
export const rejectRequest = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const requestId = event.pathParameters?.requestId;
        if (!requestId) {
            return error('requestId is required');
        }

        // Get the request
        const requestResult = await docClient.send(
            new ScanCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                FilterExpression: 'requestId = :requestId',
                ExpressionAttributeValues: {
                    ':requestId': requestId,
                },
            })
        );

        const request = requestResult.Items?.[0] as FriendRequest;
        if (!request) {
            return error('Friend request not found', 404);
        }

        if (request.toUserId !== auth.user.userId) {
            return unauthorized('Not authorized to reject this request');
        }

        // Delete the request
        await docClient.send(
            new DeleteCommand({
                TableName: FRIEND_REQUESTS_TABLE,
                Key: { requestId },
            })
        );

        return success({ message: 'Friend request rejected' });
    } catch (err) {
        console.error('Reject friend request error:', err);
        return serverError('Failed to reject friend request');
    }
};

// Get friends list
export const listFriends = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const result = await docClient.send(
            new ScanCommand({
                TableName: FRIENDSHIPS_TABLE,
                FilterExpression: 'odId = :userId',
                ExpressionAttributeValues: {
                    ':userId': auth.user.userId,
                },
            })
        );

        return success({ friends: result.Items || [] });
    } catch (err) {
        console.error('List friends error:', err);
        return serverError('Failed to list friends');
    }
};

// Get notifications
export const listNotifications = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const result = await docClient.send(
            new ScanCommand({
                TableName: NOTIFICATIONS_TABLE,
                FilterExpression: 'userId = :userId',
                ExpressionAttributeValues: {
                    ':userId': auth.user.userId,
                },
            })
        );

        // Sort by createdAt descending
        const notifications = (result.Items || []).sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        return success({ notifications });
    } catch (err) {
        console.error('List notifications error:', err);
        return serverError('Failed to list notifications');
    }
};

// Mark notification as read
export const markNotificationRead = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const notificationId = event.pathParameters?.notificationId;
        if (!notificationId) {
            return error('notificationId is required');
        }

        await docClient.send(
            new UpdateCommand({
                TableName: NOTIFICATIONS_TABLE,
                Key: { notificationId },
                UpdateExpression: 'SET #read = :read',
                ExpressionAttributeNames: {
                    '#read': 'read',
                },
                ExpressionAttributeValues: {
                    ':read': true,
                },
            })
        );

        return success({ message: 'Notification marked as read' });
    } catch (err) {
        console.error('Mark notification read error:', err);
        return serverError('Failed to mark notification as read');
    }
};
