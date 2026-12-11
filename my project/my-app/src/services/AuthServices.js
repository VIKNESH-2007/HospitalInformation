import api from "./api";

export const registerUser = (data) =>
  api.post("/auth/register", data);

export const loginUser = (data) =>
  api.post("/auth/login", data);

export const getStaffRequests = () =>
  api.get("/auth/staff-requests");

export const approveStaffRequest = (id) =>
  api.post(`/auth/staff-requests/${id}/approve`);

export const declineStaffRequest = (id) =>
  api.post(`/auth/staff-requests/${id}/decline`);