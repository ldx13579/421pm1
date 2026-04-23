const API_BASE_URL = 'http://localhost:3000/api';

const OperationGuard = {
  operationLocks: new Map(),
  cooldownTimers: new Map(),
  operationHistory: new Map(),
  
  defaultConfig: {
    cooldownMs: 3000,
    maxPerMinute: 3,
    maxPerHour: 10,
    lockOnExecute: true
  },
  
  operationConfigs: {
    'medication:confirm': {
      cooldownMs: 5000,
      maxPerMinute: 2,
      maxPerHour: 5
    },
    'medication:markMissed': {
      cooldownMs: 10000,
      maxPerMinute: 1,
      maxPerHour: 3
    },
    'medication:create': {
      cooldownMs: 2000,
      maxPerMinute: 5,
      maxPerHour: 20
    }
  },
  
  getConfig(operationType) {
    return { ...this.defaultConfig, ...(this.operationConfigs[operationType] || {}) };
  },
  
  generateLockKey(operationType, params = {}) {
    const paramStr = Object.keys(params)
      .sort()
      .map(k => `${k}=${params[k]}`)
      .join('|');
    return `${operationType}:${paramStr}`;
  },
  
  isLocked(lockKey) {
    return this.operationLocks.has(lockKey);
  },
  
  acquireLock(lockKey) {
    if (this.operationLocks.has(lockKey)) {
      return false;
    }
    this.operationLocks.set(lockKey, Date.now());
    return true;
  },
  
  releaseLock(lockKey) {
    this.operationLocks.delete(lockKey);
  },
  
  isInCooldown(lockKey, cooldownMs) {
    const lastTime = this.cooldownTimers.get(lockKey);
    if (!lastTime) return false;
    return Date.now() - lastTime < cooldownMs;
  },
  
  getRemainingCooldown(lockKey, cooldownMs) {
    const lastTime = this.cooldownTimers.get(lockKey);
    if (!lastTime) return 0;
    const remaining = cooldownMs - (Date.now() - lastTime);
    return Math.max(0, remaining);
  },
  
  recordCooldown(lockKey) {
    this.cooldownTimers.set(lockKey, Date.now());
  },
  
  recordOperation(operationType) {
    const now = Date.now();
    if (!this.operationHistory.has(operationType)) {
      this.operationHistory.set(operationType, []);
    }
    
    const history = this.operationHistory.get(operationType);
    history.push(now);
    
    const oneMinuteAgo = now - 60000;
    const oneHourAgo = now - 3600000;
    
    const recentHistory = history.filter(t => t > oneHourAgo);
    this.operationHistory.set(operationType, recentHistory);
    
    return {
      countLastMinute: recentHistory.filter(t => t > oneMinuteAgo).length,
      countLastHour: recentHistory.length
    };
  },
  
  checkFrequencyLimit(operationType, config) {
    const history = this.operationHistory.get(operationType) || [];
    const now = Date.now();
    
    const countLastMinute = history.filter(t => t > now - 60000).length;
    const countLastHour = history.filter(t => t > now - 3600000).length;
    
    if (countLastMinute >= config.maxPerMinute) {
      return { allowed: false, reason: 'too_frequent', message: `操作过于频繁，请等待${60 - Math.floor((now - (history[history.length - config.maxPerMinute] || now)) / 1000)}秒后再试` };
    }
    
    if (countLastHour >= config.maxPerHour) {
      return { allowed: false, reason: 'hourly_limit', message: '已达到每小时操作上限，请稍后再试' };
    }
    
    return { allowed: true };
  },
  
  canExecute(operationType, params = {}) {
    const config = this.getConfig(operationType);
    const lockKey = this.generateLockKey(operationType, params);
    
    if (this.isLocked(lockKey)) {
      return { 
        allowed: false, 
        reason: 'locked', 
        message: '操作正在执行中，请稍候' 
      };
    }
    
    if (this.isInCooldown(lockKey, config.cooldownMs)) {
      const remaining = this.getRemainingCooldown(lockKey, config.cooldownMs);
      return { 
        allowed: false, 
        reason: 'cooldown', 
        message: `请等待${Math.ceil(remaining / 1000)}秒后再试`,
        remainingMs: remaining
      };
    }
    
    const freqCheck = this.checkFrequencyLimit(operationType, config);
    if (!freqCheck.allowed) {
      return freqCheck;
    }
    
    return { allowed: true, lockKey, config };
  },
  
  beforeExecute(operationType, params = {}) {
    const check = this.canExecute(operationType, params);
    if (!check.allowed) {
      const error = new Error(check.message);
      error.reason = check.reason;
      error.remainingMs = check.remainingMs;
      throw error;
    }
    
    if (check.config.lockOnExecute) {
      this.acquireLock(check.lockKey);
    }
    
    return check;
  },
  
  afterExecute(operationType, params = {}, success = true) {
    const lockKey = this.generateLockKey(operationType, params);
    const config = this.getConfig(operationType);
    
    this.releaseLock(lockKey);
    
    if (success) {
      this.recordCooldown(lockKey);
      this.recordOperation(operationType);
    }
  },
  
  async executeGuarded(operationType, params, executor) {
    let guardInfo = null;
    try {
      guardInfo = this.beforeExecute(operationType, params);
      const result = await executor();
      this.afterExecute(operationType, params, true);
      return result;
    } catch (error) {
      if (guardInfo) {
        this.afterExecute(operationType, params, false);
      }
      throw error;
    }
  },
  
  getStats() {
    return {
      activeLocks: this.operationLocks.size,
      cooldownTimers: this.cooldownTimers.size,
      operationsTracked: this.operationHistory.size
    };
  },
  
  clearAll() {
    this.operationLocks.clear();
    this.cooldownTimers.clear();
    this.operationHistory.clear();
  }
};

window.OperationGuard = OperationGuard;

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

  confirmMedication: async (data) => {
    const params = {
      reminder_id: data.reminder_id,
      scheduled_date: data.scheduled_date,
      scheduled_time: data.scheduled_time
    };
    
    return OperationGuard.executeGuarded('medication:confirm', params, async () => {
      return apiRequest('/medication/confirm-medication', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    });
  },

  markMissed: async (recordId, notes) => {
    const params = { record_id: recordId };
    
    return OperationGuard.executeGuarded('medication:markMissed', params, async () => {
      return apiRequest('/medication/mark-missed', {
        method: 'POST',
        body: JSON.stringify({ record_id: recordId, notes })
      });
    });
  },

  create: async (data) => {
    const params = { 
      elder_id: data.elder_id, 
      medication_name: data.medication_name 
    };
    
    return OperationGuard.executeGuarded('medication:create', params, async () => {
      return apiRequest('/medication', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    });
  },

  canConfirm: (data) => {
    const params = {
      reminder_id: data.reminder_id,
      scheduled_date: data.scheduled_date,
      scheduled_time: data.scheduled_time
    };
    return OperationGuard.canExecute('medication:confirm', params);
  },

  getCooldownInfo: (data) => {
    const params = {
      reminder_id: data.reminder_id,
      scheduled_date: data.scheduled_date,
      scheduled_time: data.scheduled_time
    };
    const config = OperationGuard.getConfig('medication:confirm');
    const lockKey = OperationGuard.generateLockKey('medication:confirm', params);
    
    return {
      isLocked: OperationGuard.isLocked(lockKey),
      isInCooldown: OperationGuard.isInCooldown(lockKey, config.cooldownMs),
      remainingCooldown: OperationGuard.getRemainingCooldown(lockKey, config.cooldownMs),
      cooldownMs: config.cooldownMs
    };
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
