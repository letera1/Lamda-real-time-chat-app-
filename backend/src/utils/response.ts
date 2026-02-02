import { APIGatewayProxyResult } from 'aws-lambda';
import { ApiResponse } from '../types';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': true,
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
};

export const success = <T>(data: T, statusCode = 200): APIGatewayProxyResult => {
    const response: ApiResponse<T> = {
        success: true,
        data,
    };

    return {
        statusCode,
        headers: corsHeaders,
        body: JSON.stringify(response),
    };
};

export const error = (message: string, statusCode = 400): APIGatewayProxyResult => {
    const response: ApiResponse = {
        success: false,
        error: message,
    };

    return {
        statusCode,
        headers: corsHeaders,
        body: JSON.stringify(response),
    };
};

export const unauthorized = (message = 'Unauthorized'): APIGatewayProxyResult => {
    return error(message, 401);
};

export const notFound = (message = 'Not found'): APIGatewayProxyResult => {
    return error(message, 404);
};

export const serverError = (message = 'Internal server error'): APIGatewayProxyResult => {
    return error(message, 500);
};
