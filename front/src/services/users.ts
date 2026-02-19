import { apiClient } from '@/lib/api';
import { User, UserRole } from '@/types';

export const userService = {
    async getAll() {
        const response = await apiClient.get<User[]>('/users');
        return response.data;
    },

    async delete(id: string) {
        await apiClient.delete(`/users/${id}`);
    },

    async update(id: string, data: Partial<User>) {
        await apiClient.put(`/users/${id}`, data);
    },

    async resetPassword(id: string, password: string) {
        await apiClient.post(`/users/${id}/reset-password`, { password });
    },
};
