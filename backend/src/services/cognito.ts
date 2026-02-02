import {
    CognitoIdentityProviderClient,
    AdminCreateUserCommand,
    AdminSetUserPasswordCommand,
    AdminInitiateAuthCommand,
    AdminGetUserCommand,
    MessageActionType,
    AuthFlowType,
} from '@aws-sdk/client-cognito-identity-provider';
import { config } from '../config';

const cognitoClient = new CognitoIdentityProviderClient({ region: config.region });

export interface CognitoTokens {
    accessToken: string;
    idToken: string;
    refreshToken: string;
}

export const createCognitoUser = async (
    email: string,
    password: string,
    name: string
): Promise<string> => {
    // Create user
    await cognitoClient.send(
        new AdminCreateUserCommand({
            UserPoolId: config.cognito.userPoolId,
            Username: email,
            UserAttributes: [
                { Name: 'email', Value: email },
                { Name: 'email_verified', Value: 'true' },
                { Name: 'name', Value: name },
            ],
            MessageAction: MessageActionType.SUPPRESS,
        })
    );

    // Set permanent password
    await cognitoClient.send(
        new AdminSetUserPasswordCommand({
            UserPoolId: config.cognito.userPoolId,
            Username: email,
            Password: password,
            Permanent: true,
        })
    );

    return email;
};

export const authenticateCognitoUser = async (
    email: string,
    password: string
): Promise<CognitoTokens> => {
    const response = await cognitoClient.send(
        new AdminInitiateAuthCommand({
            UserPoolId: config.cognito.userPoolId,
            ClientId: config.cognito.userPoolClientId,
            AuthFlow: AuthFlowType.ADMIN_USER_PASSWORD_AUTH,
            AuthParameters: {
                USERNAME: email,
                PASSWORD: password,
            },
        })
    );

    if (!response.AuthenticationResult) {
        throw new Error('Authentication failed');
    }

    return {
        accessToken: response.AuthenticationResult.AccessToken!,
        idToken: response.AuthenticationResult.IdToken!,
        refreshToken: response.AuthenticationResult.RefreshToken!,
    };
};

export const getCognitoUser = async (email: string): Promise<Record<string, string> | null> => {
    try {
        const response = await cognitoClient.send(
            new AdminGetUserCommand({
                UserPoolId: config.cognito.userPoolId,
                Username: email,
            })
        );

        const attributes: Record<string, string> = {};
        response.UserAttributes?.forEach((attr) => {
            if (attr.Name && attr.Value) {
                attributes[attr.Name] = attr.Value;
            }
        });

        return attributes;
    } catch (err) {
        if ((err as Error).name === 'UserNotFoundException') {
            return null;
        }
        throw err;
    }
};
