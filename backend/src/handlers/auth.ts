import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { success, error, unauthorized, serverError } from '../utils/response';
import { validateInput, registerSchema, loginSchema } from '../utils/validation';
import { createUser, getUserByEmail, getUserById, searchUsersByEmail } from '../services/dynamodb';
import { createCognitoUser, authenticateCognitoUser } from '../services/cognito';
import { createToken, authenticate } from '../middleware/auth';
import { User } from '../types';
import { config } from '../config';

export const register = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(registerSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { email, password, name } = validation.data;

        // Check if user exists
        const existingUser = await getUserByEmail(email);
        if (existingUser) {
            return error('User with this email already exists', 409);
        }

        const userId = uuidv4();
        const now = new Date().toISOString();

        // Create user in Cognito (if in production)
        if (config.cognito.userPoolId) {
            try {
                await createCognitoUser(email, password, name);
            } catch (err) {
                console.error('Cognito error:', err);
                // Continue with local user creation for development
            }
        }

        // Create user in DynamoDB
        const user: User = {
            userId,
            email,
            name,
            status: 'offline',
            lastSeen: now,
            createdAt: now,
        };

        await createUser(user);

        // Generate JWT token
        const token = createToken(userId, email);

        return success({
            user,
            token,
        }, 201);
    } catch (err) {
        console.error('Register error:', err);
        return serverError('Failed to register user');
    }
};

export const login = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(loginSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { email, password } = validation.data;

        // Get user from DynamoDB
        const user = await getUserByEmail(email);
        if (!user) {
            return unauthorized('Invalid email or password');
        }

        // Authenticate with Cognito (if in production)
        if (config.cognito.userPoolId) {
            try {
                await authenticateCognitoUser(email, password);
            } catch (err) {
                console.error('Cognito auth failed:', err);
                // For development, allow login if user exists in DynamoDB
                if (config.stage === 'prod') {
                    return unauthorized('Invalid email or password');
                }
            }
        }

        // Generate JWT token
        const token = createToken(user.userId, email);

        return success({
            user,
            token,
        });
    } catch (err) {
        console.error('Login error:', err);
        return serverError('Failed to login');
    }
};

export const getMe = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const user = await getUserById(auth.user.userId);
        if (!user) {
            return error('User not found', 404);
        }

        return success({ user });
    } catch (err) {
        console.error('GetMe error:', err);
        return serverError('Failed to get user');
    }
};

export const searchUsers = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const query = event.queryStringParameters?.q || '';
        if (query.length < 2) {
            return error('Search query must be at least 2 characters');
        }

        const users = await searchUsersByEmail(query, auth.user.userId);

        // Remove sensitive fields
        const safeUsers = users.map(({ userId, email, name, avatarUrl, status, lastSeen }) => ({
            userId,
            email,
            name,
            avatarUrl,
            status,
            lastSeen,
        }));

        return success({ users: safeUsers });
    } catch (err) {
        console.error('SearchUsers error:', err);
        return serverError('Failed to search users');
    }
};
