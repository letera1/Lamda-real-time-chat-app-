import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ApiResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

class ApiClient {
    private client: AxiosInstance;

    constructor() {
        this.client = axios.create({
            baseURL: API_BASE_URL,
            headers: {
                'Content-Type': 'application/json',
            },
        });

        // Request interceptor to add auth token
        this.client.interceptors.request.use(
            (config: InternalAxiosRequestConfig) => {
                const token = localStorage.getItem('token');
                if (token && config.headers) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => Promise.reject(error)
        );

        // Response interceptor for error handling
        this.client.interceptors.response.use(
            (response) => response,
            (error: AxiosError<ApiResponse>) => {
                if (error.response?.status === 401) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    window.location.href = '/login';
                }
                return Promise.reject(error);
            }
        );
    }

    async get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
        const response = await this.client.get<ApiResponse<T>>(url, { params });
        if (!response.data.success) {
            throw new Error(response.data.error || 'Request failed');
        }
        return response.data.data as T;
    }

    async post<T>(url: string, data?: unknown): Promise<T> {
        const response = await this.client.post<ApiResponse<T>>(url, data);
        if (!response.data.success) {
            throw new Error(response.data.error || 'Request failed');
        }
        return response.data.data as T;
    }

    async put<T>(url: string, data?: unknown): Promise<T> {
        const response = await this.client.put<ApiResponse<T>>(url, data);
        if (!response.data.success) {
            throw new Error(response.data.error || 'Request failed');
        }
        return response.data.data as T;
    }

    async delete<T>(url: string): Promise<T> {
        const response = await this.client.delete<ApiResponse<T>>(url);
        if (!response.data.success) {
            throw new Error(response.data.error || 'Request failed');
        }
        return response.data.data as T;
    }

    // For direct file uploads to S3
    async uploadToS3(url: string, file: File): Promise<void> {
        await axios.put(url, file, {
            headers: {
                'Content-Type': file.type,
            },
        });
    }
}

export const apiClient = new ApiClient();
