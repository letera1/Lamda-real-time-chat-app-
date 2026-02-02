import { APIGatewayProxyEvent } from 'aws-lambda';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { TokenPayload } from '../types';

export interface AuthenticatedEvent extends APIGatewayProxyEvent {
    user: TokenPayload;
}

export const extractToken = (event: APIGatewayProxyEvent): string | null => {
    const authHeader = event.headers.Authorization || event.headers.authorization;
    if (!authHeader) return null;

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;

    return parts[1];
};

export const verifyToken = (token: string): TokenPayload | null => {
    try {
        const decoded = jwt.verify(token, config.jwt.secret) as TokenPayload;
        return decoded;
    } catch {
        return null;
    }
};

export const createToken = (userId: string, email: string): string => {
    return jwt.sign(
        { userId, email },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
    );
};

export const authenticate = (
    event: APIGatewayProxyEvent
): { success: true; user: TokenPayload } | { success: false; error: string } => {
    const token = extractToken(event);

    if (!token) {
        return { success: false, error: 'No authorization token provided' };
    }

    const user = verifyToken(token);

    if (!user) {
        return { success: false, error: 'Invalid or expired token' };
    }

    return { success: true, user };
};
