const API_BASE_URL = 'http://localhost:3000/api';

const getToken = () => {
  return localStorage.getItem('token');
};

const setToken = (token) => {
  localStorage.setItem('token', token);
};

const clearToken = () => {
  localStorage.removeItem('token');
};

const getUser = () => {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

const setUser = (user) => {
  localStorage.setItem('user', JSON.stringify(user));
};

const clearUser = () => {
  localStorage.removeItem('user');
};

const isAuthenticated = () => {
  return !!getToken();
};

const getRole = () => {
  const user = getUser();
  return user ? user.role : null;
};

const apiRequest = async (endpoint, options = {}) => {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || '请求失败');
    }

    return data;
  } catch (error) {
    console.error('API请求错误:', error);
    throw error;
  }
};

const authApi = {
  register: (userData) => {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  },

  login: (username, password) => {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  },

  getProfile: () => {
    return apiRequest('/auth/profile', {
      method: 'GET'
    });
  },

  updateProfile: (profileData) => {
    return apiRequest('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  },

  changePassword: (oldPassword, newPassword) => {
    return apiRequest('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ oldPassword, newPassword })
    });
  },

  logout: () => {
    clearToken();
    clearUser();
  }
};

const eldersApi = {
  getAll: () => {
    return apiRequest('/elders', {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/elders/${id}`, {
      method: 'GET'
    });
  },

  create: (elderData) => {
    return apiRequest('/elders', {
      method: 'POST',
      body: JSON.stringify(elderData)
    });
  },

  update: (id, elderData) => {
    return apiRequest(`/elders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(elderData)
    });
  },

  delete: (id) => {
    return apiRequest(`/elders/${id}`, {
      method: 'DELETE'
    });
  }
};

const appointmentsApi = {
  getAll: (status) => {
    let endpoint = '/appointments';
    if (status) {
      endpoint += `?status=${status}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/appointments/${id}`, {
      method: 'GET'
    });
  },

  create: (appointmentData) => {
    return apiRequest('/appointments', {
      method: 'POST',
      body: JSON.stringify(appointmentData)
    });
  },

  confirm: (id) => {
    return apiRequest(`/appointments/${id}/confirm`, {
      method: 'PUT'
    });
  },

  start: (id) => {
    return apiRequest(`/appointments/${id}/start`, {
      method: 'PUT'
    });
  },

  complete: (id) => {
    return apiRequest(`/appointments/${id}/complete`, {
      method: 'PUT'
    });
  },

  cancel: (id) => {
    return apiRequest(`/appointments/${id}/cancel`, {
      method: 'PUT'
    });
  }
};

const serviceRecordsApi = {
  getAll: (filters = {}) => {
    let endpoint = '/service-records';
    const params = [];
    if (filters.appointment_id) {
      params.push(`appointment_id=${filters.appointment_id}`);
    }
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/service-records/${id}`, {
      method: 'GET'
    });
  },

  create: (recordData) => {
    return apiRequest('/service-records', {
      method: 'POST',
      body: JSON.stringify(recordData)
    });
  },

  update: (id, recordData) => {
    return apiRequest(`/service-records/${id}`, {
      method: 'PUT',
      body: JSON.stringify(recordData)
    });
  },

  delete: (id) => {
    return apiRequest(`/service-records/${id}`, {
      method: 'DELETE'
    });
  }
};

const vitalSignsApi = {
  getAll: (filters = {}) => {
    let endpoint = '/vital-signs';
    const params = [];
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (filters.type) {
      params.push(`type=${filters.type}`);
    }
    if (filters.start_date) {
      params.push(`start_date=${filters.start_date}`);
    }
    if (filters.end_date) {
      params.push(`end_date=${filters.end_date}`);
    }
    if (filters.limit) {
      params.push(`limit=${filters.limit}`);
    }
    if (filters.offset) {
      params.push(`offset=${filters.offset}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getOverview: (elderId) => {
    return apiRequest(`/vital-signs/overview?elder_id=${elderId}`, {
      method: 'GET'
    });
  },

  getStatistics: (filters = {}) => {
    let endpoint = '/vital-signs/statistics';
    const params = [];
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (filters.type) {
      params.push(`type=${filters.type}`);
    }
    if (filters.start_date) {
      params.push(`start_date=${filters.start_date}`);
    }
    if (filters.end_date) {
      params.push(`end_date=${filters.end_date}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/vital-signs/${id}`, {
      method: 'GET'
    });
  },

  create: (data) => {
    return apiRequest('/vital-signs', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  update: (id, data) => {
    return apiRequest(`/vital-signs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  delete: (id) => {
    return apiRequest(`/vital-signs/${id}`, {
      method: 'DELETE'
    });
  }
};

const medicationApi = {
  getAll: (filters = {}) => {
    let endpoint = '/medication';
    const params = [];
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (filters.is_active !== undefined) {
      params.push(`is_active=${filters.is_active}`);
    }
    if (filters.limit) {
      params.push(`limit=${filters.limit}`);
    }
    if (filters.offset) {
      params.push(`offset=${filters.offset}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getTodaySchedule: (elderId) => {
    return apiRequest(`/medication/today?elder_id=${elderId}`, {
      method: 'GET'
    });
  },

  getRecords: (filters = {}) => {
    let endpoint = '/medication/records';
    const params = [];
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (filters.reminder_id) {
      params.push(`reminder_id=${filters.reminder_id}`);
    }
    if (filters.status) {
      params.push(`status=${filters.status}`);
    }
    if (filters.start_date) {
      params.push(`start_date=${filters.start_date}`);
    }
    if (filters.end_date) {
      params.push(`end_date=${filters.end_date}`);
    }
    if (filters.limit) {
      params.push(`limit=${filters.limit}`);
    }
    if (filters.offset) {
      params.push(`offset=${filters.offset}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/medication/${id}`, {
      method: 'GET'
    });
  },

  create: (data) => {
    return apiRequest('/medication', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  update: (id, data) => {
    return apiRequest(`/medication/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  delete: (id) => {
    return apiRequest(`/medication/${id}`, {
      method: 'DELETE'
    });
  },

  confirmMedication: (data) => {
    return apiRequest('/medication/confirm-medication', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  markMissed: (recordId, notes) => {
    return apiRequest('/medication/mark-missed', {
      method: 'POST',
      body: JSON.stringify({ record_id: recordId, notes })
    });
  }
};

const healthSharingApi = {
  getAll: (filters = {}) => {
    let endpoint = '/health-sharing';
    const params = [];
    if (filters.elder_id) {
      params.push(`elder_id=${filters.elder_id}`);
    }
    if (filters.is_active !== undefined) {
      params.push(`is_active=${filters.is_active}`);
    }
    if (filters.limit) {
      params.push(`limit=${filters.limit}`);
    }
    if (filters.offset) {
      params.push(`offset=${filters.offset}`);
    }
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    return apiRequest(endpoint, {
      method: 'GET'
    });
  },

  getById: (id) => {
    return apiRequest(`/health-sharing/${id}`, {
      method: 'GET'
    });
  },

  viewByCode: (shareCode) => {
    return apiRequest(`/health-sharing/view/${shareCode}`, {
      method: 'GET'
    });
  },

  create: (data) => {
    return apiRequest('/health-sharing', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  update: (id, data) => {
    return apiRequest(`/health-sharing/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  revoke: (id, reason) => {
    return apiRequest(`/health-sharing/${id}/revoke`, {
      method: 'PUT',
      body: JSON.stringify({ reason })
    });
  },

  delete: (id) => {
    return apiRequest(`/health-sharing/${id}`, {
      method: 'DELETE'
    });
  }
};
