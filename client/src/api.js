import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL
});

export function createAuthenticatedApi(token) {
  return axios.create({
    baseURL: API_BASE_URL,
    headers: { Authorization: `Bearer ${token}` }
  });
}

export function getApiOrigin() {
  return new URL(API_BASE_URL, window.location.origin).origin;
}

export function getApiAssetUrl(path) {
  if (typeof path !== 'string' || !path.startsWith('/uploads/')) return path;
  return new URL(path, getApiOrigin()).toString();
}
